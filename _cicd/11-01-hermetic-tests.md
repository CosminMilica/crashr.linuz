---
title: "Hermetic tests"
order: 1
level: ci-at-scale
summary: "Tests that depend only on what the job brings with it: why they are stable, how to get them in CI, and what to run before and after the merge."
topics: ["hermetic", "presubmit", "post-submit", "service containers"]
takeaways:
  - "A hermetic test owns its world: same code gives the same answer, so red means \"my change\"."
  - "Leaks are usually the network, a shared database, the clock, unseeded randomness or floating versions."
  - "Get a hermetic backend with fakes, a real instance per job (service container), or record and replay."
  - "Pin the image and seed data; a setup that pulls `latest` is not hermetic."
  - "Presubmit stays fast and deterministic; slow, less stable tests run post-submit and raise alerts."
---

## What hermetic means

A **hermetic test** runs against a world that the test itself sets up and owns. It does not call production, a shared staging database, the public internet or a service that another team can change at any moment. If you run it twice on the same code, you get the same answer. If it fails, the cause is in your change or in the test, nowhere else.

That gives you two properties:

| Property | What it means | Why CI needs it |
|---|---|---|
| **Determinism** | same code and same test give the same result | a red build means "look at my change", so people trust it |
| **Isolation** | nothing outside can break the test, and the test cannot break anything outside | tests can run in parallel, on any runner, at any time, and nobody is paged by a test |

A third benefit shows up later: when CI re-runs an old commit hours or days later to find which change broke something, a hermetic test gives the same verdict it gave then. A test that talks to a live backend does not.

> **Note:** hermetic does not mean "no randomness". Clocks, random numbers and race conditions still make tests flaky. Hermetic only removes the causes that live outside your code. The last module of this section deals with the rest.

## Sources of leakage

Most unstable CI jobs leak in the same few places. Go through this list when a test is red "for no reason".

| Leak | Typical symptom | Fix |
|---|---|---|
| Network to a third party | fails when the API is slow or down | fake it, or record and replay |
| Shared database or queue | fails when two runs write the same rows | one fresh instance per job |
| Wall clock and time zone | fails at midnight, at month end, in another time zone | inject a clock |
| Random data without a seed | fails one run in fifty | print and fix the seed |
| Test order or shared files in `/tmp` | passes alone, fails in the suite | every test creates and cleans its own data |
| Floating dependency versions | red on Monday, nothing changed | lockfiles, pinned base images |
| Developer machine state | "works on my laptop" | run the same container locally and in CI |

## Three ways to get a hermetic backend

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="Three options for the backend a test talks to. A fake is cheap and fast but has limited fidelity. A real instance started inside the job, such as a database service container, has high fidelity and is slower to start. Record and replay stores real responses and plays them back, which is cheap but can be brittle. All three sit inside the job boundary, and a live shared backend sits outside it, shown in grey.">
    <defs><marker id="hm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="150" y="10" width="580" height="230" rx="12" fill="none" stroke="#4b8ec7" stroke-width="2" stroke-dasharray="6 5" />
    <text class="edge-label" x="440" y="32">inside the job: hermetic</text>
    <g class="node node--proc"><rect x="10" y="100" width="110" height="50" rx="8" /><text x="65" y="125">test</text></g>
    <path class="edge" d="M120 125H175V70H235" marker-end="url(#hm-head)" />
    <path class="edge" d="M120 125H235" marker-end="url(#hm-head)" />
    <path class="edge" d="M120 125H175V180H235" marker-end="url(#hm-head)" />
    <g class="node node--ok"><rect x="235" y="45" width="230" height="50" rx="8" /><text x="350" y="70">fake</text></g>
    <g class="node node--ok"><rect x="235" y="100" width="230" height="50" rx="8" /><text x="350" y="125">real instance</text></g>
    <g class="node node--ok"><rect x="235" y="155" width="230" height="50" rx="8" /><text x="350" y="180">record / replay</text></g>
    <text class="edge-label" x="600" y="70">cheap, limited fidelity</text>
    <text class="edge-label" x="600" y="125">high fidelity, slower start</text>
    <text class="edge-label" x="600" y="180">cheap, brittle cache</text>
    <g class="node node--muted"><rect x="10" y="190" width="110" height="40" rx="8" /><text x="65" y="210">live API</text></g>
  </svg>
  <figcaption>Pick a backend that lives inside the job; a live shared service stays outside</figcaption>
