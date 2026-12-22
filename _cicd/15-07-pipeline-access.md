---
title: "Pipeline access"
order: 7
level: pipeline-threats
summary: "SEC-5: what a job can reach once code runs in it, why shared and persistent runners spread a compromise, and how to shrink each job's reach."
topics: ["PBAC", "runners", "least privilege"]
takeaways:
  - "Assume a job will be compromised and shrink what it can reach: data, token, host and network."
  - "Set `permissions: {}` at the top and give each job only what it needs; scope secrets to one job or step."
  - "A persistent runner lets job 2 read what job 1 left behind; use ephemeral, one-job runners."
  - "Never share a runner between trust levels, and no privileged containers or Docker socket in build jobs."
  - "Limit egress to an allow-list and block the metadata endpoint (IMDSv2, hop limit 1 on AWS)."
---

## Blast radius of one job

Earlier modules were about getting code to run. This one is about **what happens next**. Once an attacker's command runs in a job, the damage is set by what the job can reach: secrets, tokens, the machine under it, other jobs on that machine, the network, the cloud. OWASP calls the controls for this *pipeline-based access controls* (PBAC). Good PBAC means a compromised job is a small incident.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 314" role="img" aria-label="An amber box, a malicious step, leads into a persistent shared runner. From the runner, four arrows lead to grey boxes: other jobs' files and caches, the runner host and Docker, the cloud metadata endpoint, and the internal network.">
    <defs><marker id="pbc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="115" width="150" height="50" rx="8" /><text x="75" y="130.5">malicious</text><text x="75" y="149.5">step</text></g>
    <g class="node node--proc"><rect x="200" y="100" width="170" height="80" rx="8" /><text x="285" y="130.5">persistent</text><text x="285" y="149.5">shared runner</text></g>
    <path class="edge" d="M150 140 L200 140" marker-end="url(#pbc-head)" />
    <g class="node node--muted"><rect x="450" y="8" width="310" height="56" rx="8" /><text x="605" y="26.5">other jobs' files,</text><text x="605" y="45.5">caches</text></g>
    <path class="edge" d="M370 140 L410 140 L410 36 L450 36" marker-end="url(#pbc-head)" />
    <g class="node node--muted"><rect x="450" y="84" width="310" height="56" rx="8" /><text x="605" y="102.5">runner host,</text><text x="605" y="121.5">Docker</text></g>
    <path class="edge" d="M370 140 L410 140 L410 112 L450 112" marker-end="url(#pbc-head)" />
    <g class="node node--muted"><rect x="450" y="160" width="310" height="56" rx="8" /><text x="605" y="178.5">cloud metadata</text><text x="605" y="197.5">endpoint</text></g>
    <path class="edge" d="M370 140 L410 140 L410 188 L450 188" marker-end="url(#pbc-head)" />
    <g class="node node--muted"><rect x="450" y="236" width="310" height="56" rx="8" /><text x="605" y="264">internal network</text></g>
    <path class="edge" d="M370 140 L410 140 L410 264 L450 264" marker-end="url(#pbc-head)" />
  </svg>
  <figcaption>What a malicious step can reach from a shared runner</figcaption>
</figure>

The reach has four layers, and each has its own fix:

| Layer | Typical mistake | Fix |
|---|---|---|
| **Data**: secrets and variables | all secrets visible to all jobs, set at the top of the workflow | scope secrets to the one job or step that needs them; use environments |
| **Token**: what the CI token may do on the SCM | default token can write to the repository | declare `permissions:` per job, default read-only |
| **Host**: the runner | persistent self-hosted machine reused by many jobs, `docker.sock` mounted, privileged containers | ephemeral runner, one job and then thrown away |
| **Network**: egress and internal | the job can open any connection, reach the metadata service and internal hosts | egress allow-list, block the metadata endpoint, separate network per trust level |

## Data and token

```yaml
{% raw %}# vulnerable: secrets and a write token for every step, including third-party actions
on: [push, pull_request]
permissions: write-all
env:
  DEPLOY_KEY: ${{ secrets.DEPLOY_KEY }}
  NPM_TOKEN: ${{ secrets.NPM_TOKEN }}
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
      - uses: some-org/lint-action@<full-40-char-commit-sha>
      - run: make test{% endraw %}
```

The test job and the lint action get the deploy key and the publish token. Anything in them, or in `make test`, can send both away.

```yaml
{% raw %}# fixed: nothing by default, each job takes only what it needs
on: [push, pull_request]
permissions: {}
jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with: { persist-credentials: false }
      - uses: some-org/lint-action@<full-40-char-commit-sha>
      - run: make test
  deploy:
    if: github.ref == 'refs/heads/main'
    needs: test
    runs-on: ubuntu-latest
    environment: production          # holds DEPLOY_KEY, needs approval
    permissions:
      contents: read
    steps:
      - run: ./deploy.sh
        env:
          DEPLOY_KEY: ${{ secrets.DEPLOY_KEY }}{% endraw %}
```

In GitLab CI the same ideas are **protected variables** and **environment-scoped variables**, plus short-lived tokens from `id_tokens:` instead of stored cloud keys. In Jenkins use credentials bound to a folder or job and wrap them with `withCredentials` only around the step that uses them.

> **Note:** a secret set as an environment variable of one step is visible to that process and its children only; a secret set at workflow level is visible to every step. Scope it as narrowly as the syntax lets you.

## The runner

A **persistent** runner (a self-hosted VM that runs job after job) is the biggest multiplier in PBAC. Job 2 can read what job 1 left behind: the workspace, caches, credentials written to disk, a poisoned tool in `PATH`, a container image. An attacker who owns one job owns the runner, and everything that runs on it later.

| Rule | Why |
|---|---|
| **Ephemeral runners**: one job per runner, created fresh, destroyed after | nothing survives to the next job. GitHub self-hosted runners support an ephemeral mode, GitHub-hosted runners are fresh per job, and the Kubernetes runner controllers and GitLab's autoscaling executors do the same |
| Do not share a runner between trust levels | pull requests, main-branch builds and deploys belong on different runner pools, with different cloud roles |
| No self-hosted runners for public repositories | any pull request is code on your machine |
| No privileged containers and no Docker socket in build jobs | root on the host is one step away. Use a rootless or daemonless builder; see [Mounts & flags]({{ site.baseurl }}{% link _ctr/04-02-mounts-and-flags.md %}) for why the Docker socket and privileged mode are root on the host, and [Rootless]({{ site.baseurl }}{% link _ctr/02-06-user-namespaces-and-rootless.md %}) for the alternative |
| Run the job as a normal user with a patched OS image | an unprivileged account limits the damage of a compromised step |
| Rebuild the runner image on a schedule | old tools carry old holes |

OWASP gives a concrete case. Teleport (a security company) had a CI that ran pull requests from the internet in a privileged container on a shared node; a researcher turned that into root on the node, secrets, and the ability to release malicious artifacts. The pull request was the whole attack.

## The network

A build that can reach everywhere can also send everything out. Limit it:

- **Egress allow-list** for build jobs: the package proxy, the registry, the SCM. Tools exist for this on hosted runners (for example Harden-Runner for GitHub Actions); on your own runners use a firewall or a Kubernetes `NetworkPolicy`.
- **Block the cloud metadata endpoint** from build containers, or require the hardened version (IMDSv2 with a hop limit of 1 on AWS), so that a job cannot borrow the node's role.
- **Separate networks** for CI and production: a runner that can reach the production database can be told to.

> **Key idea:** assume a job will be compromised and make that boring: each job gets its own secrets, a minimal token, a fresh runner and a short list of places it may talk to.
