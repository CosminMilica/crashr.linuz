---
title: "Fast feedback"
order: 2
level: ci-basics
summary: "Why a bug costs more the later you find it, what makes feedback useful, and how to measure whether your CI helps."
topics: ["feedback loop", "cost of late bugs", "DORA", "version skew"]
takeaways:
  - "A mistake costs more with every step it survives, so CI pushes discovery toward your own laptop."
  - "Weeks of separate work meet at the merge, where edits that compile alone can fail together."
  - "Feedback loops run from seconds on your machine to days in full production; hit the slow ones least."
  - "A red result must be visible, actionable, findable later and trusted; print the command to reproduce a failure locally."
  - "DORA four keys: deploy frequency, lead time, change failure rate, time to restore; good teams are strong on speed and stability."
---

## The later, the dearer

A mistake is cheapest at the moment you make it. Every step it survives adds people and time to the repair:

<figure class="flow" style="--w: 780px">
  <svg viewBox="-2 -22 780 282" role="img" aria-label="Five bars of rising height from left to right show where a bug can be found: your local run, the pull request checks, after merge, staging, and production. Under each bar is who finds it: you, the author, the team, testers, and customers. The cost of fixing grows with every step to the right.">
    <defs><marker id="fb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M0 14H770" marker-end="url(#fb-head)" />
    <text class="edge-label" x="385" y="-6">cost of fixing the bug</text>
    <g class="node node--ok"><rect x="0" y="150" width="140" height="50" rx="8" /><text x="70" y="175">local run</text></g>
    <g class="node node--ok"><rect x="155" y="120" width="140" height="80" rx="8" /><text x="225" y="160">PR checks</text></g>
    <g class="node node--proc"><rect x="310" y="90" width="140" height="110" rx="8" /><text x="380" y="145">after merge</text></g>
    <g class="node node--call"><rect x="465" y="60" width="140" height="140" rx="8" /><text x="535" y="130">staging</text></g>
    <g class="node node--call"><rect x="620" y="30" width="140" height="170" rx="8" /><text x="690" y="115">production</text></g>
    <text class="edge-label" x="70" y="226">you</text>
    <text class="edge-label" x="225" y="226">the author</text>
    <text class="edge-label" x="380" y="226">the team</text>
    <text class="edge-label" x="535" y="226">testers</text>
    <text class="edge-label" x="690" y="226">customers</text>
    <text class="edge-label" x="385" y="252">who finds the bug</text>
  </svg>
  <figcaption>Bar height is the cost to repair; CI exists to move discovery to the left</figcaption>
</figure>

Why it grows:

- **Context fades.** A few minutes after a push you remember what you changed. A week later you have to relearn it.
- **The wrong person debugs.** Late failures land on someone who did not write the code.
- **More people are hurt.** A broken main blocks the team; a broken release hurts users.
- **Later changes pile on top.** The longer a bug lives, the more code depends on it, and the harder a revert gets.

Integration has its own version of this. If two people work apart for weeks, their changes meet for the first time at the merge, and the conflicts are semantic as well as textual: both edits compile alone and fail together. This is why CI says "integrate often": the cost of a merge grows faster than the size of the change.

## A ladder of feedback loops

Every time a change meets some environment and you see the result, that is a feedback loop. They run from quick and cheap to slow and costly:

| Loop | Typical speed | Notes |
|---|---|---|
| Edit, compile, run on your machine | seconds | your own best friend; keep it fast |
| Pre-commit hooks and the pull request checks | minutes | the main job of CI |
| Integration of changes from several teams, after merge | tens of minutes | catches what a lone pull request could not see |
| A shared staging environment | hours | larger tests, other services at their latest version |
| Early users, then a canary share of production | hours to days | real traffic, small blast radius |
| Everyone in production | days | the loop you want to hit least |

Two tools shorten the right end of the ladder. A **canary** sends a new version to a small share of production first. A **feature flag** ships code switched off and turns it on for a few users, so a bad change is undone with a switch rather than a rollout. Both can create **version skew**: for a while two versions of the code, data format or configuration run side by side, and they must tolerate each other. The Continuous delivery section returns to both.

> **Note:** the original definition says integration is checked by "an automated build". Today dependencies change under you as well: another team's service, a base image, a library, a runtime. Treat them as part of what you integrate and test; the Dependencies section covers the tooling.

## Feedback must be seen and usable

A fast red light that nobody can read is almost as bad as no light.

| Property | In practice |
|---|---|
| **Visible to everyone** | results are on the pull request and in a shared dashboard, not only on the author's screen |
| **Actionable** | the failure names the test, the line, the expected and the actual value; one failure does not hide ten others |
| **Findable later** | logs and test history are kept, so you can see when a test began to fail and on which commit |
| **Trusted** | a red build means something; flaky tests are fixed or quarantined fast (the CI at scale section) |
| **Automatic** | nobody has to remember to run it; reviewers do not take "I ran it locally" as an answer |

A cheap upgrade: make each failing step print the command to reproduce it locally. A failure you can reproduce in one copy-paste is a failure that gets fixed.

## Measuring whether it works

Opinions about speed are cheap, so measure the delivery loop. The research programme **DORA** (DevOps Research and Assessment, now part of Google Cloud) found that a small set of numbers separates high from low performing teams, and calls them the **four keys**:

| Key | Question it answers |
|---|---|
| Deployment frequency | how often do we ship to production? |
| Lead time for changes | how long from commit to running in production? |
| Change failure rate | what share of deploys cause a failure that needs a fix? |
| Time to restore service | how fast do we recover when one does? (later reports call it failed deployment recovery time) |

The first two measure speed, the last two stability, and the surprising result is that good teams are strong on both, not trading one for the other. Later DORA reports have added further measures, such as rework rate, so check the current report before quoting definitions. Use the numbers to see your own trend, not to rank people.

> **Key idea:** a bug costs more with every step it survives, so CI exists to push discovery towards your laptop; build a ladder of fast loops, make each result visible and actionable, and measure lead time and failure rate to know it works.
