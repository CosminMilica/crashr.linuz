---
title: "The same in GitLab CI"
order: 7
level: pipeline
summary: "Map each stage and each GitHub Actions feature used here to its GitLab CI form, with a compact .gitlab-ci.yml."
topics: ["GitLab CI", "stages", "protected environments"]
takeaways:
  - "The pipeline shape (build once, pass the digest, gate production) is the same; only the vocabulary changes."
  - "A dotenv report artifact carries the digest between jobs, replacing GitHub job outputs."
  - "`resource_group` replaces `concurrency`, `id_tokens` replaces `id-token: write`, merge trains replace the merge queue."
  - "`when: manual` alone lets anyone who can run the pipeline deploy; add a protected environment."
  - "Learn the shape first and the syntax second."
---

## Same design, different words

The design carries over unchanged: build once, pass the digest on, deploy through environments, gate production with a person. Only the vocabulary and a few mechanisms differ.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 192" role="img" aria-label="Two rows with the same five stages. The top row shows the GitHub Actions form: pull request workflow, build job, staging job, canary job, promote job. The bottom row shows the GitLab CI form: test stage, build stage, staging stage, canary stage, promote stage. Arrows join the stages left to right in both rows.">
    <defs><marker id="gl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 48H156" marker-end="url(#gl-head)" />
    <path class="edge" d="M286 48H311" marker-end="url(#gl-head)" />
    <path class="edge" d="M441 48H466" marker-end="url(#gl-head)" />
    <path class="edge" d="M596 48H621" marker-end="url(#gl-head)" />
    <path class="edge" d="M131 140H156" marker-end="url(#gl-head)" />
    <path class="edge" d="M286 140H311" marker-end="url(#gl-head)" />
    <path class="edge" d="M441 140H466" marker-end="url(#gl-head)" />
    <path class="edge" d="M596 140H621" marker-end="url(#gl-head)" />
    <text class="edge-label" x="66" y="12">GitHub Actions</text>
    <text class="edge-label" x="48" y="104">GitLab CI</text>
    <g class="node node--muted"><rect x="1" y="28" width="130" height="40" rx="8" /><text x="66" y="48">pull_request</text></g>
    <g class="node node--proc"><rect x="156" y="28" width="130" height="40" rx="8" /><text x="221" y="48">build job</text></g>
    <g class="node node--proc"><rect x="311" y="28" width="130" height="40" rx="8" /><text x="376" y="48">staging job</text></g>
    <g class="node node--call"><rect x="466" y="28" width="130" height="40" rx="8" /><text x="531" y="48">canary job</text></g>
    <g class="node node--ok"><rect x="621" y="28" width="130" height="40" rx="8" /><text x="686" y="48">promote job</text></g>
    <g class="node node--muted"><rect x="1" y="120" width="130" height="40" rx="8" /><text x="66" y="140">test stage</text></g>
    <g class="node node--proc"><rect x="156" y="120" width="130" height="40" rx="8" /><text x="221" y="140">build stage</text></g>
    <g class="node node--proc"><rect x="311" y="120" width="130" height="40" rx="8" /><text x="376" y="140">staging stage</text></g>
    <g class="node node--call"><rect x="466" y="120" width="130" height="40" rx="8" /><text x="531" y="140">canary stage</text></g>
    <g class="node node--ok"><rect x="621" y="120" width="130" height="40" rx="8" /><text x="686" y="140">promote stage</text></g>
  </svg>
  <figcaption>The same stages in both systems; only the vocabulary changes</figcaption>
</figure>

## The mapping

