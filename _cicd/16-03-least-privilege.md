---
title: "Least privilege"
order: 3
level: securing-pipelines
summary: "Give the workflow token nothing by default, grant per job, gate deploys with environments, and split untrusted pull request builds from privileged follow-up workflows."
topics: ["permissions", "GITHUB_TOKEN", "environments", "pull_request_target"]
takeaways:
  - "Make the org default read-only and start each workflow at `permissions: {}`."
  - "A job-level `permissions:` block replaces the workflow one, so list everything that job needs."
  - "Add `persist-credentials: false` so the token does not stay in `.git/config`."
  - "Untrusted code and secrets must never meet in one job; `pull_request_target` plus a PR checkout breaks that."
  - "Prefer fine-grained tokens or a GitHub App over classic PATs, and read-only deploy keys."
---

## The token every job gets

Each GitHub Actions job receives a `GITHUB_TOKEN`: a short-lived credential for the repository's API. Its power is set by the `permissions:` key. If you do not write one, the repository or organisation default applies, and older repositories can still default to read and **write** on everything. That is the first setting to check: in the organisation settings, make the default **read-only**, and let workflows ask for more.

Write it down in the file anyway, so the file is the source of truth and is reviewed:

```
{% raw %}name: ci
on:
  pull_request:
  push:
    branches: [main]

permissions: {}                 # workflow level: nothing unless a job asks

jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read            # this job may read the repository
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with:
          persist-credentials: false
      - run: make test

  publish:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    permissions:
      contents: read
      packages: write           # push to the registry, and nothing else
      id-token: write           # OIDC, see the previous module
    steps:
      - run: ./publish.sh{% endraw %}
```

`permissions: {}` turns every scope off. A job-level `permissions:` block **replaces** the workflow one; it does not add to it, so list everything the job needs. `persist-credentials: false` stops `actions/checkout` from leaving the token in `.git/config`, where a later step could read it.

| Scope | Grant it only to a job that... |
|---|---|
| `contents: read` | clones the repository (almost all jobs) |
| `contents: write` | pushes a commit or creates a release |
| `pull-requests: write` | comments on or labels pull requests |
| `packages: write` | pushes to the GitHub package registry |
| `id-token: write` | needs an OIDC token for a cloud or for keyless signing |
| `attestations: write` | publishes build attestations (see the last module) |
| `actions: write`, `security-events: write` | rarely; know why |

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 172" role="img" aria-label="A band at the top says the workflow level permissions are empty. Below, four steps in a row: the build job holds contents read; an environment gate needs a reviewer and the main branch; the deploy job holds id-token write; the cloud role is limited by its trust policy. Each step can do only what it was granted.">
    <defs><marker id="lp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 112H181" marker-end="url(#lp-head)" />
    <path class="edge" d="M331 112H361" marker-end="url(#lp-head)" />
    <path class="edge" d="M511 112H541" marker-end="url(#lp-head)" />
    <g class="node node--muted"><rect x="1" y="5" width="698" height="40" rx="8" /><text x="350" y="25">workflow level: permissions: {}  (nothing by default)</text></g>
    <g class="node node--proc"><rect x="1" y="75" width="150" height="74" rx="8" /><text x="76" y="99">build job</text><text x="76" y="125">contents: read</text></g>
    <g class="node node--call"><rect x="181" y="75" width="150" height="74" rx="8" /><text x="256" y="99">environment</text><text x="256" y="125">reviewer, main</text></g>
    <g class="node node--proc"><rect x="361" y="75" width="150" height="74" rx="8" /><text x="436" y="99">deploy job</text><text x="436" y="125">id-token: write</text></g>
    <g class="node node--ok"><rect x="541" y="75" width="158" height="74" rx="8" /><text x="620" y="99">cloud role</text><text x="620" y="125">trust policy</text></g>
  </svg>
  <figcaption>Each step holds one narrow grant; the environment is a human gate before the one powerful job</figcaption>
</figure>

## Fork pull requests and `pull_request_target`

A pull request from a fork runs your workflow on someone else's code. For the `pull_request` event GitHub gives that run a read-only token and **no secrets**, which is the safe default. The `pull_request_target` event does the opposite: it runs the workflow from the **base** branch, with secrets and a write token, so that bots can label or comment. It is safe only while it never touches the contributor's code. The mistake that has hurt many projects is to combine it with a checkout of the pull request:

```
{% raw %}# DANGEROUS: privileged event + untrusted code
on: pull_request_target
jobs:
  build:
    steps:
      - uses: actions/checkout@<sha>
        with:
          ref: ${{ github.event.pull_request.head.sha }}   # attacker's code
      - run: npm ci && npm test      # runs the attacker's scripts with your secrets{% endraw %}
```

The safe pattern is two workflows. The first builds and tests the pull request with no privileges and hands over a result as an artifact. The second runs after it, with permissions, and **only reads the artifact as data**:

```
{% raw %}# .github/workflows/pr.yml           (untrusted code, no secrets)
on: pull_request
permissions: { contents: read }
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<sha>
        with: { persist-credentials: false }
      - run: make test > result.txt
      - uses: actions/upload-artifact@<sha>
        with: { name: result, path: result.txt }

# .github/workflows/comment.yml      (trusted code, has a token)
on:
  workflow_run:
    workflows: [pr]
    types: [completed]
permissions:
  pull-requests: write
jobs:
  comment:
    runs-on: ubuntu-latest
    steps:
      - run: echo "download result.txt, post it as a comment"   # never execute it{% endraw %}
```

The rule is the same for any CI system: untrusted code and secrets must never meet in the same job. GitLab merge request pipelines from forks and Jenkins multibranch jobs have their own switches for this; find them and read them. The attacks themselves (poisoned pipeline execution, script injection through `{% raw %}${{ github.event.* }}{% endraw %}`) are in the Pipeline threats section and in [CI & infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}).

> **Note:** `workflow_run` workflows also run with secrets. Treat the artifact as hostile: do not unzip into the workspace and run something from it, and do not put its contents into a `run:` line.

## Least privilege beyond the token

The same principle applies to the other identities around the pipeline:

| Identity | Tighten it |
|---|---|
| Personal access tokens | use **fine-grained** tokens limited to one repository and an expiry, not classic tokens with `repo` scope; better, a GitHub App with a narrow permission set and short-lived installation tokens |
| Deploy keys | read-only unless the job must push; one key per repository |
| Cloud role | one role per job type, as in the previous module |
| Runner OS user | not root where it can be avoided; no `--privileged` containers in steps |
| Cross-repo access | in GitLab, an allow-list on `CI_JOB_TOKEN`; in GitHub, a separate App token instead of a PAT for "build B needs repo C" |
| Human accounts | SSO, MFA, no shared accounts; remove a person's access the day they leave (identity lifecycle: joiner, mover, leaver) |

> **Key idea:** start every workflow at `permissions: {}`, grant per job exactly what it uses, put the powerful job behind an environment, and never let a job hold both a secret and untrusted code.
