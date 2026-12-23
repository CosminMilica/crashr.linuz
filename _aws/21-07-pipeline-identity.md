---
title: "Pipeline identity"
order: 7
level: deploying
summary: "Who the pipeline is on AWS, with no stored keys: a small agent role that may only assume a narrow deploy role, the permission and trust policies of that role, a CLI profile that refreshes itself, and what Jenkins needs installed."
topics: ["Jenkins", "AssumeRole", "deploy role", "profile"]
takeaways:
  - "Do not store AWS keys in Jenkins: the agent's instance or task role is its identity, and a profile assumes the deploy role for each run."
  - "Split two roles: the agent role may only call `sts:AssumeRole` on the deploy role, and the deploy role holds the ECR and ECS rights."
  - "The deploy role needs `ecr:GetAuthorizationToken` on `*`, push actions on one repository, ECS update actions on one service and `iam:PassRole` for the task roles."
  - "A profile with `role_arn` and `credential_source = Ec2InstanceMetadata` makes the CLI assume the role and refresh the credentials itself."
  - "A Jenkins outside AWS has no identity of its own and needs one from a token issuer you trust."
---

## No keys in Jenkins

The job of a deploy pipeline is to push an image and update a service. The usual shortcut is an IAM user whose access key sits in the Jenkins credential store. That key never expires, is readable by anyone who can edit a job, and ends up in build logs and backups. The Roles & federation section explains the alternative: [temporary credentials]({{ site.baseurl }}{% link _aws/04-01-temporary-credentials.md %}) from a role, and, for hosted CI, [OIDC federation]({{ site.baseurl }}{% link _aws/04-05-oidc-for-ci.md %}). The pipeline course covers the CI side in [Credentials]({{ site.baseurl }}{% link _cicd/16-01-credentials.md %}) and [Runners and systems]({{ site.baseurl }}{% link _cicd/16-04-runners-and-systems.md %}). Here we build the Jenkins version.

Which identity the agent has depends on where it runs:

| Where the Jenkins agent runs | Its AWS identity | Notes |
|---|---|---|
| EC2 instance | the instance profile role, read from the metadata service | the usual setup, used in this module |
| ECS task or Fargate | the task role | one task role per agent type |
| EKS pod | a role through Pod Identity or IRSA (see the EKS identity module of the containers section) | one service account per agent pod template |
| outside AWS (own data centre, laptop) | none | needs an identity from elsewhere: a token issuer you trust that AWS can federate with, or a credential broker; a long-lived key is the last resort, with permission only to assume one role and an alert on its use |
| GitHub Actions or another hosted runner | an OIDC token exchanged for a role | the OIDC module above |

## Two roles

Keep the agent weak and let the pipeline step up for the deploy:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 208" role="img" aria-label="The Jenkins agent runs with the instance role shop-jenkins-agent, which can only assume the role shop-deploy. Step 1: the agent calls STS AssumeRole for shop-deploy. Step 2: STS returns temporary credentials that last up to the session duration. Step 3: with them the agent pushes an image to ECR and updates the ECS service. Nothing secret is stored in Jenkins.">
    <defs><marker id="a2107-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="90" width="232" height="80" rx="8" /><text x="117" y="122">Jenkins agent</text><text x="117" y="148">role shop-jenkins-agent</text></g>
    <path class="edge" d="M100 90V32H290" marker-end="url(#a2107-head)" />
    <text class="edge-label" x="170" y="22">1 AssumeRole shop-deploy</text>
    <g class="node node--call"><rect x="290" y="2" width="170" height="60" rx="8" /><text x="375" y="26">STS</text><text x="375" y="48">checks the trust</text></g>
    <path class="edge" d="M330 62V110H233" marker-end="url(#a2107-head)" />
    <text class="edge-label" x="400" y="82">2 temporary</text>
    <text class="edge-label" x="400" y="98">credentials</text>
    <path class="edge" d="M233 150H520" marker-end="url(#a2107-head)" />
    <text class="edge-label" x="377" y="168">3 push image, update service</text>
    <g class="node node--ok"><rect x="520" y="90" width="222" height="80" rx="8" /><text x="631" y="122">ECR + ECS</text><text x="631" y="148">as role shop-deploy</text></g>
    <text class="edge-label" x="117" y="196">no key stored in Jenkins</text>
  </svg>
  <figcaption>The agent role opens one door; the deploy role holds the rights, and its credentials expire by themselves</figcaption>
</figure>

