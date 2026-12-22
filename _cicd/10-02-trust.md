---
title: "Trust"
order: 2
level: static-analysis
summary: "A static tool works only while developers believe it. False positives, effective false positives, the bar for a new check, and how to roll a rule out without a revolt."
topics: ["false positives", "actionable", "new findings only", "rollout"]
takeaways:
  - "A false positive costs more than it looks: people learn to ignore the tool and miss the real findings."
  - "An effective false positive is a finding the developer did not act on, even if it was technically correct."
  - "A new check should be understandable, actionable, low noise (Google: under 10%) and worth fixing."
  - "Show only new findings, auto-fix what a machine can fix, and keep one config per repository."
  - "Roll a rule out in steps: report only, tune or drop, clean up (or baseline), then enforce."
---

## Noise kills the tool

A tool can be wrong in two ways.

| Error | Meaning | Cost |
|---|---|---|
| **False negative** | a real problem, not reported | a bug or a hole ships |
| **False positive** | a report that is not a real problem | the developer wastes time, then learns to ignore the tool |

Research tends to chase false negatives. In daily practice the second error decides whether a tool survives: once people stop trusting the output, they stop reading it, and the real findings are lost in the pile. Trust is slow to build and fast to lose.

Google's lesson adds a twist. What counts is the **effective false positive**: a finding after which the developer did *not* take a positive action. A technically correct warning still counts as one if the message is confusing, or if the issue is too small to matter. In the other direction, a finding that was "wrong" but made the developer improve the code anyway is not an effective false positive. So you measure behavior (fixed or dismissed), not only correctness.

## The bar for a new check

The Tricorder team accepts a new check only if it meets four criteria. They work for any team adding a rule to a pipeline.

| Criterion | Question to ask |
|---|---|
| **Understandable** | Can any engineer read the message and get it? |
| **Actionable** | Does it say how to fix it, ideally with an automatic fix? |
| **Low noise** | Do developers agree it is real nearly every time? Google's bar was under 10% effective false positives |
| **Worth it** | Will fixing it make the code noticeably better, not just different? |

A check that fails the third line can still run, but as a report on a dashboard, not as a gate on every pull request. And a good message can fix a "bad" rule: Google once got a stream of "not useful" bug reports about a check, only because the message did not say that the function accepts one placeholder type. They rewrote the text and the reports stopped.

> **Note:** for security findings, people accept more noise, because a miss is expensive. Even so, a SAST gate that cries wolf ends up disabled or ignored. Tune it, rather than hoping people put up with it.

## Rules of thumb that keep trust

| Practice | Why |
|---|---|
| **Show new findings only**: on the lines or files the change touched | Old code that works is not worth risky edits. The author owns what they just wrote |
| **Fix automatically whenever you can** | Anything a machine can fix should not cost a human a minute. Formatting belongs here: a reviewer should never comment on whitespace |
| **One config per repository**, not per person | Everyone sees the same results; nobody fixes what someone else re-adds |
| **Give a way to say "not useful"** | A suppression comment with a reason, an issue label, a channel. Track which rules get dismissed most |
| **Own the rules** | Somebody (a platform or tools team, or a rotating owner) reads the dismissals and tunes or retires rules |
| **Let teams add rules** | The person who just fixed a nasty bug can write a rule so it never comes back (Semgrep and CodeQL make this a short file) |
| **Start optional, promote later** | A rule that earns trust in a few projects can become the default |

## Rolling out a rule

You cannot switch a rule to "error" on a codebase that already has 400 violations. Do it in steps.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="Four stages left to right: new rule, report only, clean up, enforce. Under the report only stage a box says tune or drop. A solid arrow goes down from report only to tune or drop, labelled too noisy, and a dashed arrow comes back up, labelled retry.">
    <defs><marker id="tr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 22H201" marker-end="url(#tr-head)" />
    <path class="edge" d="M341 22H401" marker-end="url(#tr-head)" />
    <path class="edge" d="M541 22H601" marker-end="url(#tr-head)" />
    <path class="edge" d="M241 42V92" marker-end="url(#tr-head)" />
    <path class="edge" d="M301 92V42" stroke-dasharray="6 5" marker-end="url(#tr-head)" />
    <text class="edge-label" x="170" y="72">too noisy</text>
    <text class="edge-label" x="338" y="72">retry</text>
    <g class="node node--muted"><rect x="1" y="2" width="140" height="40" rx="8" /><text x="71" y="22">new rule</text></g>
    <g class="node node--proc"><rect x="201" y="2" width="140" height="40" rx="8" /><text x="271" y="22">report only</text></g>
    <g class="node node--proc"><rect x="401" y="2" width="140" height="40" rx="8" /><text x="471" y="22">clean up</text></g>
    <g class="node node--ok"><rect x="601" y="2" width="140" height="40" rx="8" /><text x="671" y="22">enforce</text></g>
    <g class="node node--call"><rect x="201" y="92" width="140" height="40" rx="8" /><text x="271" y="112">tune or drop</text></g>
  </svg>
  <figcaption>A rule earns the right to block merges</figcaption>
</figure>

1. **Report only.** Run it in CI without failing the build. Count findings and watch what people do with them.
2. **Tune or drop.** If most are dismissed, fix the rule or its message, or remove it.
3. **Clean up.** Fix the existing violations (use the tool's auto-fix, or a scripted change), or put them in a **baseline** file so that only new ones count (see the last module of this section).
4. **Enforce.** Turn the rule into a failing check. From now on the count can only go down.

Google runs the check as a compiler error only after the cleanup, and even then only for rules with no effective false positives. Its second rule is blunt: never print compiler warnings, because people ignore them. Either a check breaks the build or it is not shown in the build output (it can still appear as a comment in review).

> **Key idea:** a static tool is only as good as the trust people give it. Keep false positives low, make messages clear, auto-fix what you can, show only new findings, and roll each rule out in steps: report, clean up, then enforce.
