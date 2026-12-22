---
title: "A good pipeline"
order: 6
level: ci-basics
summary: "Fast, reliable, complete: the design rules for a pipeline, the order of its stages, and a first working workflow."
topics: ["pipeline", "build once", "ephemeral", "pipeline as code"]
takeaways:
  - "A good pipeline is fast, reliable and complete: minutes to feedback, same input gives same result, commit to production modelled."
  - "Run cheap, fundamental tests first and in parallel, and fail fast so the slow ones never start."
  - "Build once and promote the artifact; cache by lockfile and run only what changed."
  - "Use clean short-lived machines and keep the pipeline as code in the repository."
  - "Copy three details: `timeout-minutes`, `concurrency` to cancel superseded runs, and top-level `permissions: contents: read`."
---

## Three qualities

A pipeline is the automated version of the path of a change. A good one is **fast**, **reliable** and **complete**.

| Quality | What it means | Smell that it is missing |
|---|---|---|
| **Fast** | feedback in minutes; a new pipeline for a new project takes minutes to set up | people batch changes to avoid waiting; "I'll push after lunch" |
| **Reliable** | the same input gives the same result in the same time; failures mean something | re-run until green; "it passed the second time" |
| **Complete** | every step from commit to production is modelled, not just build and test | someone runs a deploy script by hand on Friday |

Speed is also arithmetic. A one-hour pipeline allows a team of a dozen only a handful of deploys a day, and the team adapts by deploying less often, in bigger and riskier batches. A pipeline under ten minutes removes the reason for batching.

## The stages

<figure class="flow" style="--w: 780px">
  <svg viewBox="-2 -2 780 272" role="img" aria-label="A pipeline left to right: commit, then build once, then three parallel jobs (lint, unit tests, service tests), then publish image, then deploy. A note under build says it runs once. A note under publish image says the same image is promoted to every environment.">
    <defs><marker id="pipe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M100 126H140" marker-end="url(#pipe-head)" />
    <path class="edge" d="M240 126H260V40H280" marker-end="url(#pipe-head)" />
    <path class="edge" d="M240 126H280" marker-end="url(#pipe-head)" />
    <path class="edge" d="M240 126H260V212H280" marker-end="url(#pipe-head)" />
    <path class="edge" d="M440 40H460V126H480" marker-end="url(#pipe-head)" />
    <path class="edge" d="M440 126H480" marker-end="url(#pipe-head)" />
    <path class="edge" d="M440 212H460V126H480" marker-end="url(#pipe-head)" />
    <path class="edge" d="M620 126H660" marker-end="url(#pipe-head)" />
    <g class="node node--muted"><rect x="0" y="104" width="100" height="44" rx="8" /><text x="50" y="126">commit</text></g>
    <g class="node node--proc"><rect x="140" y="104" width="100" height="44" rx="8" /><text x="190" y="126">build</text></g>
    <g class="node node--ok"><rect x="280" y="18" width="160" height="44" rx="8" /><text x="360" y="40">lint</text></g>
    <g class="node node--ok"><rect x="280" y="104" width="160" height="44" rx="8" /><text x="360" y="126">unit tests</text></g>
    <g class="node node--ok"><rect x="280" y="190" width="160" height="44" rx="8" /><text x="360" y="212">service tests</text></g>
    <g class="node node--proc"><rect x="480" y="104" width="140" height="44" rx="8" /><text x="550" y="126">publish image</text></g>
    <g class="node node--call"><rect x="660" y="104" width="100" height="44" rx="8" /><text x="710" y="126">deploy</text></g>
    <text class="edge-label" x="190" y="170">once</text>
    <text class="edge-label" x="360" y="258">in parallel, fastest first</text>
    <text class="edge-label" x="550" y="170">same image</text>
    <text class="edge-label" x="710" y="170">everywhere</text>
  </svg>
  <figcaption>Fan out for the checks, fan in for the artifact</figcaption>
</figure>

## Design rules

| Rule | Why | How |
|---|---|---|
| **Run the fast, fundamental tests first** | a failing unit test makes the slow tests meaningless; you learn in seconds | order stages cheap to dear; fail fast and cancel the rest |
| **Build once, promote the result** | what you test must be what you ship; rebuilds can differ | build an image or package once, push it, and let later stages use that exact artifact |
| **Run in parallel** | the biggest cause of a slow CI is a long serial test suite | split jobs by kind and shard big test suites |
| **Cache what does not change** | dependencies and layers rarely change between commits | cache package directories and container layers, keyed by the lockfile |
| **Run only what changed** | most commits touch a small part | path filters, or a build system that knows what depends on what (the Build systems section) |
| **Use clean, short-lived machines** | no leftover state, and a compromised runner dies with the job | fresh containers or VMs per job |
| **Pipeline as code** | reviewable, versioned, copyable | the workflow file lives in the repository next to the code |
| **Same environment everywhere** | removes "works on my machine" | run the build inside the same container image on your laptop and in CI |
| **Automate everything you can** | manual steps are slow and unrepeatable | where regulation requires a person, make it an explicit approval step, not an unmodelled gap |
| **Design for small releases** | a pipeline cannot rescue a tightly coupled system | loosely coupled services with clear boundaries ship independently |

> **Note:** "you build it, you run it": the team that writes the code also owns its pipeline and its production health. Pipelines owned by a distant team become a queue.

## A first workflow

A small but real pipeline in GitHub Actions: lint and test in parallel on every pull request, and build and push an image only on main, after both passed. (`make` targets stand in for your own commands; the registry login and the deploy step are left out, because the Pipeline end to end section builds them.)

```yaml
{% raw %}name: ci
on:
  pull_request:
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

permissions:
  contents: read

jobs:
  lint:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # pin by SHA, note the version
      - run: make lint

  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>
      - run: make test

  image:
    needs: [lint, test]
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>
      - run: docker build -t app:${{ github.sha }} .{% endraw %}
```

The same shape in GitLab CI uses `stages:` (`lint` and `test` in one stage run in parallel; the next stage starts after they pass) and `rules:` for "only on main". Jenkins calls it a `Jenkinsfile` with `parallel` blocks. The shape is the point, not the syntax.

Three details worth copying: `timeout-minutes` stops a hung job from burning an hour, `concurrency` cancels the superseded run when you push again to the same pull request, and the **top-level `permissions: contents: read`** keeps the token minimal by default.

> **Key idea:** a good pipeline is fast, reliable and complete: cheap checks first and in parallel, one artifact built once and promoted, clean short-lived machines, and the whole path from commit to production written down as code.
