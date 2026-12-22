---
title: "Real dependencies"
order: 4
level: larger-tests
summary: "Run the real database and services in tests with Compose and Testcontainers, and give every pull request its own temporary environment."
topics: ["Testcontainers", "Docker Compose", "preview environments"]
takeaways:
  - "Run the real database and broker in containers on the test machine, with Docker Compose or Testcontainers."
  - "`docker compose up --wait` with health checks replaces `sleep 30`; always wait for readiness, never for time."
  - "Pin the image, start once per session and reset state between tests."
  - "A preview environment per pull request gives full fidelity with no queue, and must be deleted on close."
  - "Backstop previews with a time-to-live, keep fork PRs away from credentials, and point previews at sandboxes, never real providers."
---

## Real services on one machine

The cheapest high-fidelity SUT is the real software, started on the machine that runs the test: the real database, the real message broker, your own service built from the branch. Containers make that easy because the CI runner needs nothing installed except a container engine.

Two common ways:

| Approach | The test or the pipeline... | Best for |
|---|---|---|
| **Docker Compose** | starts a whole set of services from a `compose.yaml` file | a multi-service SUT that you also use for local development |
| **Testcontainers** | starts the containers it needs from inside the test code and removes them afterwards | one or two dependencies per test class, in the same language as the test |

Compose, with health checks so that "started" really means "ready":

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_PASSWORD: test
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 2s
      retries: 30
  api:
    build: .
    environment:
      DATABASE_URL: postgres://postgres:test@db:5432/postgres
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "8080:8080"
```

`docker compose up --wait` returns only when every service that defines a health check reports healthy, or fails. That replaces a `sleep 30` in the pipeline. Give your own service a health check too.

Testcontainers, in Python, for a test that needs a real PostgreSQL:

```python
import pytest
from sqlalchemy import create_engine, text
from testcontainers.postgres import PostgresContainer

@pytest.fixture(scope="session")
def engine():
    with PostgresContainer("postgres:16") as pg:      # starts a container, waits until ready
        yield create_engine(pg.get_connection_url())  # random host port, no clashes
                                                      # the container is removed at exit

def test_unique_email(engine):
    with engine.begin() as c:
        c.execute(text("create table u (email text unique)"))
        c.execute(text("insert into u values ('a@example.com')"))