| Need | GitHub Actions (this section) | GitLab CI |
|---|---|---|
| Pipeline file | several files in `.github/workflows/` | one `.gitlab-ci.yml`, split with `include:` |
| Pull request run | `on: pull_request` | merge request pipeline, `rules: if: $CI_PIPELINE_SOURCE == "merge_request_event"` |
| Merge queue | `merge_group` | merge trains |
| Order | `needs:` between jobs | `stages:` for order, `needs:` for a graph |
| Test database | `services:` | `services:` (reachable by the service name as host name) |
| Registry | GHCR with `GITHUB_TOKEN` | the project's Container Registry with `CI_REGISTRY_USER` and `CI_REGISTRY_PASSWORD` (or the job token) |
| Hand the digest on | job `outputs:` | a **dotenv report** artifact that later jobs receive through `needs:` |
| Reusable deploy | reusable workflow, `workflow_call` | a hidden job (`.deploy`) with `extends:`, or a CI/CD component |
| One deploy at a time | `concurrency:` | `resource_group:` |
| Cancel superseded runs | `cancel-in-progress` | `interruptible: true` with auto-cancel of redundant pipelines |
| Environments | `environment:` and its reviewers | `environment:` and **protected environments** with approval rules |
| Manual gate | required reviewers | `when: manual` on the job; approvals on a protected environment (a paid-tier feature, check your tier) |
| Cloud access without keys | `permissions: id-token: write` | `id_tokens:` with an `aud` value |
| Least privilege | `permissions:` per job | no per-job token scopes; limit the **job token** allowlist and use protected variables and protected branches |
| Manual rollback | `workflow_dispatch` with inputs | a pipeline started from the web form with a prefilled variable, or the **Re-deploy** action on an earlier deployment in the Environments page |
| Per-environment values | environment `vars.*` and secrets | CI/CD variables with an environment scope |

## A compact .gitlab-ci.yml

Untested sketch of the same pipeline; the deploy script, the login helper and the tools image are the same ideas as before.

```yaml
stages: [test, build, staging, canary, production]

workflow:
  auto_cancel:
    on_new_commit: interruptible

default:
  interruptible: true

.on-mr-or-main:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

.on-main:
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

lint:
  stage: test
  extends: .on-mr-or-main
  image: node:24-alpine
  script: [npm ci, npm run lint]

test:
  stage: test
  extends: .on-mr-or-main
  image: node:24-alpine
  services: [postgres:17]
  variables:
    POSTGRES_PASSWORD: ci-only-password
    DB_HOST: postgres
    DB_USER: postgres
    DB_PASSWORD: ci-only-password
  script: [npm ci, npm run migrate, npm test]

build:
  stage: build
  extends: .on-main
  interruptible: false
  image: docker:cli
  services: [docker:dind]
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker buildx build --push --metadata-file meta.json -t "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHA" .
    - digest=$(sed -n 's/.*"containerimage.digest": "\(sha256:[0-9a-f]*\)".*/\1/p' meta.json)
    - echo "IMAGE=$CI_REGISTRY_IMAGE@$digest" > build.env
  artifacts:
    reports:
      dotenv: build.env

.deploy:
  image: $DEPLOY_TOOLS_IMAGE
  interruptible: false
  needs: [build]
  id_tokens:
    CLOUD_TOKEN:
      aud: https://cloud.example.com
  script:
    - ./ci/cloud-login.sh
    - ./ci/deploy.sh "$MODE"
    - ./ci/smoke.sh

staging:
  extends: [.deploy, .on-main]
  stage: staging
  resource_group: staging
  environment: { name: staging, url: "https://staging.example.com" }
  variables: { MODE: staging }

canary:
  extends: [.deploy, .on-main]
  stage: canary
  needs: [build, staging]
  resource_group: production
  environment: { name: production, url: "https://app.example.com" }
  variables: { MODE: canary }
  when: manual

promote:
  extends: [.deploy, .on-main]
  stage: production
  needs: [build, canary]
  resource_group: production
  environment: { name: production, url: "https://app.example.com" }
  variables: { MODE: promote }
  when: manual
```

Notes on the differences that matter:

- `when: manual` alone lets anyone who can run the pipeline press the button. Combine it with a **protected environment** so only named roles can deploy to `production`.
- A dotenv variable such as `IMAGE` is visible in the later jobs only if they list the producing job in `needs:` (or run in a later stage with the artifact dependency).
- The base `docker:cli` and `docker:dind` images are shown without versions to keep the sketch short; pin real versions, or digests, in your file.
- There is no `kaniko` here on purpose: building without a Docker daemon is possible with Buildah or BuildKit in rootless mode, and the Containers in CI section lists the options and their current status.

Jenkins, Buildkite and CircleCI express the same stages with a `Jenkinsfile` and its `stage` blocks, a `pipeline.yml` with `wait` and `block` steps, and `workflows` with `approval` jobs. The vocabulary changes; the pipeline shape does not.

> **Key idea:** stages, digest hand-off, environments with a human gate, short-lived tokens and a rollback path are the pipeline; GitHub Actions and GitLab CI are two spellings of it, so learn the shape first and the syntax second.
