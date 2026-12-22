---
title: "Path of a change"
order: 1
level: ci-basics
summary: "What CI and CD mean, and one change followed from your laptop to production: the picture the rest of the course refers to."
topics: ["CI", "CD", "pipeline", "release candidate"]
takeaways:
  - "CI is a habit plus a machine: merge small changes often, and every change is built and tested automatically."
  - "Continuous delivery means ready to release at any moment; continuous deployment removes the release button."
  - "Build the artifact once and promote that exact thing from staging to production; never rebuild it."
  - "Checks grow bigger as you go right, and a change is done only when it runs well for users."
  - "CI is a fast safety net, not proof of correct software: it cannot test what you never wrote."
---

## Two letters, two promises

**Continuous Integration (CI)** is a habit and a machine. The habit: everyone merges small changes into one shared line of code, often. The machine: every change is built and tested automatically, and the result is visible to all.

**CD** stands for two different things:

| Name | Promise | A human still decides... |
|---|---|---|
| **Continuous delivery** | every change that passes the checks is *ready* to release at any moment | when to press the release button |
| **Continuous deployment** | every change that passes the checks *is* released, with no button | nothing; the checks are the decision |

Most teams that say "CD" mean delivery. Deployment is delivery with the last button removed, and it only works if the checks and the rollback are very good. The Continuous delivery section covers the difference in depth.

> **Note:** CI is not a tool. Running Jenkins, GitHub Actions or GitLab CI on a long-lived branch is not continuous integration. The tool is the machine half; the other half is merging small and often (see the Daily habits module in this section).

## The path of a change

This is the picture the rest of the course refers to as **the path of a change**. Follow one small edit.

<figure class="flow" style="--w: 780px">
  <svg viewBox="-2 -2 780 252" role="img" aria-label="The path of a change in two rows. Row one: write code on a laptop, push a branch, open a pull request where checks and review run, merge to main. An arrow runs from the merge down to row two: build and test the merged code once, deploy the same artifact to staging, deploy to production gradually, then watch metrics and alerts. Write code is grey, the next four steps are continuous integration, the last three are continuous delivery.">
    <defs><marker id="path-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 42H200" marker-end="url(#path-head)" />
    <path class="edge" d="M360 42H400" marker-end="url(#path-head)" />
    <path class="edge" d="M560 42H600" marker-end="url(#path-head)" />
    <path class="edge" d="M760 42H772V118H80V150" marker-end="url(#path-head)" />
    <path class="edge" d="M160 172H200" marker-end="url(#path-head)" />
    <path class="edge" d="M360 172H400" marker-end="url(#path-head)" />
    <path class="edge" d="M560 172H600" marker-end="url(#path-head)" />
    <g class="node node--muted"><rect x="0" y="20" width="160" height="44" rx="8" /><text x="80" y="42">write code</text></g>
    <g class="node node--proc"><rect x="200" y="20" width="160" height="44" rx="8" /><text x="280" y="42">push branch</text></g>
    <g class="node node--proc"><rect x="400" y="20" width="160" height="44" rx="8" /><text x="480" y="42">pull request</text></g>
    <g class="node node--proc"><rect x="600" y="20" width="160" height="44" rx="8" /><text x="680" y="42">merge to main</text></g>
    <g class="node node--proc"><rect x="0" y="150" width="160" height="44" rx="8" /><text x="80" y="172">build + test</text></g>
    <g class="node node--ok"><rect x="200" y="150" width="160" height="44" rx="8" /><text x="280" y="172">deploy staging</text></g>
    <g class="node node--ok"><rect x="400" y="150" width="160" height="44" rx="8" /><text x="480" y="172">deploy prod</text></g>
    <g class="node node--ok"><rect x="600" y="150" width="160" height="44" rx="8" /><text x="680" y="172">watch + alert</text></g>
    <text class="edge-label" x="80" y="84">local tests</text>
    <text class="edge-label" x="280" y="84">pipeline starts</text>
    <text class="edge-label" x="480" y="84">checks + review</text>
    <text class="edge-label" x="680" y="84">main stays green</text>
    <text class="edge-label" x="80" y="214">one artifact</text>
    <text class="edge-label" x="280" y="214">same artifact</text>
    <text class="edge-label" x="480" y="214">gradual rollout</text>
    <text class="edge-label" x="680" y="214">metrics, rollback</text>
  </svg>
  <figcaption>Blue steps are CI, teal steps are CD; grey is the part that happens before the pipeline knows about you</figcaption>
</figure>

| Step | What happens | Who or what acts |
|---|---|---|
| **Write code** | you edit, run the fast tests on your machine | you |
| **Push branch** | the push triggers the pipeline on a clean machine | CI server |
| **Pull request** | automatic checks run, a person reads the diff | CI and a reviewer |
| **Merge to main** | only a change that passed is allowed in | branch rules, merge queue |
| **Build + test** | the merged code is built **once** into an artifact (a container image, a package) that is tested | CI |
| **Deploy staging** | the same artifact runs in a production-like place with larger tests | CD |
| **Deploy prod** | a small share of users first, then everyone | CD, often with a human approval |
| **Watch + alert** | real traffic is the last test; bad numbers stop or reverse the rollout | monitoring |

Three ideas are hidden in this one picture, and each later section expands one of them:

1. **The checks get bigger as you go right.** Cheap and quick checks come first. The Presubmit and post-submit module shows who runs what, and when.
2. **The artifact is built once and promoted.** What reaches production is the exact thing that was tested, not a rebuild of it.
3. **Production is part of the path.** A change is not done at merge; it is done when it runs well for users.

## What CI promises and what it does not

CI is a **safety net with a speed requirement**, not a guarantee of correct software.

| CI gives you | CI cannot give you |
|---|---|
| proof that the code builds and the tests pass on a clean machine | tests you never wrote |
| the same answer for everyone, not "works on my laptop" | a good design or a good review |
| a signal within minutes of a change | protection from a slow, flaky or ignored pipeline |
| a record of what was built from which commit | anything about users, load or data it never saw |

The rest of this section teaches how to keep the safety net fast, trusted and read.

> **Key idea:** CI means merging small changes often into one shared line that a machine checks every time; CD carries each passing change on to staging and production, and the path of a change runs from your laptop to monitoring in production.
