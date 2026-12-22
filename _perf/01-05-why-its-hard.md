---
title: "Why it's hard"
order: 5
level: introduction
summary: "Performance is subjective, systems are complex, causes combine, and there is always more than one issue."
topics: ["subjectivity", "bottlenecks", "root cause"]
takeaways:
  - "Performance is subjective, so set a target such as 99% of requests under 200 ms."
  - "Parts that are fine alone can be slow together, and fixing one bottleneck exposes the next."
  - "Several harmless events can line up into one problem, so do not stop at the first suspect."
  - "Every mature project has open performance issues; measure how much each would gain and fix the biggest."
---

## Four reasons

| Challenge | What it means | How to cope |
|---|---|---|
| **Subjective** | "slow" for one user is fine for another | set clear targets |
| **Complex** | no obvious place to start; parts interact | follow a method, look at the whole system |
| **Multiple causes** | several normal things combine into a problem | don't stop at the first suspect |
| **Multiple issues** | software always has known performance issues | measure which ones matter most |

## Subjective

A bug is there or it isn't. Performance is rarely that clear. Is an average disk response time of 2 ms good or bad? It depends on what the application and its users expect.

Turn the opinion into a fact with a **target**, for example:

- average response time under 50 ms
- 99% of requests answered in under 200 ms

## Complex

- **Where do you start?** In the cloud you may not even know which instance to look at. Often you start with a guess ("it's the network") and have to check whether it is right.
- **Interactions:** components that are fine on their own can be slow together. One failing part can drag down others (a **cascading failure**).
- **Moving bottlenecks:** fix one bottleneck and the next one takes its place, so the gain is smaller than you hoped.
- **The workload itself:** some problems only appear under real production traffic and never reproduce in a lab.

You need a holistic view: the system's internals and everything it talks to.

## Multiple causes

There may be no single root cause. Several events, each harmless on its own, can line up:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 160" role="img" aria-label="A nightly backup, a log rotation and a traffic peak are each normal, but together they cause a latency spike.">
    <defs><marker id="hard-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M212 30L418 70" marker-end="url(#hard-head)" />
    <path class="edge" d="M212 80H418" marker-end="url(#hard-head)" />
    <path class="edge" d="M212 130L418 90" marker-end="url(#hard-head)" />
    <g class="node node--muted"><rect x="10" y="10" width="200" height="40" rx="8" /><text x="110" y="30">nightly backup</text></g>
    <g class="node node--muted"><rect x="10" y="60" width="200" height="40" rx="8" /><text x="110" y="80">log rotation</text></g>
    <g class="node node--muted"><rect x="10" y="110" width="200" height="40" rx="8" /><text x="110" y="130">traffic peak</text></g>
    <g class="node node--call"><rect x="420" y="60" width="200" height="40" rx="8" /><text x="520" y="80">latency spike</text></g>
  </svg>
  <figcaption>Three normal events, one problem: none of them is "the" cause</figcaption>
</figure>

## Multiple issues

Search the bug tracker of any mature project for "performance" and you will find open issues. Finding *an* issue is easy. The real job is to find the ones that matter for **your** workload, and to put a number on each: how much faster would things get if you fixed it? That number is what convinces people to spend time on a fix. Latency, the next module, is the best metric for it.

> **Key idea:** define targets to make "slow" objective, expect several causes and several issues, and spend your time on the issue with the biggest measured impact.