**Agent role** (`shop-jenkins-agent`, on the instance profile): it can do nothing except assume deploy roles. If someone breaks into the agent, they get these permissions and no more.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "sts:AssumeRole",
      "Resource": "arn:aws:iam::123456789012:role/shop-deploy"
    }
  ]
}
```

**Deploy role** (`shop-deploy`), trust policy: only the agent role may assume it.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/shop-jenkins-agent" },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

**Deploy role**, permission policy: what the pipeline of the shop API needs, nothing more.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "Login",
      "Effect": "Allow",
      "Action": "ecr:GetAuthorizationToken",
      "Resource": "*"
    },
    {
      "Sid": "PushShopApi",
      "Effect": "Allow",
      "Action": [
        "ecr:BatchCheckLayerAvailability",
        "ecr:InitiateLayerUpload",
        "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload",
        "ecr:PutImage",
        "ecr:BatchGetImage",
        "ecr:DescribeImages"
      ],
      "Resource": "arn:aws:ecr:eu-central-1:123456789012:repository/shop-api"
    },
    {
      "Sid": "ReadTaskDefinition",
      "Effect": "Allow",
      "Action": "ecs:DescribeTaskDefinition",
      "Resource": "*"
    },
    {
      "Sid": "RegisterTaskDefinition",
      "Effect": "Allow",
      "Action": "ecs:RegisterTaskDefinition",
      "Resource": "arn:aws:ecs:eu-central-1:123456789012:task-definition/shop-api:*"
    },
    {
      "Sid": "DeployService",
      "Effect": "Allow",
      "Action": ["ecs:DescribeServices", "ecs:UpdateService"],
      "Resource": "arn:aws:ecs:eu-central-1:123456789012:service/shop-prod/api"
    },
    {
      "Sid": "PassTaskRoles",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": [
        "arn:aws:iam::123456789012:role/shop-api-task",
        "arn:aws:iam::123456789012:role/shop-api-execution"
      ],
      "Condition": {
        "StringEquals": { "iam:PassedToService": "ecs-tasks.amazonaws.com" }
      }
    }
  ]
}
```

Why each statement is there: ECS cannot register a task definition that names a role the caller may not pass, hence `iam:PassRole`, restricted to the two roles of this service and to the ECS tasks service. Registering and describing task definitions are the one place where the resource cannot be narrowed by service. `ecr:DescribeImages` is for looking up a digest. Because the policy is bound to one repository and one service, a hijacked pipeline cannot touch another service or role, and cannot create new IAM roles. For production, use a separate deploy role in the production account, assumed from the tooling account as in the [cross-account]({{ site.baseurl }}{% link _aws/04-03-cross-account.md %}) module, so a dev pipeline cannot reach prod.

## The profile that does the assuming

On the agent, one profile in `~/.aws/config` makes every `aws` command run as the deploy role. The CLI reads the instance credentials, calls STS, caches the result and renews it before it expires. No Jenkins step has to call STS.

```
[profile shop-deploy]
role_arn = arn:aws:iam::123456789012:role/shop-deploy
credential_source = Ec2InstanceMetadata
role_session_name = jenkins
region = eu-central-1
```

The pipeline then sets `AWS_PROFILE=shop-deploy` and, as a first stage, proves who it is:

```
aws sts get-caller-identity --query Arn --output text
```

The result ends in `assumed-role/shop-deploy/jenkins`. A fixed session name is the price of the profile approach: CloudTrail shows `jenkins` for every run. If you want the build number in the session name, so that an audit line points to one build, assume the role explicitly (the `sts assume-role` call from the temporary credentials module, with `--role-session-name` set to a build id), or use the `withAWS` step of the *Pipeline: AWS Steps* plugin, which takes `role`, `roleAccount` and `roleSessionName` and sets the credentials only inside its block. Both work; the profile needs no plugin.

## What Jenkins needs installed

| You use | It needs | Provided by |
|---|---|---|
| `pipeline`, `agent`, `stages`, `stage`, `steps`, `environment`, `options`, `post`, `when`, `parameters`, `sh`, `echo`, `error`, `timeout`, `retry`, `script`, `input` | the Pipeline suite, including Pipeline: Declarative | the *Pipeline* plugin (`workflow-aggregator`), installed by default with the suggested plugins |
| checkout of the repository | Git support | the *Git* plugin, or the SCM of a multibranch job |
| `options { timestamps() }` | time stamps in the log | the *Timestamper* plugin |
| `withAWS(...)`, `awsIdentity()`, `awaitDeploymentCompletion` | AWS steps | the *Pipeline: AWS Steps* plugin (optional) |
| `docker build` and `docker push` in `sh` | a Docker engine and CLI on the agent | not a plugin: install it on the agent image, and decide whether the Jenkins user may talk to the Docker socket |
| `aws` and `jq` in `sh` | the AWS CLI v2 and `jq` on the agent | install them on the agent image |

> **Note:** the Docker socket is root on the host. For agents that build images from untrusted branches, use a rootless builder or a build service (see [Buildah]({{ site.baseurl }}{% link _gitops/03-03-buildah.md %}) and [in-cluster builds]({{ site.baseurl }}{% link _gitops/03-05-in-cluster-builds.md %}) in the GitOps course), and run pull requests on separate agents from the ones that can assume the deploy role.

> **Key idea:** give the Jenkins agent an AWS role that can only assume the deploy role, put the ECR and ECS rights on the deploy role, and let a profile assume it per run; then there is no key to steal, rotate or leak.
