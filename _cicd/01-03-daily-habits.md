---
title: "Daily habits"
order: 3
level: ci-basics
summary: "The practices Martin Fowler listed for continuous integration, what each one buys you, and a quick test of whether your team really does CI."
topics: ["mainline", "broken build", "10-minute build", "trunk"]
takeaways:
  - "CI is what people do: one main line, everyone merges to it every day, and every merge is built on a clean machine."
  - "Merging daily does not mean finishing a feature daily; hide unfinished work behind a flag."
  - "Aim for a result in under about 10 minutes, or people stop merging often."
  - "A red main is everyone's problem: fix or revert at once, and revert is a normal blameless tool."
  - "Honest test: daily merges, automatic builds, green again in about ten minutes, and a green you trust enough to release."
---

## CI is what people do

The practice is older than GitHub Actions. It grew out of Extreme Programming, and **Martin Fowler** wrote its best-known description (first in 2000, revised in 2006 and rewritten in 2024). The tools have changed completely; the practices have not.

<figure class="flow" style="--w: 780px">
  <svg viewBox="-2 -2 780 232" role="img" aria-label="Two lanes compare integration styles. Top lane: a long feature branch of weeks of work done alone, then one big merge on merge day, in amber. Bottom lane: six small teal boxes, one for each day, each merged to main the same day.">
    <defs><marker id="habit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="385" y="10">long-lived branch</text>
    <path class="edge" d="M580 52H620" marker-end="url(#habit-head)" />
    <g class="node node--call"><rect x="0" y="30" width="580" height="44" rx="8" /><text x="290" y="52">weeks of work alone while main moves on</text></g>
    <g class="node node--call"><rect x="620" y="30" width="140" height="44" rx="8" /><text x="690" y="52">big merge</text></g>
    <text class="edge-label" x="385" y="122">small changes merged daily</text>
    <g class="node node--ok"><rect x="0" y="142" width="110" height="44" rx="8" /><text x="55" y="164">day 1</text></g>
    <g class="node node--ok"><rect x="130" y="142" width="110" height="44" rx="8" /><text x="185" y="164">day 2</text></g>
    <g class="node node--ok"><rect x="260" y="142" width="110" height="44" rx="8" /><text x="315" y="164">day 3</text></g>
    <g class="node node--ok"><rect x="390" y="142" width="110" height="44" rx="8" /><text x="445" y="164">day 4</text></g>
    <g class="node node--ok"><rect x="520" y="142" width="110" height="44" rx="8" /><text x="575" y="164">day 5</text></g>
    <g class="node node--ok"><rect x="650" y="142" width="110" height="44" rx="8" /><text x="705" y="164">day 6</text></g>
    <text class="edge-label" x="385" y="214">each box is merged, built and tested the same day</text>
  </svg>
  <figcaption>The big merge is where the surprises are stored up; small merges spread them out</figcaption>
</figure>

## The practices

| Practice | Why it matters | How |
|---|---|---|
| **One shared repository, one main line** | everyone knows what "the latest" is | a single `main` that is the source of truth |
| **Automate the build** | anyone, and any machine, can build from a clean checkout with one command | `make build`, `./gradlew build`, `bazel build //...`; no manual steps |
| **Make the build test itself** | a green build means something | tests run as part of the same command |
| **Everyone merges to main every day** | integration problems stay small | short-lived branches, feature flags for unfinished work |
| **Every merge is built on a clean machine** | removes "works on my laptop" | the CI server, not your workstation, is the judge |
| **Fix a broken build at once** | a red main blocks everyone and hides new failures | stop, fix forward or revert within minutes |
| **Keep the build fast** | slow feedback means people stop merging often | rule of thumb: under 10 minutes to a result |
| **Test in a copy of production** | bugs hide in the differences | containers, the same OS, the same config shape |
| **Make the latest build easy to get** | testers and stakeholders can try it | artifacts in a registry; preview environments |
| **Everyone can see the state** | trust and shared ownership | status on the pull request, a dashboard, a chat bot |
| **Automate deployment** | the last manual step is where mistakes live | the Continuous delivery section |

> **Note:** "merge to main every day" does not mean "finish a feature every day". Merge the unfinished work behind a flag, or in steps that are each safe to run. Branch strategies are in the Version control section.

## When the build breaks

The single most important team rule is about the red build:

1. A red main is **everyone's problem**, and fixing it beats any new work.
2. The author of the breaking change owns the fix, unless a revert is faster. **Reverting is a normal, blameless tool.**
3. While main is red, no new merges go in (a merge queue enforces this; see the next module).
4. Every failure is treated as a bug, in the code or in the test. If the test is the problem (flaky, outdated), fix or remove it now.

Keep the rule *sensible*: if the cause is well understood and clearly cannot affect users, blocking all work for hours is a worse trade than a short exception. The goal is a build people trust, not a ritual.

## The honest test

How do you know your team is doing CI and not merely owning a CI server? Ask four questions, in order:

| Question | If the answer is no |
|---|---|
| Does everyone merge to main at least once a day? | you have branches, not integration |
| Does each merge start an automatic build and test? | the safety net has holes |
| When it fails, is it green again within about ten minutes? | the red is ignored or the build is too slow |
| Do people trust a green result enough to release from it? | tests are too thin or too flaky |

Most teams that believe they do CI fail on the first or the last question.

> **Key idea:** continuous integration is a set of habits: merge small to one main line every day, build and test every merge on a clean machine, keep it under about ten minutes, and treat a red main as the team's top priority.
