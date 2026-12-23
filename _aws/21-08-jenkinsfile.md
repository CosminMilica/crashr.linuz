---
title: "Jenkinsfile"
order: 8
level: deploying
summary: "A complete declarative Jenkinsfile that builds an image, pushes it to ECR and rolls it out on ECS with a role and no stored keys: every stage explained, the plugins it needs, and how it rolls back."
topics: ["Jenkinsfile", "ECR", "ECS", "rollback"]
takeaways:
  - "Tag the image with the commit and keep ECR tags immutable, so a task definition revision always points at the same bytes."
  - "Render the new task definition from the live one: describe it, drop the read-only fields, change the image and register it."
  - "Deploy with `update-service`, then `aws ecs wait services-stable`: the wait fails the build if the rollout does not settle."
  - "Remember the revision that was running before the update, so a `post { failure }` block can point the service back at it."
  - "Stage `options`, `when` and `input` keep production behind the main branch and a person's approval without a second job."
---

## What it does

The identity from the last module gives the agent a profile called `shop-deploy`. This module uses it in a pipeline for the `shop-api` service. For general pipeline design see the [pipeline course]({{ site.baseurl }}{% link _cicd/12-04-image-pipeline.md %}); here we only wire it to AWS.

<figure class="flow" style="--w: 806px">
  <svg viewBox="-2 -2 810 204" role="img" aria-label="Six stages in a row: Identity, Build, Push, Approve, Deploy, Wait. If the Wait stage or any earlier stage fails after the update, the post failure block points the service back at the previous task definition revision.">
    <defs><marker id="a2108-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="2" width="110" height="60" rx="8" /><text x="56" y="38">Identity</text></g>
    <path class="edge" d="M111 32H139" marker-end="url(#a2108-head)" />
    <g class="node node--proc"><rect x="139" y="2" width="110" height="60" rx="8" /><text x="194" y="38">Build</text></g>
    <path class="edge" d="M249 32H277" marker-end="url(#a2108-head)" />
    <g class="node node--proc"><rect x="277" y="2" width="110" height="60" rx="8" /><text x="332" y="38">Push</text></g>
    <path class="edge" d="M387 32H415" marker-end="url(#a2108-head)" />
    <g class="node node--muted"><rect x="415" y="2" width="110" height="60" rx="8" /><text x="470" y="38">Approve</text></g>
    <path class="edge" d="M525 32H553" marker-end="url(#a2108-head)" />
    <g class="node node--call"><rect x="553" y="2" width="110" height="60" rx="8" /><text x="608" y="38">Deploy</text></g>
    <path class="edge" d="M663 32H691" marker-end="url(#a2108-head)" />
    <g class="node node--ok"><rect x="691" y="2" width="110" height="60" rx="8" /><text x="746" y="38">Wait</text></g>
    <path class="edge" d="M746 62V130" marker-end="url(#a2108-head)" />
    <text class="edge-label" x="690" y="100">not stable</text>
    <g class="node node--proc"><rect x="601" y="130" width="200" height="66" rx="8" /><text x="701" y="157">post failure</text><text x="701" y="181">previous revision</text></g>
    <text class="edge-label" x="470" y="90">main branch only</text>
  </svg>
  <figcaption>Identity, build, push, approval, deploy and wait; a failed rollout sends the service back to the revision it had before</figcaption>
</figure>

## The Jenkinsfile

Save it as `Jenkinsfile` in the repository root. The service `shop-api` already exists, with a task definition family `shop-api`, one container, and an ECR repository `shop-api` set to immutable tags.

