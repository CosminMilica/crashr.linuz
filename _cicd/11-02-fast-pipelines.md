---
title: "Fast pipelines"
order: 2
level: ci-at-scale
summary: "Keep the feedback loop near ten minutes: order jobs by speed, fail fast, cancel stale runs, build once and promote."
topics: ["feedback time", "fail fast", "concurrency", "build once"]
takeaways:
  - "Aim for about ten minutes from push to a verdict on the checks that gate a merge."
  - "Order jobs cheapest first with `needs:`, so a formatting error fails in seconds."
  - "`cancel-in-progress` on pull requests only; on `main` every commit keeps its verdict."
  - "Set `timeout-minutes`: the default limit is six hours, enough to burn a day of budget on one stuck test."
  - "Build once, name the artifact by SHA or digest, and promote it instead of rebuilding."
---

## Why speed is the feature

CI is only continuous if people wait for it. A pipeline that takes 45 minutes teaches the team to push less often, batch work into big branches, switch tasks while they wait and merge less. That is exactly the late integration CI exists to prevent.

A good working target is **about ten minutes from push to a verdict** for the checks that gate a merge. Ten minutes is not a law; it is roughly how long someone waits without opening another task. If your gate takes longer, it is the first thing to fix, before any new check is added.

Measure what you want to improve. Four numbers cover most of it:

| Metric | Question it answers |
|---|---|
| Queue time | how long does a job wait for a runner? |
| Duration (median and p95) | how long from push to verdict? |
| Failure rate by cause | real bugs, flaky tests, or infrastructure? |
| Cost per merged change | what does each merge burn in runner minutes? |

## Order jobs by speed and value

Run the cheapest, most fundamental checks first. A formatting error should fail in seconds, not after the integration suite.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="A pipeline with stages left to right. Stage one, in seconds: lint and format. Stage two, a few minutes: unit tests and build, in parallel. Stage three: integration tests, three jobs in parallel. Stage four: the end-to-end tests, only if earlier stages passed. A red cross at any stage stops the later stages. The image is built once in stage two and reused in later stages.">
    <defs><marker id="fp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="95" width="130" height="50" rx="8" /><text x="70" y="120">lint</text></g>
    <g class="node node--proc"><rect x="195" y="45" width="140" height="50" rx="8" /><text x="265" y="70">unit tests</text></g>
    <g class="node node--call"><rect x="195" y="145" width="140" height="50" rx="8" /><text x="265" y="170">build image</text></g>
    <g class="node node--proc"><rect x="400" y="20" width="140" height="44" rx="8" /><text x="470" y="42">integr. A</text></g>
    <g class="node node--proc"><rect x="400" y="98" width="140" height="44" rx="8" /><text x="470" y="120">integr. B</text></g>
    <g class="node node--proc"><rect x="400" y="176" width="140" height="44" rx="8" /><text x="470" y="198">integr. C</text></g>
    <g class="node node--ok"><rect x="600" y="95" width="130" height="50" rx="8" /><text x="665" y="120">e2e</text></g>
    <path class="edge" d="M135 120H165V70H195" marker-end="url(#fp-head)" />
    <path class="edge" d="M135 120H165V170H195" marker-end="url(#fp-head)" />
    <path class="edge" d="M265 45V10H665V95" marker-end="url(#fp-head)" />
    <path class="edge" d="M335 170H365V198H400" marker-end="url(#fp-head)" />
    <path class="edge" d="M335 170H365V120H400" marker-end="url(#fp-head)" />
    <path class="edge" d="M540 42H570V105H600" marker-end="url(#fp-head)" />
    <path class="edge" d="M540 120H600" marker-end="url(#fp-head)" />
    <path class="edge" d="M540 198H570V135H600" marker-end="url(#fp-head)" />
    <text class="edge-label" x="70" y="170">seconds</text>
    <text class="edge-label" x="265" y="225">minutes</text>
    <text class="edge-label" x="665" y="175">only if all green</text>
  </svg>
  <figcaption>Cheap checks first, independent jobs side by side, the expensive test last</figcaption>
</figure>

In GitHub Actions the order is set with `needs:`; jobs without `needs:` start at once.

```
{% raw %}name: ci
on:
  pull_request:
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.workflow }}-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

permissions:
  contents: read

jobs:
  lint:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint

  unit:
    needs: lint
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm test -- --ci{% endraw %}
```

Three lines do most of the work here:

- **`concurrency` with `cancel-in-progress`** stops the older run of the same pull request when you push again, so the runner time goes to the commit that matters. Cancel only on pull requests: on `main` you want every commit tested, because the history of verdicts is what culprit finding uses later.
- **`timeout-minutes`** turns a hung job into a fast failure. The default limit is six hours, which is long enough to burn a day of budget on one stuck test.
- **`needs`** makes the slow jobs wait for the cheap ones.

The GitLab CI version is the same idea: stages run in order, `needs:` builds a graph that starts jobs early, and `interruptible: true` lets a newer pipeline cancel an older one (with the project setting "auto-cancel redundant pipelines" on).

```
stages: [check, test]
default:
  interruptible: true

lint:
  stage: check
  script: [npm ci, npm run lint]

unit:
  stage: test
  needs: [lint]
  script: [npm ci, npm test -- --ci]
```

## Fail fast, but not blindly

**Fail fast** means: when one job fails, stop the rest, because the run is red anyway. It saves money and time. But if the failing job is one of ten parallel shards, stopping the others hides the other failures and forces a second round trip. Rule of thumb:

- between *stages*: stop at the first red stage;
- between *independent shards or matrix cells*: let them finish (`fail-fast: false`) so the author sees every failure at once.

## Build once, promote the result

Do not rebuild the same thing in every job. Build the image or package once, give it an immutable name (the commit SHA or digest), and let later jobs, the deploy and the release use **that** artifact. Two reasons: it is faster, and what you tested is byte for byte what you ship. A rebuild in the deploy job can pick up a different dependency and silently ship something you never tested.

In Actions, pass files between jobs with `actions/upload-artifact` and `actions/download-artifact`, or push the image to a registry tagged with the commit SHA. The Containers in CI section shows the registry route; the Continuous delivery section shows the promotion.

## Other levers

| Lever | Use it when |
|---|---|
| Cache dependencies and build outputs | every run reinstalls the same things (next module) |
| Shard the slow suite | one test job dominates the time (module after next) |
| Run only what the change affects | a monorepo runs everything for a one-line change |
| Bigger runners | the job is CPU bound and well parallelised; measure first, it is a cost decision |
| A scheduled full run | the cheap gate skips things you still must test, nightly |
| Keep dependencies fresh on a schedule | a service nobody touched for months breaks on the day you need to deploy |

> **Note:** a slow pipeline is almost always one slow stage. Look at the longest path from start to finish (the *critical path*), not at the sum of all jobs. Making a job off the critical path faster changes nothing.

> **Key idea:** aim for a verdict in about ten minutes: cheap checks first, independent jobs in parallel, stale runs cancelled, hung jobs timed out, and every artifact built once and promoted rather than rebuilt.
