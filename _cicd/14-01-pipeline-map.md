---
title: "The pipeline map"
order: 1
level: pipeline
summary: "One small service, four workflow files, and the stages that carry a commit from a pull request to production and back."
topics: ["GitHub Actions", "workflow design", "environments"]
takeaways:
  - "Build once, identify the image by digest, and pass that same digest through staging, canary and production."
  - "Split workflows by trigger and trust: `ci.yml` holds no deploy rights, only `release.yml` and `rollback.yml` touch a cluster."
  - "`deploy.yml` is reusable: staging and production differ only in variables and secrets."
  - "The `production` environment has required reviewers; deploy jobs use OIDC, not stored keys."
  - "Fail safe: a failed canary check stops the release and restores the old version."
---

## What we build

The earlier sections taught the parts: version control, tests, containers, delivery. This section wires them into **one working pipeline** for one small service. The service is a Node.js address book with a PostgreSQL database that runs on Kubernetes. The language does not matter; the shape of the pipeline does.

The pipeline follows one rule from the delivery section: **build once, deploy the same artifact everywhere**. The image is built a single time, identified by its digest, and that exact image moves through staging and production. Nothing is rebuilt on the way.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 262" role="img" aria-label="A pull request runs ci.yml. After a merge to main, release.yml runs four stages from left to right: build, staging, canary and promote, joined by arrows. A separate manual workflow, rollback.yml, sits below promote and has an arrow up to it, meaning it redeploys an older image.">
    <defs><marker id="pm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 42H191" marker-end="url(#pm-head)" />
    <path class="edge" d="M341 42H401" marker-end="url(#pm-head)" />
    <path class="edge" d="M486 64V92H71V122" marker-end="url(#pm-head)" />
    <path class="edge" d="M141 147H201" marker-end="url(#pm-head)" />
    <path class="edge" d="M341 147H401" marker-end="url(#pm-head)" />
    <path class="edge" d="M541 147H601" marker-end="url(#pm-head)" />
    <path class="edge" d="M656 232V172" marker-end="url(#pm-head)" />
    <text class="edge-label" x="171" y="132">digest</text>
    <text class="edge-label" x="371" y="132">gate</text>
    <text class="edge-label" x="571" y="132">ok</text>
    <text class="edge-label" x="710" y="204">old digest</text>
    <g class="node node--muted"><rect x="1" y="20" width="150" height="44" rx="8" /><text x="76" y="42">pull request</text></g>
    <g class="node node--proc"><rect x="191" y="20" width="150" height="44" rx="8" /><text x="266" y="42">ci.yml</text></g>
    <g class="node node--muted"><rect x="401" y="20" width="170" height="44" rx="8" /><text x="486" y="42">merge to main</text></g>
    <g class="node node--proc"><rect x="1" y="122" width="140" height="50" rx="8" /><text x="71" y="147">build</text></g>
    <g class="node node--proc"><rect x="201" y="122" width="140" height="50" rx="8" /><text x="271" y="147">staging</text></g>
    <g class="node node--call"><rect x="401" y="122" width="140" height="50" rx="8" /><text x="471" y="147">canary</text></g>
    <g class="node node--ok"><rect x="601" y="122" width="140" height="50" rx="8" /><text x="671" y="147">promote</text></g>
    <g class="node node--call"><rect x="571" y="232" width="170" height="26" rx="8" /><text x="656" y="245">rollback.yml</text></g>
  </svg>
  <figcaption>Four workflow files; <code>release.yml</code> holds the four stages in the middle row</figcaption>
</figure>

## The files

```
.github/workflows/
  ci.yml          pull requests and the merge queue: lint, test, build check
  release.yml     push to main: build and push, staging, canary, promote
  deploy.yml      reusable: one deploy step used by release and rollback
  rollback.yml    manual: put an earlier image back
k8s/
  base/           Deployment (stable), Deployment (canary), Service, migration Job
Dockerfile
```

| File | Trigger | Job of the file |
|---|---|---|
| `ci.yml` | pull request, merge group | prove the change is safe to merge; never pushes or deploys |
| `release.yml` | push to `main` | turn the merged commit into an image and walk it to production |
| `deploy.yml` | called by other workflows | the same deploy logic for staging, canary, promote and rollback |
| `rollback.yml` | manual (`workflow_dispatch`) | redeploy a known good digest |

Splitting by **trigger and trust** keeps each file short. The pull request workflow runs code from branches you may not fully trust, so it holds no deploy rights. Only `release.yml` and `rollback.yml`, which run on `main`, can touch a cluster.

## Design rules we follow

| Rule | How the pipeline does it |
|---|---|
| Build once | the build job outputs an image **digest**; every later stage uses `image@sha256:...` |
| Same deploy code everywhere | `deploy.yml` takes an environment name and a mode; staging and production differ only in variables and secrets |
| Least privilege per job | `permissions:` is set to `contents: read` at the top, and each job adds only what it needs |
| Humans where it matters | the `production` **environment** has required reviewers; staging has none |
| Cloud access without stored keys | a deploy job asks the cloud for a short-lived token through **OIDC** instead of reading a saved access key; the Securing pipelines section explains the trust setup |
| Fail safe | a failed canary check stops the release and puts the old version back |

> **Note:** a reusable workflow declares `on: workflow_call`, and a caller starts it with `uses: ./.github/workflows/deploy.yml`. It runs as a separate job, so the caller grants its `permissions:`.

The next modules build the files in order. The book this section follows used one commercial CI product; the design here is the same, and the last module maps it to GitLab CI.

> **Key idea:** a good pipeline is a few small workflows split by trigger and trust, which build one image, identify it by digest, and pass that same digest through staging, canary and production.