```groovy
pipeline {
  agent { label 'aws-deploy' }

  options {
    timestamps()
    timeout(time: 30, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '30'))
  }

  environment {
    AWS_PROFILE        = 'shop-deploy'
    AWS_DEFAULT_REGION = 'eu-central-1'
    REGISTRY           = '123456789012.dkr.ecr.eu-central-1.amazonaws.com'
    REPO               = 'shop-api'
    FAMILY             = 'shop-api'
    CLUSTER            = 'shop-prod'
    SERVICE            = 'api'
  }

  stages {
    stage('Identity') {
      steps {
        sh 'aws sts get-caller-identity --query Arn --output text'
      }
    }

    stage('Build') {
      steps {
        script {
          env.IMAGE_TAG = sh(returnStdout: true, script: 'git rev-parse --short=12 HEAD').trim()
        }
        sh 'docker build --pull -t "$REGISTRY/$REPO:$IMAGE_TAG" .'
      }
    }

    stage('Push') {
      steps {
        retry(2) {
          sh '''#!/bin/bash
            set -eo pipefail
            aws ecr get-login-password | docker login --username AWS --password-stdin "$REGISTRY"
            docker push "$REGISTRY/$REPO:$IMAGE_TAG"
          '''
        }
      }
    }

    stage('Approve') {
      when { branch 'main' }
      options { timeout(time: 1, unit: 'HOURS') }
      input {
        message 'Deploy this image to production?'
        ok 'Deploy'
      }
      steps {
        echo "Approved image ${env.IMAGE_TAG}"
      }
    }

    stage('Deploy') {
      when { branch 'main' }
      steps {
        script {
          env.PREVIOUS_TD = sh(returnStdout: true, script: '''
            aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
              --query 'services[0].taskDefinition' --output text
          ''').trim()

          sh '''#!/bin/bash
            set -eo pipefail
            aws ecs describe-task-definition --task-definition "$FAMILY" \
              --query taskDefinition --output json > current.json
            jq --arg image "$REGISTRY/$REPO:$IMAGE_TAG" '
              del(.taskDefinitionArn, .revision, .status, .requiresAttributes,
                  .compatibilities, .registeredAt, .registeredBy, .deregisteredAt,
                  .deleteRequestedAt)
              | .containerDefinitions[0].image = $image
            ' current.json > next.json
          '''

          env.NEW_TD = sh(returnStdout: true, script: '''
            aws ecs register-task-definition --cli-input-json file://next.json \
              --query taskDefinition.taskDefinitionArn --output text
          ''').trim()

          sh '''
            aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" \
              --task-definition "$NEW_TD" --query service.serviceName --output text
          '''
          env.UPDATED = 'true'
        }
      }
    }

    stage('Wait') {
      when { branch 'main' }
      steps {
        sh 'aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"'
      }
    }
  }

  post {
    failure {
      script {
        if (env.UPDATED == 'true') {
          sh '''
            aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" \
              --task-definition "$PREVIOUS_TD" --query service.serviceName --output text
          '''
        }
      }
    }
    always {
      sh 'docker logout "$REGISTRY" || true'
      deleteDir()
    }
  }
}
```

## Stage by stage

**Agent and options.** `agent { label 'aws-deploy' }` runs on the agents that have the instance role, Docker, the AWS CLI and `jq`. `timestamps()` prefixes log lines, `timeout` kills a stuck build, `disableConcurrentBuilds()` queues a second run instead of letting two deploys race on one service, and `buildDiscarder` keeps 30 builds.

**Environment.** `AWS_PROFILE` selects the profile from the last module, so every `aws` call assumes `shop-deploy` by itself. Credentials never appear in the file or in the build.

**Identity.** One call that prints the role ARN the build runs as. When a pipeline fails with `AccessDenied`, this line in the log tells you which role you were.

**Build.** The tag is the short commit id, read with Git itself. It is set as `env.IMAGE_TAG` so that later stages and shell steps see it. The shell commands are in single quotes, so Groovy does not touch them and the shell expands the variables.

**Push.** `aws ecr get-login-password` prints a token that lasts 12 hours; Docker reads it from standard input, so it never lands in the process list or the log. The `#!/bin/bash` line and `set -eo pipefail` make the step fail when the first command of the pipe fails, which the default shell does not do. `retry(2)` runs the body again on a transient registry error.

**Approve.** `when { branch 'main' }` limits the stage, and the stages after it, to the main branch. That condition needs a multibranch job. Feature branches build and push but never deploy. The `input` directive pauses the build until a person clicks **Deploy**, and the stage `timeout` aborts it after an hour.

> **Note:** a paused `input` keeps the build and its agent workspace waiting. With `agent` at the top level it also holds an executor. For approvals that may take hours, put `agent none` at the top, give each working stage its own agent, and leave the `input` stage without one.