</figure>

**Fakes** are small in-memory stand-ins that behave like the real thing for the cases you test. They are fast but someone has to keep them honest.

**Real instances in the job** are the easiest win today. A database or broker in a container, created for this job and thrown away with it, is hermetic enough and has full fidelity. In GitHub Actions that is a *service container*:

```
{% raw %}jobs:
  integration:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    services:
      db:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test-only
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s --health-retries 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run test:integration
        env:
          DATABASE_URL: postgres://postgres:test-only@localhost:5432/postgres{% endraw %}
```

GitLab CI does the same with `services:` on the job. Libraries such as Testcontainers start the containers from the test code itself, so the test runs identically on a laptop and in CI.

**Record and replay** stores real responses once and plays them back. It removes the network, but it has a tuning problem: if the cache matches too loosely, tests pass when they should fail; if it matches too tightly, every small change forces a re-record and a red build that is not a bug. Use it for slow or paid third parties, and refresh the recordings on a schedule.

> **Note:** pin the image (`postgres:17`, better a digest) and the seed data. A hermetic setup that pulls `latest` is not hermetic.

## Before the merge, after the merge

You cannot run every test on every change and still give feedback in minutes. The standard answer is to split by **when** a test runs.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="A timeline in four boxes. Presubmit: fast hermetic tests, blocks the merge, runs on the pull request. Merge. Post-submit: larger and slower tests, live backends allowed, does not block people, alerts on failure. Release candidate: the same suite runs against the build that will ship. A red post-submit result goes back to the author or on-call, who reverts or fixes.">
    <defs><marker id="hm2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="30" width="170" height="60" rx="8" /><text x="90" y="60">presubmit</text></g>
    <g class="node node--ok"><rect x="215" y="30" width="110" height="60" rx="8" /><text x="270" y="60">merge</text></g>
    <g class="node node--call"><rect x="365" y="30" width="170" height="60" rx="8" /><text x="450" y="60">post-submit</text></g>
    <g class="node node--muted"><rect x="575" y="30" width="160" height="60" rx="8" /><text x="655" y="60">release cand.</text></g>
    <path class="edge" d="M175 60H215" marker-end="url(#hm2-head)" />
    <path class="edge" d="M325 60H365" marker-end="url(#hm2-head)" />
    <path class="edge" d="M535 60H575" marker-end="url(#hm2-head)" />
    <text class="edge-label" x="90" y="120">fast, hermetic</text>
    <text class="edge-label" x="90" y="142">blocks the merge</text>
    <text class="edge-label" x="450" y="120">large, slower, live OK</text>
    <text class="edge-label" x="450" y="142">alerts, does not block</text>
    <text class="edge-label" x="655" y="120">same suite</text>
  </svg>
  <figcaption>Fast and stable tests gate the merge; slow and less stable tests run behind it</figcaption>
</figure>

| | Presubmit | Post-submit |
|---|---|---|
| Runs on | the pull request (and the merge queue) | the main branch, per merge or on a schedule |
| Tests | unit tests, linters, a few hermetic integration tests | large integration, end-to-end, performance, tests against real backends |
| Budget | minutes | tens of minutes to hours |
| Failure means | you cannot merge | someone is alerted; fix or revert fast |
| Must be | deterministic | actionable |

Google runs a small team-chosen subset before submit and everything affected afterwards in its global continuous build, TAP, accepting that a rare bad change lands because the cheap subset catches most breakage. Their reported pass-through rate for changes that clear the subset was high. The trade is the point, not the number: **a fast gate plus fast repair beats a slow gate**. The next modules show how to make the gate fast and how to repair quickly.

A cheap trick from the book's Takeout case: run the same post-submit suite against production on a schedule. When a post-submit run fails, compare with the production run. If both fail, the fault is upstream, not in your new build.

Container testing, ephemeral preview environments and contract tests belong to the Larger tests section; this module only sets the rule for CI: what gates the merge must be hermetic.

> **Key idea:** make the tests that gate a merge hermetic (their own database, fakes or replays, pinned inputs) so that red means "my change"; run the slower, less stable tests after the merge and treat their failures as alerts.
