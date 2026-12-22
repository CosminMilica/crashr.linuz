---
title: "Merge queues"
order: 6
level: ci-at-scale
summary: "Keep the main branch green when many people merge at once: merge queues, batching, culprit finding and fast rollback."
topics: ["merge queue", "merge_group", "culprit finding", "rollback"]
takeaways:
  - "Two PRs can each be green and still break `main` together; nobody tested the combination."
  - "A merge queue builds main plus the queued PRs, runs CI on that result, and only then moves `main`."
  - "On GitHub add the `merge_group` event to workflows, or required checks never report for the queue."
  - "Batching divides CI cost by group size, but a failed batch must be bisected; `git bisect run` needs deterministic tests."
  - "When main is red, revert first and fix after; a revert restores a known good state."
---

## The race a green pull request cannot see

Two pull requests, A and B, each pass CI against `main`. Each is fine alone. Merged together they break the build: A renames a function that B calls. Neither CI run tested the **combination**. The more people merge per hour, the more often this happens, and the main branch turns red for everybody.

You can require branches to be "up to date with main" before merging, but then every merge forces everyone else to update and re-run CI. With ten merges a day it is annoying, with a hundred it is impossible.

A **merge queue** solves it: pull requests do not merge directly. They enter a queue; the queue builds the *result of merging* them in order, runs CI on that result, and only then moves `main`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="Pull requests A, B and C are added to the merge queue after review. The queue creates a temporary branch for each: A on top of main, B on top of main plus A, C on top of main plus A and B. CI runs on each temporary branch. If a branch is green, main moves to it. If a branch is red, the pull request is ejected and the ones behind it are rebuilt without it.">
    <defs><marker id="mq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="25" width="130" height="44" rx="8" /><text x="70" y="47">PR A</text></g>
    <g class="node node--proc"><rect x="5" y="103" width="130" height="44" rx="8" /><text x="70" y="125">PR B</text></g>
    <g class="node node--proc"><rect x="5" y="181" width="130" height="44" rx="8" /><text x="70" y="203">PR C</text></g>
    <g class="node node--call"><rect x="205" y="25" width="220" height="44" rx="8" /><text x="315" y="47">main + A</text></g>
    <g class="node node--call"><rect x="205" y="103" width="220" height="44" rx="8" /><text x="315" y="125">main + A + B</text></g>
    <g class="node node--call"><rect x="205" y="181" width="220" height="44" rx="8" /><text x="315" y="203">main + A + B + C</text></g>
    <g class="node node--ok"><rect x="530" y="85" width="200" height="80" rx="8" /><text x="630" y="115">main</text><text x="630" y="140">moves if green</text></g>
    <path class="edge" d="M135 47H205" marker-end="url(#mq-head)" />
    <path class="edge" d="M135 125H205" marker-end="url(#mq-head)" />
    <path class="edge" d="M135 203H205" marker-end="url(#mq-head)" />
    <path class="edge" d="M425 47H475V105H530" marker-end="url(#mq-head)" />
    <path class="edge" d="M425 125H530" marker-end="url(#mq-head)" />
    <path class="edge" d="M425 203H475V145H530" marker-end="url(#mq-head)" />
    <text class="edge-label" x="315" y="90">CI runs on each</text>
  </svg>
  <figcaption>Each queued change is tested on top of everything ahead of it, not on yesterday's main</figcaption>
</figure>

If CI fails on "main + A + B", B is ejected and C is rebuilt as "main + A + C". Nobody's push broke the main branch, and nobody had to rebase by hand.

## GitHub merge queue

On GitHub it is a branch protection (or ruleset) setting, "Require merge queue". Your workflows must also run for the queue's temporary branches, so add the `merge_group` event next to `pull_request`:

```
on:
  pull_request:
  merge_group:
    types: [checks_requested]
  push:
    branches: [main]
```

Without `merge_group` the required checks are never reported for the queue's branches and merges fail. The settings that matter:

| Setting | What it does |
|---|---|
| Merge method | merge, squash or rebase for queued pull requests |
| Build concurrency | how many queue builds run at once |
| Min / max group size and wait time | **batching**: test several pull requests as one group, wait up to a time for the group to fill |
| Only merge non-failing pull requests | off: a group can pass if the last change in it passes together with the earlier ones, which tolerates some flaky failures |
| Status check timeout | how long the queue waits for CI before treating the group as failed |

The required checks should be the **fast, reliable** gate jobs from the earlier modules, because every queued group runs them. Availability depends on the repository type and plan, so check yours. If you want a lighter run for author feedback and a heavier one for the queue, add `if: github.event_name == 'merge_group'` to the heavy jobs.

GitLab calls the idea **merge trains**: merge request pipelines run against the combined result of the requests ahead in the train (a paid-tier feature). Other tools offer the same: Mergify, Graphite, Aviator, and Zuul, the gating system from the OpenStack project where much of the idea comes from.

## Batching and its cost

A queue that tests one pull request at a time has a throughput of one per CI duration. With a 15-minute gate that is four merges an hour. Two ways out:

1. **Parallel speculation.** Build "main + A", "main + A + B", "main + A + B + C" at the same time. This is what build concurrency controls.
2. **Batching.** Test A, B and C as one group; if green, merge all three. This divides the CI cost by the group size.

Batching has a price: when a batch fails you know *a* change broke it, not which. The queue must **bisect**: split the batch, test the halves, and recurse.

## Culprit finding

The same problem exists without a queue. If tests run on every N commits on `main`, a red run points at a range of changes. The classic answer, used by Google's TAP when it batches many changes, is to split the failing batch and re-run each part, and to give developers a tool that binary-searches the range.

You can do it by hand with `git bisect`, using a script that exits non-zero when the bug is present:

```
git bisect start HEAD v2.3.0
git bisect run ./ci/run-failing-test.sh
```

It finds the first bad commit in about log2(n) runs: 100 commits take 7. It only works if the test is **deterministic**. A flaky failure sends bisect to a random commit, which is one more reason to fix flakiness (next module).

## Repair: roll back first

When main is red, the fastest way back is usually to **revert** the culprit, not to write a forward fix under pressure. A revert restores a state that was known to be good. Roll forward only when the fix is tiny and obvious.

| Practice | Why |
|---|---|
| The author owns the fix, but anyone with merge rights may revert | the team should not wait for one person's calendar |
| One person per rotation (Google calls the role the *build cop*) watches main and drops other work when it is red | broken main costs everyone, so somebody must own it |
| No new merges on a red main | stacking changes on a broken base hides the next breakage |
| Automate: revert when confidence in the culprit is high | Google's TAP does this; most teams start with a one-click revert or a bot |
| Track time-to-green | it shows whether the process works |

Tests give confidence to change, and fast rollback gives confidence to undo. You need both.

> **Note:** a merge queue does not replace a fast, hermetic gate; it multiplies its cost. If the gate takes 40 minutes and is flaky, the queue is just a long, unreliable line.

> **Key idea:** a green pull request was tested alone, so test the combination before main moves: use a merge queue with a fast, stable gate, batch to save cost, bisect to find the culprit, and when main is red revert first and fix after.
