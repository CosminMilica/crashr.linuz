---
title: "CI is alerting"
order: 5
level: ci-basics
summary: "Why a CI system is the early half of monitoring, and what that teaches about flaky tests, red builds and who should be paged."
topics: ["alerting", "flaky tests", "fidelity", "actionable"]
takeaways:
  - "CI is the early half of your alerting: every red build should be automatic, actionable and owned."
  - "A flaky test is a false alarm; people re-run, then ignore, then miss the real failure."
  - "Handle flakes in order: measure, do not retry silently, quarantine with an owner and deadline, then fix or delete."
  - "Unit tests are cheap and narrow; end-to-end tests are realistic but slow and flaky, so use all three in proportion."
  - "Chasing 100% green is as costly as 100% uptime, but keep security and data checks blocking."
---

## Two systems, one job

Production monitoring watches a running service and raises an alert when something looks wrong. CI watches a **change to the software** and raises an alert when it breaks something. Both exist to find problems **automatically, as early as possible**.

<figure class="flow" style="--w: 780px">
  <svg viewBox="-2 -2 780 172" role="img" aria-label="A left-to-right line. Left, in blue: CI with unit and integration tests, finding problems before release. Middle, in grey: release. Right, in amber: production monitoring with metrics and probers, finding problems after release. A bar underneath says both give an automatic signal someone can act on.">
    <defs><marker id="alert-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M240 32H290" marker-end="url(#alert-head)" />
    <path class="edge" d="M490 32H540" marker-end="url(#alert-head)" />
    <g class="node node--proc"><rect x="0" y="10" width="240" height="44" rx="8" /><text x="120" y="32">CI: tests fail</text></g>
    <g class="node node--muted"><rect x="290" y="10" width="200" height="44" rx="8" /><text x="390" y="32">release</text></g>
    <g class="node node--call"><rect x="540" y="10" width="220" height="44" rx="8" /><text x="650" y="32">alert fires</text></g>
    <text class="edge-label" x="120" y="82">before release</text>
    <text class="edge-label" x="650" y="82">after release</text>
    <g class="node node--ok"><rect x="0" y="108" width="760" height="44" rx="8" /><text x="380" y="130">a signal that is automatic, early and actionable</text></g>
  </svg>
  <figcaption>CI is the left-hand half of the same watch that monitoring keeps over production</figcaption>
</figure>

Seeing CI as alerting lets you reuse what operations has learned. Here is the mapping:

| Alerting idea | CI version |
|---|---|
| Alert on symptoms users feel, not on every internal counter | test the behaviour that matters, not an incidental detail |
| A noisy alert gets muted, and then the real one is missed | a flaky test gets ignored, and then the real failure is missed |
| Every page needs an owner and a runbook | every red build needs an owner and a way to reproduce |
| If it is not actionable, delete or rework it | a test nobody can act on is a cost, not an asset |
| High fidelity signals cost more to run and debug | end-to-end tests are realistic and slow; unit tests are cheap and narrow |
| Error budgets: 100% uptime is not the goal | a 100% green rate is not the goal either |

## Fidelity against cost

Signals differ in how closely they match what users experience, and you pay for that closeness:

| Signal | Fidelity | Cost |
|---|---|---|
| Unit test | low: one piece alone | cheap, fast, rarely flaky |
| Integration test | medium: several real pieces | slower, needs setup |
| End-to-end test or prober | high: the whole system as a user sees it | slow, flaky, hard to debug |

A healthy suite uses all three in proportion (the Testing basics section draws the test pyramid). Brittle low-level checks still help you find the cause once an end-to-end signal says something is wrong. They are poor *alarms*, though, because they fail for reasons users would never notice.

## A flaky test is a false alarm

A test that fails now and then without a code change is the CI equivalent of an alert that pages at 3 a.m. for nothing. The effects are the same: people re-run, then ignore, then stop believing red. What to do:

1. **Measure it.** Track the failure rate per test, and mark a test as flaky when it passes on retry.
2. **Do not hide it silently.** A blind automatic retry turns a real race condition into a quiet delay.
3. **Quarantine fast.** Move the test out of the blocking set, open a ticket with an owner and a deadline, and run it elsewhere.
4. **Fix or delete.** A test that stays quarantined for months is dead weight.

> **Note:** the Continuous integration at scale section covers flake handling in depth: statistics, retries, and tooling that finds the culprit change.

## Do not chase 100% green

The alerting view also gives a more relaxed policy than "nobody merges unless everything is green":

- A perfect green rate is very costly, just like perfect uptime. Chasing it creates a race between testing and merging.
- Not every failure predicts a production problem. If a failing check is known, understood, and cannot affect users, **disabling it with a ticket** is often better than blocking the whole team.
- The red must still be investigated *before* more changes pile on top. Relaxing means "triage quickly", not "ignore".

Be careful with this idea for checks that guard **security or data** (a secret scan, a license check, a migration test). Those should stay blocking; the relaxed policy is for tests whose failure is understood to be harmless.

> **Key idea:** treat CI as the early half of your alerting: every red build should be automatic, actionable and owned, and a flaky or noisy check is a false alarm that teaches people to ignore the real one.