```

Libraries exist for Java, Go, .NET, Node.js and others, with ready-made modules for common databases and brokers. The container port is random, so parallel test runs on one machine do not collide.

Habits that keep these tests dependable:

- **Pin the image** (a version tag at least, a digest for strict reproducibility) so the SUT does not change under you.
- **Start once, reset often.** Starting a database takes seconds. Start it per test session and reset the state between tests (truncate tables, or roll back a transaction) instead of starting one per test.
- **Wait for readiness, never for time.** Use health checks or the library's wait strategy.
- **Use the production launch configuration** of your service, with only the endpoints changed. Otherwise you test a system that exists nowhere else.
- **Check the CI runner can run containers.** Hosted runners usually can; some self-hosted or rootless setups cannot. The Containers in CI section covers building and running images in pipelines.

> **Note:** a test that mounts the host's container socket into a container gives that container control of the host. Do not do it in CI for untrusted code; prefer a remote or rootless engine. The container course covers [why the socket is dangerous]({{ site.baseurl }}{% link _ctr/04-02-mounts-and-flags.md %}).

## One environment per pull request

When the SUT has too many parts for one machine, build a full copy of the system for the change: an **ephemeral** (preview) environment. It has its own namespace, its own database and its own URL. It lives as long as the pull request, then it is deleted.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="A pipeline of five steps: pull request opened or updated, build the image tagged with the commit, deploy to namespace pr-123 with its own data, run end-to-end tests against its URL, and post the result on the pull request. A separate path: pull request closed or merged leads to delete the namespace.">
    <defs><marker id="pre-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M136 28H156" marker-end="url(#pre-head)" />
    <path class="edge" d="M292 28H312" marker-end="url(#pre-head)" />
    <path class="edge" d="M448 28H468" marker-end="url(#pre-head)" />
    <path class="edge" d="M604 28H624" marker-end="url(#pre-head)" />
    <path class="edge" d="M380 52V138" marker-end="url(#pre-head)" />
    <path class="edge" d="M136 164H312" marker-end="url(#pre-head)" />
    <text class="edge-label" x="470" y="100">lives until PR closes</text>
    <g class="node node--proc"><rect x="0" y="4" width="136" height="48" rx="8" /><text x="68" y="28">PR updated</text></g>
    <g class="node node--proc"><rect x="156" y="4" width="136" height="48" rx="8" /><text x="224" y="28">build image</text></g>
    <g class="node node--call"><rect x="312" y="4" width="136" height="48" rx="8" /><text x="380" y="28">deploy pr-N</text></g>
    <g class="node node--proc"><rect x="468" y="4" width="136" height="48" rx="8" /><text x="536" y="28">run tests</text></g>
    <g class="node node--ok"><rect x="624" y="4" width="136" height="48" rx="8" /><text x="692" y="28">report</text></g>
    <g class="node node--muted"><rect x="0" y="140" width="136" height="48" rx="8" /><text x="68" y="164">PR closed</text></g>
    <g class="node node--muted"><rect x="312" y="140" width="136" height="48" rx="8" /><text x="380" y="164">delete pr-N</text></g>
  </svg>
  <figcaption>Create on open, update on every push, delete on close</figcaption>
</figure>

What it gives you: the full topology at high fidelity, no queue for a shared staging, and a URL that a reviewer, a designer or a product owner can click before the code is merged. Some teams use hosted preview features of their front-end platform; for a Kubernetes back end a GitOps controller can create one application per open pull request (Argo CD's ApplicationSet has a pull-request generator for this; see [PR environments]({{ site.baseurl }}{% link _gitops/08-05-pr-environments.md %})).

A sketch in GitHub Actions. The scripts hold the cluster details; the workflow decides when to create and delete:

```yaml
name: preview
on:
  pull_request:
    types: [opened, synchronize, reopened, closed]

concurrency:
  group: preview-{% raw %}${{ github.event.number }}{% endraw %}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  up:
    if: >-
      github.event.action != 'closed' &&
      github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: read
      id-token: write            # short-lived cloud credentials through OIDC
      pull-requests: write       # to comment the URL
    env:
      PR: {% raw %}${{ github.event.number }}{% endraw %}
      SHA: {% raw %}${{ github.event.pull_request.head.sha }}{% endraw %}
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7
        with: { persist-credentials: false }
      - run: ./ci/preview-up.sh "$PR" "$SHA"      # build, push, create namespace pr-$PR, install
      - run: ./ci/e2e.sh "https://pr-$PR.preview.example.com"
  down:
    if: github.event.action == 'closed'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
    env:
      PR: {% raw %}${{ github.event.number }}{% endraw %}
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7
        with: { persist-credentials: false }
      - run: ./ci/preview-down.sh "$PR"
```

Points that decide whether previews are a gain or a bill:

| Point | Why |
|---|---|
| **Cancel superseded runs** (`concurrency`) | two pushes in a row must not race on the same namespace |
| **Always delete**, and add a **time-to-live** as a backstop | a closed PR whose cleanup failed otherwise runs and bills forever; a nightly job that deletes anything older than a few days catches the leaks |
| **Not for fork PRs with secrets** | a fork's code must not run with your cloud credentials; skip the job as above, or use a separate, unprivileged flow |
| **Cheap data** | seed a small, generated data set; do not clone production |
| **Size the environment down** | one replica, small instances, scale to zero when idle |
| **No access to real third parties** | previews talk to sandboxes or doubles, never to production payment or mail providers |

> **Key idea:** put the real database and services in containers for a high-fidelity SUT on one machine, and when that is not enough give each pull request a temporary, auto-deleted environment: realistic, isolated and reviewable.
