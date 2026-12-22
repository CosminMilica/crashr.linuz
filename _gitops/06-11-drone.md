---
title: "Drone"
order: 11
level: cloud-native-cicd
summary: "Container-native CI with Drone: a server, a runner, and a .drone.yml where every step is a container. Plus where Drone stands in 2026."
topics: ["Drone", ".drone.yml", "runner", "Harness"]
takeaways:
  - "In Drone every step is a container and the pipeline is one `.drone.yml`."
  - "The server takes webhooks and holds secrets; a runner pulls jobs and starts the step containers."
  - "A plugin reads `settings:` as environment variables; `from_secret` reads a Drone secret."
  - "Tag with the short commit SHA, never `latest`, for anything a GitOps tool deploys."
  - "`harness/drone` now redirects to Harness Open Source; check its status before starting something new."
---

## How Drone works

Drone is a CI system with a very small model: **every step is a container**, and the pipeline is one YAML file in the repo. It has two parts.

<figure class="flow" style="--w: 657px">
  <svg viewBox="-2 -2 657 146" role="img" aria-label="Top row, left to right: Git push, Drone server, runner. The runner points down to step containers with the label spawns. Bottom row: step containers point left to image registry with the label pushes.">
    <defs><marker id="g0611-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 21H245" marker-end="url(#g0611-arrow)" />
    <path class="edge" d="M409 21H489" marker-end="url(#g0611-arrow)" />
    <path class="edge" d="M571 41V101" marker-end="url(#g0611-arrow)" />
    <path class="edge" d="M489 121H409" marker-end="url(#g0611-arrow)" />
    <text class="edge-label" x="205" y="11">webhook</text>
    <text class="edge-label" x="449" y="11">job</text>
    <text class="edge-label" x="613" y="76">spawns</text>
    <text class="edge-label" x="449" y="111">pushes</text>
    <g class="node node--muted"><rect x="1" y="1" width="164" height="40" rx="8" /><text x="83" y="21">Git push</text></g>
    <g class="node node--proc"><rect x="245" y="1" width="164" height="40" rx="8" /><text x="327" y="21">Drone server</text></g>
    <g class="node node--proc"><rect x="489" y="1" width="164" height="40" rx="8" /><text x="571" y="21">runner</text></g>
    <g class="node node--ok"><rect x="489" y="101" width="164" height="40" rx="8" /><text x="571" y="121">step containers</text></g>
    <g class="node node--muted"><rect x="245" y="101" width="164" height="40" rx="8" /><text x="327" y="121">image registry</text></g>
  </svg>
  <figcaption>The server decides what to run, the runner runs it in containers</figcaption>
</figure>

| Part | Role |
|---|---|
| Server | Talks to GitHub, GitLab, Gitea and others; receives webhooks; holds secrets and the UI |
| Runner | An agent on a platform (Docker host, Kubernetes, ...); pulls jobs and starts the step containers |
| Plugin | A container that reads `settings:` as environment variables (for example `plugins/docker`) |

## Status in 2026

> **Note:** The `harness/drone` repository now redirects to **Harness Open Source** (`harness/harness`). Its README calls it the next generation of Drone, with Drone's pipeline features still to reach parity. A snapshot of Drone continues on a branch of that repo. Check the current status before you pick Drone for a new project, and compare it with the other CI tools in this module.

## Set up the repository

```
$ export DRONE_SERVER=https://drone.example.com
$ export DRONE_TOKEN=<token from your account page>
$ drone info
$ drone repo enable acme/shop
$ drone secret add --name registry_user --data <user> acme/shop
$ drone secret add --name registry_password --data <password> acme/shop
```

- The token comes from the Drone web UI and goes in a variable (or a git-ignored env file), never into the repo.
- Secrets are per repository and are only readable by steps that ask with `from_secret`. By default they are not given to pull requests from forks.

## The pipeline file

Put `.drone.yml` at the repo root. The default clone step already checks out the commit, so the book's manual clone step is not needed.

```yaml
kind: pipeline
type: docker
name: build

trigger:
  branch:
    - main

steps:
  - name: test
    image: maven:3.9-eclipse-temurin-21
    commands:
      - mvn --batch-mode verify

  - name: publish
    image: plugins/docker:<pinned-version>
    settings:
      repo: registry.example.com/acme/shop
      tags:
        - ${DRONE_COMMIT_SHA:0:8}
      username:
        from_secret: registry_user
      password:
        from_secret: registry_password
```

| Key | Meaning |
|---|---|
| `type: docker` | run on a Docker runner; `type: kubernetes` for the Kubernetes runner |
| `trigger` | which events, branches or tags start the pipeline |
| `steps` | run in order, sharing one workspace directory |
| `image` + `commands` | your own build steps inside any image |
| `settings` | input of a plugin |
| `from_secret` | read a value from a Drone secret |

The tag is the short commit SHA, so every build is traceable. Avoid `latest` for anything a GitOps tool deploys. The image build with `plugins/docker` needs a runner that allows privileged plugins, or use a daemonless builder such as the one in [Buildah]({{ site.baseurl }}{% link _gitops/06-05-buildah-task.md %}).

## Run it

- Push to `main`: the webhook starts the build and the UI shows each step.
- Locally: `drone exec` runs a pipeline file from your machine with the Docker daemon. Secrets are not available there.
- After the image exists, a last step can commit the new tag to the config repo, as in [Push to Git]({{ site.baseurl }}{% link _gitops/06-09-kustomize-push.md %}).

> **Key idea:** In Drone each step is a container and the whole pipeline is one `.drone.yml`; the project has moved under Harness Open Source, so check its status before you start something new.
