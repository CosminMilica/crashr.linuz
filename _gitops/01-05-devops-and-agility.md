---
title: "Culture"
order: 5
level: introduction
summary: "GitOps as the delivery side of DevOps: shorter lead time, a feedback loop, and the habit change that comes with it."
topics: ["DevOps", "lead time", "culture"]
takeaways:
  - "Lead time is the time from \"we need this\" to \"it runs for users\"; GitOps shortens the last stretch."
  - "DevOps is the culture of shared ownership; GitOps makes it concrete with a commit and an agent."
  - "The hard part is people: ops stop fixing live and developers own manifests."
  - "Start with one service and one cluster, and measure merge-to-running time and manual changes reverted."
---

## Lead time

**Lead time** is the time from "we need this" to "it runs for users". Agile and DevOps try to shrink it. GitOps helps in the last stretch: once a change is merged, delivery is automatic and the same every time.

<figure class="flow" style="--w: 755px">
  <svg viewBox="-2 -2 755 95" role="img" aria-label="Four steps in a row: pull request, review and merge, auto-deploy, live feedback. An arrow leads from live feedback back to the pull request: feedback drives the next change.">
    <defs><marker id="g0105-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 26H201" marker-end="url(#g0105-arrow)" />
    <path class="edge" d="M351 26H401" marker-end="url(#g0105-arrow)" />
    <path class="edge" d="M551 26H601" marker-end="url(#g0105-arrow)" />
    <path class="edge" d="M676 51V89H76V51" marker-end="url(#g0105-arrow)" />
    <text class="edge-label" x="376" y="78">next change</text>
    <g class="node node--proc"><rect x="1" y="1" width="150" height="50" rx="8" /><text x="76" y="26">pull request</text></g>
    <g class="node node--proc"><rect x="201" y="1" width="150" height="50" rx="8" /><text x="276" y="26">review, merge</text></g>
    <g class="node node--ok"><rect x="401" y="1" width="150" height="50" rx="8" /><text x="476" y="26">auto-deploy</text></g>
    <g class="node node--muted"><rect x="601" y="1" width="150" height="50" rx="8" /><text x="676" y="26">live feedback</text></g>
  </svg>
  <figcaption>Seeing code run for real is what feeds the next change</figcaption>
</figure>

## DevOps and GitOps

| | DevOps | GitOps |
|---|---|---|
| What it is | culture: shared ownership of build and run | a technique that makes that ownership concrete |
| Unit of work | team practice | a commit and an agent |
| Shows up as | fewer hand-offs | no one deploys by hand |

GitOps is also a common base for **platform engineering**: a platform team owns the engine and repo layout, product teams ship by opening PRs.

## The hard part is people

- Ops must accept that "fixing it live" is no longer the normal path.
- Developers must own manifests, not only code.
- Reviewers need rules: who approves production, who can merge.
- Start small: one service, one cluster, then widen.

Measure it. Useful numbers are the time from merge to running, how often a rollback is needed, and how many manual changes the agent had to revert.

> **Key idea:** GitOps shortens lead time by making deployment a side effect of a merge, but it only pays off when the team really stops changing clusters by hand.
