---
title: "Why containers"
order: 1
level: containers-in-ci
summary: "What containers buy a delivery pipeline (the same environment on a laptop, in CI and in production) and a realistic order in which to adopt them."
topics: ["Docker", "Compose", "CI environment", "adoption"]
takeaways:
  - "An image packages the program with everything it loads, so what you tested is what you ship."
  - "An image gives the same software, not the same data or load; staging without real data finds fewer bugs."
  - "Compose describes the app once; `depends_on` with a health condition makes it safe in CI."
  - "Three ideas: the job runs in a container, starts service containers, or builds images."
  - "Adopt in steps: Dockerfile, Compose, e2e tests in CI, auto-deploy to staging, then production."
---

## One environment, three places

A pipeline is only as trustworthy as the match between where the code was tested and where it runs. Without containers, "works on my machine" has three causes: the laptop, the CI runner and production each have different packages, versions and settings.

A container image fixes that by packaging the program **with** everything it loads. The same image runs on a laptop, in the CI job and in the cluster. What you tested is what you ship.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 212" role="img" aria-label="One image built from source feeds three places: a developer laptop running Compose, a CI job that runs the tests, and a production cluster. The image is the same in all three; only the configuration around it changes.">
    <defs><marker id="why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 100H251" marker-end="url(#why-head)" />
    <path class="edge" d="M431 100H461V28H491" marker-end="url(#why-head)" />
    <path class="edge" d="M431 100H491" marker-end="url(#why-head)" />
    <path class="edge" d="M431 100H461V172H491" marker-end="url(#why-head)" />
    <g class="node node--muted"><rect x="1" y="80" width="180" height="40" rx="8" /><text x="91" y="100">source + Dockerfile</text></g>
    <g class="node node--ok"><rect x="251" y="80" width="180" height="40" rx="8" /><text x="341" y="100">one image</text></g>
    <g class="node node--proc"><rect x="491" y="8" width="208" height="40" rx="8" /><text x="595" y="28">laptop (Compose)</text></g>
    <g class="node node--proc"><rect x="491" y="80" width="208" height="40" rx="8" /><text x="595" y="100">CI job: tests</text></g>
    <g class="node node--proc"><rect x="491" y="152" width="208" height="40" rx="8" /><text x="595" y="172">cluster: production</text></g>
  </svg>
  <figcaption>The image is the unit that moves; configuration is injected around it</figcaption>
</figure>

## What it gives a pipeline

| Benefit | In practice |
|---|---|
| **Fast, repeatable dev setup** | `git clone`, then `docker compose up`: the app and its database, cache and queue run in minutes on any laptop |
| **Disposable test dependencies** | a CI job starts a real Postgres or Redis for its tests and throws it away; no shared test database that drifts |
| **Easy deploys** | the artefact is one image with one name; deploying is "run this image", on a VM, a cluster or a managed service |
| **Less risky releases** | the deploy artefact is byte-identical to the one that passed the tests, and rolling back means running the previous image |

Containers do not turn a monolith into microservices and do not replace the team habits that make delivery safe. They remove one class of surprise: the environment.

> **Note:** an image gives you the same *software*, not the same *data* or *load*. Staging that has none of production's data still finds fewer bugs than production does.

## A compose file for development and tests

**Compose** describes a multi-container app in one file. The same file serves the developer and the CI job.

```
# compose.yaml
services:
  web:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgres://app:app@db:5432/app
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app
      POSTGRES_DB: app
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 2s
      retries: 15
```

The command is `docker compose` (a plugin of the Docker CLI); the old standalone `docker-compose` with its `version:` key is gone, and current Compose ignores that key. `depends_on` with a health condition makes the web container wait until the database answers, which is what makes the file safe to use in CI.

## Containers in the CI job itself

There are three separate ideas, and teams mix them up.

| Idea | What it means | Example |
|---|---|---|
| **Job runs in a container** | the build tools come from an image you choose, so the job environment is pinned like any other dependency | `container: node:22` in GitHub Actions, `image:` in GitLab CI |
| **Job starts service containers** | the databases and queues your tests need run beside the job | `services:` in GitHub Actions and GitLab CI, `docker compose up -d --wait` in any CI |
| **Job builds images** | the pipeline produces the image you ship | the next modules |

```
{% raw %}jobs:
  test:
    runs-on: ubuntu-latest
    services:
      db:
        image: postgres:17
        env: { POSTGRES_PASSWORD: app }
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 2s --health-retries 15
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7
      - run: make test
        env:
          DATABASE_URL: postgres://postgres:app@localhost:5432/postgres{% endraw %}
```

For hermetic, no-network tests, see the Testing and CI at scale sections of this course. For the security of the images you pull into a job, see [image risks]({{ site.baseurl }}{% link _ctr/03-01-image-risks.md %}).

## A realistic adoption order

Do not containerize everything in one quarter. Move in steps, each of which pays for itself before the next starts.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 112" role="img" aria-label="Five adoption steps in order: containerize one project with a Dockerfile, add a Compose file for local development, run end-to-end tests in CI with Compose, build and push an image on every merge and deploy it to staging automatically, then deploy to production on a button or on every green merge.">
    <defs><marker id="why-head2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 40H144" marker-end="url(#why-head2)" />
    <path class="edge" d="M266 40H288" marker-end="url(#why-head2)" />
    <path class="edge" d="M410 40H432" marker-end="url(#why-head2)" />
    <path class="edge" d="M554 40H576" marker-end="url(#why-head2)" />
    <g class="node node--muted"><rect x="1" y="10" width="120" height="60" rx="8" /><text x="61" y="30">1 first</text><text x="61" y="50">Dockerfile</text></g>
    <g class="node node--muted"><rect x="145" y="10" width="120" height="60" rx="8" /><text x="205" y="30">2 Compose</text><text x="205" y="50">for dev</text></g>
    <g class="node node--proc"><rect x="289" y="10" width="120" height="60" rx="8" /><text x="349" y="30">3 e2e tests</text><text x="349" y="50">in CI</text></g>
    <g class="node node--proc"><rect x="433" y="10" width="120" height="60" rx="8" /><text x="493" y="30">4 push image</text><text x="493" y="50">to staging</text></g>
    <g class="node node--ok"><rect x="577" y="10" width="120" height="60" rx="8" /><text x="637" y="30">5 production</text><text x="637" y="50">deploy</text></g>
    <text class="edge-label" x="348" y="100">each step is useful on its own: stop wherever the value stops</text>
  </svg>
  <figcaption>Start small, with a project that is simple and low-risk, then widen</figcaption>
</figure>

1. **Pick a first project** that is simple, changes often and is not the crown jewel (a small internal service or a stateless API with an owner who will fix it), **write its Dockerfile** and get the image to run. Fix the "it needs this one file on my laptop" surprises you find; they were bugs already.
2. **Add Compose** so a new colleague runs the whole app with one command. This alone often pays for the project.
3. **Run end-to-end tests in CI** against the Compose stack. This is the first time the container, not the laptop, is the source of truth.
4. **Build and push an image on every merge, and deploy it to staging automatically.** Now every change is on a real environment within minutes.
5. **Deploy to production** from the same image, by a button first and then, when the tests and rollbacks have earned trust, on every green merge. The Continuous delivery section covers that last step.

> **Key idea:** a container image is the one artefact that is built once, tested in CI and run in production, so adopt it in small steps that each stand on their own: Dockerfile, Compose, tests in CI, auto-deploy to staging, then production.
