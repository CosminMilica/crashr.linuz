---
title: "Rollback"
order: 4
level: delivery
summary: "Rollback versus roll forward, the order of fastest fixes, and the database rule that decides whether going back is possible at all."
topics: ["rollback", "roll forward", "expand and contract"]
takeaways:
  - "Default to rollback first: get users safe, then investigate calmly."
  - "Roll forward when going back is blocked by changed data, or the fix is tiny and the pipeline fast."
  - "Rollback needs old artifacts kept, one command, the same pipeline path, matching config, and practice."
  - "Schema changes must work with the previous code: expand, migrate, switch, then contract."
  - "Cheapest lever first: flag off, then roll back, then roll forward."
---

## Two ways out of a bad release

When a release hurts users, you have two options.

| | **Rollback** | **Roll forward** |
|---|---|---|
| What you do | redeploy the last known good version | ship a new version that contains the fix |
| Speed | fast, nothing new to write or test | as long as it takes to fix, build and test |
| Risk | low, the version ran before | higher, a new change under pressure |
| Fails when | data or an external system has already changed | the cause is not yet understood |
| Best for | clear regression, cause unknown | a tiny obvious fix, or when going back is impossible |

Default to **rollback first**: get users safe, then investigate calmly. Roll forward when going back is blocked (the data changed shape) or when the fix is one line and the pipeline is fast. Never try to debug a live outage as the first move if a known good version is one command away.

## Fastest first

You have more than one lever. Use the cheapest one that works.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 154" role="img" aria-label="Three boxes left to right in order of speed. Turn off the flag: seconds, teal. Roll back to the previous artifact: minutes, blue. Roll forward with a fix: hours, amber. An arrow runs left to right labelled if it does not work, try the next.">
    <defs><marker id="rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 40H268" marker-end="url(#rb-head)" />
    <path class="edge" d="M490 40H538" marker-end="url(#rb-head)" />
    <text class="edge-label" x="244" y="24">or</text>
    <text class="edge-label" x="514" y="24">or</text>
    <g class="node node--ok"><rect x="0" y="18" width="220" height="44" rx="8" /><text x="110" y="40">flag or kill switch</text></g>
    <g class="node node--proc"><rect x="270" y="18" width="220" height="44" rx="8" /><text x="380" y="40">redeploy previous</text></g>
    <g class="node node--call"><rect x="540" y="18" width="220" height="44" rx="8" /><text x="650" y="40">fix and ship</text></g>
    <text class="edge-label" x="110" y="100">seconds</text>
    <text class="edge-label" x="380" y="100">minutes</text>
    <text class="edge-label" x="650" y="100">hours</text>
    <text class="edge-label" x="380" y="136">cheapest and safest first, most work last</text>
  </svg>
  <figcaption>Three levers, ordered by time to take effect</figcaption>
</figure>

## What makes rollback possible

Rollback is a feature you build before you need it.

| Requirement | How |
|---|---|
| **Old artifacts still exist** | keep every released image or package, tagged by version and addressed by digest; never overwrite a tag, and keep a retention policy that does not delete the last few releases |
| **One command or button** | the deploy tool takes a version as input, so "deploy the one before" is the same step as any deploy |
| **Same path as a deploy** | roll back through the pipeline, not around it; a fast path may skip slow optional jobs, but it keeps the approvals, audit trail and artifact checks |
| **Config goes back too** | the old version must run with the settings it was released with, so version config together with the code (next module) |
| **Data allows it** | the database must still work with the old code (below) |
| **You have practised it** | roll back in staging on a schedule; an untested rollback is a hope |

A rollback job in GitHub Actions can be a manually started workflow that takes the version to deploy:

```yaml
name: rollback
on:
  workflow_dispatch:
    inputs:
      version:
        description: "Version tag to deploy, for example v1.4.2"
        required: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production        # same approvals and secrets as a normal deploy
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with: { ref: "refs/tags/{% raw %}${{ inputs.version }}{% endraw %}", persist-credentials: false }
      - run: ./deploy.sh production "$VERSION"
        env:
          VERSION: {% raw %}${{ inputs.version }}{% endraw %}
```

Passing the input through an environment variable, as here, keeps user text out of the shell script line.

## The database decides

Code rolls back in seconds. Data does not. A new version that renames a column, drops a table or rewrites rows may leave the old version unable to run, and a rollback then makes things worse.

The fix is a rule: **schema changes must be backward compatible with the previous version of the code**. Do them in steps, each its own release. This is the **expand and contract** pattern (also called parallel change).

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 192" role="img" aria-label="Four steps from left to right, each its own release. Expand: add the new column, teal. Dual write: the code writes old and new and reads old, blue. Switch and backfill: copy old rows, read new, blue. Contract: drop the old column, amber. A note under the first three steps says old code still works, so rollback is safe. A note under the last says there is no way back after the drop.">
    <defs><marker id="rb2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 40H198" marker-end="url(#rb2-head)" />
    <path class="edge" d="M368 40H396" marker-end="url(#rb2-head)" />
    <path class="edge" d="M566 40H594" marker-end="url(#rb2-head)" />
    <g class="node node--ok"><rect x="0" y="18" width="170" height="44" rx="8" /><text x="85" y="40">1 expand</text></g>
    <g class="node node--proc"><rect x="200" y="18" width="168" height="44" rx="8" /><text x="284" y="40">2 dual write</text></g>
    <g class="node node--proc"><rect x="398" y="18" width="168" height="44" rx="8" /><text x="482" y="40">3 read new</text></g>
    <g class="node node--call"><rect x="596" y="18" width="164" height="44" rx="8" /><text x="678" y="40">4 contract</text></g>
    <text class="edge-label" x="85" y="90">add column</text>
    <text class="edge-label" x="284" y="90">write old + new</text>
    <text class="edge-label" x="482" y="90">backfill, then read new</text>
    <text class="edge-label" x="678" y="90">drop old column</text>
    <text class="edge-label" x="290" y="140">old code still works: rollback is safe</text>
    <text class="edge-label" x="678" y="140">no way back</text>
    <path d="M0 116H580" style="stroke: var(--teal-400); stroke-width: 2; fill: none" />
    <path d="M596 116H760" style="stroke: var(--amber-500); stroke-width: 2; fill: none" />
  </svg>
  <figcaption>Each step can be rolled back until the last one removes the old shape</figcaption>
</figure>

Steps 1 to 3 add and copy; only step 4 destroys. Run step 4 only after the new version has been stable for long enough that you will not want the old one back, and take a backup first. Never combine a destructive schema change and the code that needs it in one deploy.

> **Note:** "Take the service down for a minute while it migrates" is no safety net either. If the migration tool fails halfway, you have a half-migrated database and a version that wants the other half. Expand and contract also removes the downtime.

## Roll forward on purpose

Some teams never roll back; they always fix forward, because the pipeline is fast and the change small. That works when:

- releases are tiny, so the fix is small and obvious;
- the pipeline ends in production in minutes;
- flags let you disable the bad part right away while the fix builds.

Even then, keep a rollback path for the day the fix is not obvious. The choice is not a creed; it is which move is safer **this time**, and the answer is usually the one you have rehearsed.

> **Key idea:** Make going back a boring, rehearsed command: keep old artifacts and configs, roll back through the same pipeline, and keep every schema change compatible with the previous code by expanding first and contracting later. Flag off, then roll back, then roll forward.
