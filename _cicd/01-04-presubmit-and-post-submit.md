---
title: "Presubmit & post-submit"
order: 4
level: ci-basics
summary: "Which checks run before a change joins main, which run after, and how release candidates and production probes extend the same idea."
topics: ["presubmit", "post-submit", "green head", "merge queue"]
takeaways:
  - "Presubmit checks run before a change enters main; post-submit checks run after, on the merged result."
  - "Only fast, reliable checks block a merge; slower, more realistic ones run post-submit, on the release candidate and in production."
  - "Two green pull requests can still break main together; a merge queue tests each on main plus the changes ahead of it."
  - "Cut releases from green head, the newest commit that passed the full post-submit run, not from true head."
  - "A release candidate bundles code plus configuration, is built once, and is retested before promotion."
---

## Two moments to check

Google's words for the two moments are useful anywhere:

- **Presubmit**: checks that must pass **before** the change is allowed into main (pull request checks).
- **Post-submit**: checks that run **after** the change is in main, on the merged result.

<figure class="flow" style="--w: 780px">
  <svg viewBox="-2 -2 780 212" role="img" aria-label="Four stages from left to right: pull request with fast reliable tests, main with full build and tests, release candidate with larger tests in staging, and production with probes and a canary. Arrows are labelled merge, cut and promote. Checks get slower and bigger towards the right.">
    <defs><marker id="pre-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 32H210" marker-end="url(#pre-head)" />
    <path class="edge" d="M350 32H420" marker-end="url(#pre-head)" />
    <path class="edge" d="M560 32H630" marker-end="url(#pre-head)" />
    <text class="edge-label" x="175" y="20">merge</text>
    <text class="edge-label" x="385" y="20">cut</text>
    <text class="edge-label" x="595" y="20">promote</text>
    <g class="node node--ok"><rect x="0" y="10" width="140" height="44" rx="8" /><text x="70" y="32">pull request</text></g>
    <g class="node node--proc"><rect x="210" y="10" width="140" height="44" rx="8" /><text x="280" y="32">main</text></g>
    <g class="node node--call"><rect x="420" y="10" width="140" height="44" rx="8" /><text x="490" y="32">candidate</text></g>
    <g class="node node--call"><rect x="630" y="10" width="140" height="44" rx="8" /><text x="700" y="32">production</text></g>
    <text class="edge-label" x="70" y="84">presubmit:</text>
    <text class="edge-label" x="70" y="104">fast, reliable</text>
    <text class="edge-label" x="280" y="84">post-submit:</text>
    <text class="edge-label" x="280" y="104">full build + tests</text>
    <text class="edge-label" x="490" y="84">release candidate:</text>
    <text class="edge-label" x="490" y="104">larger tests, staging</text>
    <text class="edge-label" x="700" y="84">production:</text>
    <text class="edge-label" x="700" y="104">probes, canary</text>
    <path class="edge" d="M0 150H770" marker-end="url(#pre-head)" />
    <text class="edge-label" x="385" y="190">slower, bigger, more realistic, closer to users</text>
  </svg>
  <figcaption>The same change is tested again at every stage, with larger tests each time</figcaption>
</figure>

## What goes where

The rule of thumb is short: **only fast, reliable checks block a merge.**

| Stage | Run here | Why here |
|---|---|---|
| **Presubmit** | formatting and lint, compile, unit tests, a few quick integration tests, secret scan | developers wait for it, so it must be quick and trustworthy; a flaky check here taxes everyone |
| **Post-submit** | everything in presubmit on the merged result, plus slower integration tests, security scans, builds for other platforms | it can take longer and tolerate some noise, as long as someone owns failures |
| **Release candidate** | larger end-to-end tests, upgrade and migration tests, performance checks, manual QA where needed | needs a real deployment; runs on the artifact that may ship |
| **Production** | smoke tests, probers, canary analysis, alerts | the only environment that is really production |

You accept some loss of coverage in presubmit, so you **must** catch what slips through in post-submit, and accept that a few changes will be reverted. The alternative, running every test on every pull request, makes people wait and makes them stop merging.

## Why a green pull request can still break main

Two pull requests can each pass against yesterday's main and still fail **together**, even when they touch different files: one renames a function, the other adds a call to the old name. Google calls this a mid-air collision. It is rare in small teams, common in busy repositories. Three defenses:

| Defense | How |
|---|---|
| **Require up-to-date branches** | GitHub's "require branches to be up to date" setting makes each merge re-test against the latest main; correct, but people queue and re-run |
| **Merge queue** | the system tests each change on top of main plus the changes ahead of it, then merges in order. GitHub has merge queues (workflows get the `merge_group` event); GitLab has merge trains |
| **Fast post-submit and quick revert** | accept the rare collision, detect it within minutes and revert |

A single branch rule makes it all binding: protect `main`, require the status checks by name and require review, so "passed the checks" is enforced rather than hoped for.

```yaml
{% raw %}name: ci
on:
  pull_request:
  push:
    branches: [main]
  merge_group:

permissions:
  contents: read

jobs:
  fast-checks:               # presubmit: required status check
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # pin by SHA, note the version
      - run: make lint test

  slow-checks:               # post-submit only: not blocking a pull request
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>
      - run: make integration-test{% endraw %}
```

Pipeline security (pinned actions, `permissions`) gets its own part at the end of the course; the container course covers it too in [CI & infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}).

## Green head and the release candidate

Run CI on every merge and main splits into two ideas: **true head**, the newest commit, and **green head**, the newest commit that passed the full post-submit run. Cut releases from green head. Developers can start new work from green head too, for a stable base.

A **release candidate** (RC) is a deployable unit that the automation assembles from green code **plus its configuration**. Configuration belongs in it because many production bugs are configuration, not code, and the config must be tested together with the code that reads it. Three more rules:

- **Build once.** The artifact that passed the tests is the one that gets promoted. Rebuilding for each environment tests something that is not what ships.
- **Retest the candidate anyway.** You get a sanity check, a result attached to the exact artifact for audits, and a way to test cherry-picked fixes that were never on main.
- **Test in production, too.** The same checks run against the live system as **probers** show both that production works and that the tests still match reality.

> **Key idea:** only fast, reliable checks block a merge; the slower and more realistic ones run after the merge, on the release candidate and in production, so you trade a little early coverage for speed and catch the rest on the next ring.