**Deploy.** Four things happen in order:

| Step | Why |
|---|---|
| read the current task definition ARN of the service | the rollback target |
| `describe-task-definition` and `jq` | the output has fields that `register-task-definition` does not accept; `jq` deletes them and sets the image |
| `register-task-definition` | creates a new revision and returns its ARN |
| `update-service` | tells ECS to roll the service to the new revision |

The deleted fields are the read-only ones of the `describe` output: the ARN, revision, status, `requiresAttributes`, `compatibilities` and the registration and deregistration times. Pinning the image by digest instead of tag is stricter still: read the digest from `aws ecr describe-images` and use `repo@sha256:...`.

**Wait.** `aws ecs wait services-stable` checks every 15 seconds, up to 40 times, then exits with an error. The build fails if the new tasks do not come up healthy. ECS may already have rolled back, if the service has the deployment circuit breaker on; see [ECS deployments]({{ site.baseurl }}{% link _aws/11-06-deployments.md %}).

**Post.** `failure` runs only when the build failed. If the update was sent, it points the service back at the saved revision. `always` logs out of the registry and empties the workspace with `deleteDir()`.

> **Note:** the rollback in `post` is a safety net, not a design. It is the same idea as [rollback]({{ site.baseurl }}{% link _cicd/14-06-rollback.md %}) in the pipeline course: keep the last good version addressable and redeploy it. Because tags are immutable and old revisions stay registered, it is one command.

## Plugins

Every name in the file comes from a plugin or from Jenkins itself. Most ship with the suggested plugin set.

| In the Jenkinsfile | Provided by |
|---|---|
| `pipeline`, `agent`, `options`, `environment`, `stages`, `post`, `when`, `input` | Pipeline: Declarative (part of the Pipeline suite) |
| `sh`, `echo`, `retry`, `timeout`, `deleteDir` | Pipeline: Basic Steps and Pipeline: Nodes and Processes |
| `script` | Pipeline: Declarative |
| `buildDiscarder`, `logRotator`, `disableConcurrentBuilds` | Pipeline: Declarative and Jenkins core |
| `timestamps()` | Timestamper |
| `when { branch ... }` | Pipeline: Multibranch, with a Git source plugin |
| `input` | Pipeline: Input Step |

The agent needs the Docker client with access to a Docker daemon, the AWS CLI v2 and `jq`. Nothing from AWS has to be installed in Jenkins: the CLI and the profile do the work.

> **Note:** membership in the `docker` group is root on that machine. Keep these agents for trusted repositories only, or build without a daemon: see [Buildah]({{ site.baseurl }}{% link _gitops/03-03-buildah.md %}) and [in-cluster builds]({{ site.baseurl }}{% link _gitops/03-05-in-cluster-builds.md %}).

## Variations

**Per-build session name.** The profile gives every run the same session name. The optional Pipeline: AWS Steps plugin has a `withAWS` step that assumes a role for a block and lets you name the session after the build, so CloudTrail shows which build did what:

```groovy
withAWS(role: 'shop-deploy', roleAccount: '123456789012', roleSessionName: env.BUILD_TAG, region: 'eu-central-1') {
  sh 'aws ecs update-service --cluster shop-prod --service api --task-definition shop-api:7'
}
```

The plugin handles the assume-role call, so you drop `AWS_PROFILE`. The agent role still needs `sts:AssumeRole` on the deploy role.

**CloudFormation instead of `update-service`.** If the service is defined in a stack, pass the image tag as a parameter and run `aws cloudformation deploy --no-execute-changeset`, show the change set to a person in the `input` stage, then execute it. The stack module of this section shows the commands.

**GitHub Actions.** The same stages work there, with the role obtained by OIDC and no agent role at all: see [OIDC for CI]({{ site.baseurl }}{% link _aws/04-05-oidc-for-ci.md %}) and [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}). Build and push patterns are in [Build and push]({{ site.baseurl }}{% link _cicd/14-03-build-and-push.md %}).

> **Key idea:** a safe ECS deploy is build once with an immutable commit tag, register a task definition from the live one, update the service, wait for it to settle and keep the previous revision to go back to, all under a role that exists for one run.
