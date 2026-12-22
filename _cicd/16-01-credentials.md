---
title: "Credentials"
order: 1
level: securing-pipelines
summary: "Where pipeline secrets leak (repos, logs, image layers, third-party steps), how to catch them early, and the three places a secret can live, from weakest to strongest."
topics: ["secrets", "secret scanning", "environments", "rotation"]
takeaways:
  - "Secrets leak through git history, logs, image layers, artifacts, third-party steps and fork PRs."
  - "Log masking matches the exact string; base64 or split values print in clear, so it is a net, not a control."
  - "Best is no secret in CI; next a manager reached with a short-lived identity, since a static key just moves the problem."
  - "An environment releases its secrets only to jobs that declare it, with reviewers and a branch rule set in repo settings."
  - "When a secret leaks: revoke or rotate first, check the provider log, and clean history last."
---

## Credentials are the loot

A pipeline needs many secrets: a token to clone, a key to push images, a role to deploy, a license key for a scanner. The Pipeline threats section showed how an attacker reaches a job; [CI & infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}) in the container course has the short checklist, and this section goes deeper. This section is about what the attacker finds once inside, and how to make that find worthless. OWASP calls the weakness *insufficient credential hygiene* (CICD-SEC-6).

| Where it leaks | How | Fix |
|---|---|---|
| **Git history** | a key committed "just for a test"; deleting the file later does not delete the commit | scan before push and in CI; rotate first, rewrite history second |
| **Build logs** | `set -x`, a debug flag, an error message that echoes a URL with a token | masking, `set +x` around secret use, short log retention |
| **Image layers** | `COPY .npmrc` or `ARG TOKEN` used in a `RUN`, then deleted in a later layer (the layer stays) | BuildKit secret mounts; see [Small images]({{ site.baseurl }}{% link _ctr/03-03-small-images.md %}) and [App flaws & secrets]({{ site.baseurl }}{% link _ctr/04-04-app-flaws-and-secrets.md %}) |
| **Artifacts and caches** | a `.env` or a cloud credentials file uploaded with the build output | upload named paths only; never `path: .` |
| **Third-party steps** | every step in a job sees the job's environment | pass a secret to the one step that needs it, not to the job |
| **Fork pull requests** | a workflow that exposes secrets to code from outside | secrets are not given to fork PRs by default; do not undo that |

> **Note:** log masking replaces the exact secret string. A value that was base64-encoded, split or reversed is not recognised and prints in clear. Masking is a safety net, not a control.

## Three places a secret can live

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="Three rows, from weakest to strongest. A variable stored in the CI settings is readable by every step of the job. A secrets manager gives a short-lived token fetched per job. A runtime fetch means the application gets the secret itself and the pipeline never sees the value.">
    <defs><marker id="cred-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 37H301" marker-end="url(#cred-head)" />
    <path class="edge" d="M211 102H301" marker-end="url(#cred-head)" />
    <path class="edge" d="M211 167H301" marker-end="url(#cred-head)" />
    <text class="edge-label" x="256" y="24">weakest</text>
    <text class="edge-label" x="256" y="89">better</text>
    <text class="edge-label" x="256" y="154">strongest</text>
    <g class="node node--call"><rect x="1" y="15" width="210" height="44" rx="8" /><text x="106" y="37">CI variable</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="210" height="44" rx="8" /><text x="106" y="102">secrets manager</text></g>
    <g class="node node--ok"><rect x="1" y="145" width="210" height="44" rx="8" /><text x="106" y="167">runtime fetch</text></g>
    <g class="node node--muted"><rect x="301" y="15" width="398" height="44" rx="8" /><text x="500" y="37">every step of the job can read it</text></g>
    <g class="node node--muted"><rect x="301" y="80" width="398" height="44" rx="8" /><text x="500" y="102">short-lived token, fetched per job</text></g>
    <g class="node node--muted"><rect x="301" y="145" width="398" height="44" rx="8" /><text x="500" y="167">the pipeline never sees the value</text></g>
  </svg>
  <figcaption>The less the pipeline touches a secret, the less there is to steal from it</figcaption>
</figure>

| Model | When | Rules |
|---|---|---|
| **Stored in the CI tool** (GitHub secrets, GitLab CI/CD variables, Jenkins credentials) | tokens that cannot be avoided: a registry login, a scanner licence | low value, narrow scope, one per purpose, a named owner, a rotation date; check that forks and copied job definitions do not get them |
| **In a secrets manager** (Vault, OpenBao, AWS Secrets Manager, GCP Secret Manager, Azure Key Vault) | credentials the job needs for a minute | the job logs in with a short-lived identity token (next module), then reads one path; the right to *exchange* the token and the right to *read* a secret are separate permissions |
| **Never in CI at all** | application runtime secrets | the pipeline deploys with a platform identity (a Kubernetes service account, a cloud role); the running service fetches its own secrets. A leaked pipeline then leaks no application data |

OWASP's advice for the middle row is the important one to remember: a manager that is reached with a **static** key just moves the problem. The bootstrap credential must itself be short-lived.

## Environment secrets with reviewers

A repository secret is readable by any job in any workflow that runs on any branch. A GitHub **environment** narrows that: secrets stored on the environment are released only to jobs that declare it, and the environment can demand a human first.

```
{% raw %}jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production        # secrets of "production" appear only now
    permissions:
      contents: read
    steps:
      - run: ./deploy.sh
        env:
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}   # this step only{% endraw %}
```

The protection rules live in the repository settings (Settings, Environments, `production`), not in the YAML, so a pull request cannot loosen them:

| Setting | Effect |
|---|---|
| **Required reviewers** | the job waits until one of the named people or teams approves; the secrets are not injected before |
| **Prevent self-review** | the person who triggered the run cannot approve it |
| **Deployment branches and tags** | only `main` (or tags such as `v*`) may use the environment; a feature branch that names `production` is refused |
| **Wait timer** | a delay in which a deploy can still be cancelled |

Two checks: availability of required reviewers on private repositories depends on your plan, and a workflow author who can edit `.github/workflows/` can still point a *new* job at a *different* environment, so combine this with the branch rules and CODEOWNERS from the Pipeline threats section. GitLab has the same shape: *protected variables* are given only to jobs on protected branches or tags, and *protected environments* limit who can deploy.

## Catch secrets before they land

Three layers, cheapest first:

1. **On the laptop.** A pre-commit hook with a scanner such as gitleaks or TruffleHog.
2. **At the push.** The Git host can refuse a push that contains a known token format (GitHub calls it *push protection*). Turn it on for the whole organisation.
3. **In CI, and on a schedule.** Scan the full history, not just the diff, because old commits still hold live keys.

```
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: <pin-a-release-tag-or-sha>
    hooks:
      - id: gitleaks
```

For image builds, hand a secret to one `RUN` without writing it to a layer:

```
# syntax=docker/dockerfile:1
FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
```

```
docker build --secret id=npmrc,src=$HOME/.npmrc -t app .
```

> **Note:** when a secret does leak, the order is: **revoke or rotate** it, check the provider's access log for use, and only then clean the history. A key in a public repository is copied by bots within minutes; cleaning first just gives them time.

> **Key idea:** a secret you never give the pipeline cannot leak from it; when you must, give it short-lived, to one step, behind an environment gate, and scan for the ones you forgot.
