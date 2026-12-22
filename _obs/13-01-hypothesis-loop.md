---
title: "Hypothesis loop"
order: 1
level: troubleshooting
summary: "Troubleshooting as a loop of report, triage, examine, diagnose, test and fix, and the four mistakes that waste the most time."
topics: ["troubleshooting", "hypotheses", "method"]
takeaways:
  - "Troubleshooting is a loop: report, triage, examine, diagnose, test and treat, fix."
  - "You need both a generic method and knowledge of how this system works; either alone is slow or biased."
  - "Four pitfalls: misreading a signal, unsafe tests, anchoring on the last outage, and spurious correlation."
  - "List at least two hypotheses and write what would refute each; a hypothesis no result can refute is a story."
  - "Prefer read-only checks, change one thing at a time with a way back, and keep the hypotheses in the incident ticket."
---

## The loop

Troubleshooting is the scientific method applied to a running system. You collect observations, guess causes that explain them, and run tests that can prove a guess wrong. You repeat until one cause survives, then fix it.

<figure class="flow" style="--w: 716px">
  <svg viewBox="-2 -2 716 110" role="img" aria-label="The troubleshooting loop: a problem report leads to triage, then examine, diagnose, and test and treat. If the test refutes the hypothesis, the loop returns to diagnose. If it confirms, you fix the cause.">
    <defs><marker id="o1301-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M79 23H112" marker-end="url(#o1301-arrow)" />
    <path class="edge" d="M191 23H224" marker-end="url(#o1301-arrow)" />
    <path class="edge" d="M312 23H345" marker-end="url(#o1301-arrow)" />
    <path class="edge" d="M442 23H475" marker-end="url(#o1301-arrow)" />
    <path class="edge" d="M626 23H659" marker-end="url(#o1301-arrow)" />
    <path class="edge" d="M551 45V81H394V46" marker-end="url(#o1301-arrow)" />
    <text class="edge-label" x="472.5" y="101">refuted: new hypothesis</text>
    <g class="node node--proc"><rect x="1" y="1" width="78" height="44" rx="8" /><text x="40" y="23">report</text></g>
    <g class="node node--call"><rect x="113" y="1" width="78" height="44" rx="8" /><text x="152" y="23">triage</text></g>
    <g class="node node--proc"><rect x="225" y="1" width="87" height="44" rx="8" /><text x="268.5" y="23">examine</text></g>
    <g class="node node--proc"><rect x="346" y="1" width="96" height="44" rx="8" /><text x="394" y="23">diagnose</text></g>
    <g class="node node--call"><rect x="476" y="1" width="150" height="44" rx="8" /><text x="551" y="23">test and treat</text></g>
    <g class="node node--ok"><rect x="660" y="1" width="51" height="44" rx="8" /><text x="685.5" y="23">fix</text></g>
  </svg>
  <figcaption>Triage comes before any search for a cause; a refuted test sends you back to diagnose, not to the start</figcaption>
</figure>

| Step | Question | You leave with |
|---|---|---|
| Report | what was expected, what happened, since when? | a ticket or alert with a time and a link |
| Triage | how bad is it, and can I reduce the damage now? | a severity and a mitigation under way |
| Examine | what do the metrics, traces and logs show? | facts, not theories |
| Diagnose | which causes fit the facts? | a short, ranked list of hypotheses |
| Test and treat | which cheap test splits that list? | one cause confirmed, the rest ruled out |
| Fix | how do I remove the cause and stop a repeat? | a change, then a [postmortem]({{ site.baseurl }}{% link _srs/18-07-postmortem.md %}) |

This is the same loop as in the [debug method]({{ site.baseurl }}{% link _srs/15-01-debug-method.md %}) module. This section applies it to a service with metrics, logs and traces.

## Method plus system knowledge

You need two things: a generic method, and knowledge of how *this* system works. The method alone works but is slow, because you rediscover the architecture while the pager rings. Knowledge alone makes you jump to the cause you remember from last time. New on a team? Learn the request path of the main service first: which services it calls, which data stores it owns, what its dashboards look like on a good day.

## Four pitfalls

| Pitfall | What it looks like | Guard |
|---|---|---|
| Misread signal | you read a rate as a count, or the average of a p99 as a p99 | know each panel's query and unit; see [tail latency]({{ site.baseurl }}{% link _obs/03-07-tail-latency.md %}) |
| Unsafe test | you restart or reconfigure the one healthy replica to "see what happens" | prefer read-only checks; change one thing, with a way back |
| Anchoring | "this looks like last month's outage" ends the search | list at least two hypotheses and write what would refute each |
| Spurious correlation | two lines rise together on a dashboard, so one must cause the other | ask for a mechanism and a second signal; a shared cause is common |

With hundreds of panels, some line always matches your symptom by chance. A correlation is a lead to test, not a result. Prefer the simple explanation, but do not assume there is only one: several small faults can add up to one big symptom.

## Write the hypothesis so it can fail

A hypothesis that no result can refute is a story. Put each one on a line with its prediction and its test:

```text
H1  5xx on checkout come from the payments call, not from the database.
    If true : client spans to payments-gateway fail or time out; DB spans stay fast.
    If false: DB p99 rose, payments client p99 stayed flat.
    Test    : one TraceQL search + one PromQL query. Read-only.
```

Keep these lines in the incident ticket. They show your colleagues what you have ruled out, and they become the timeline of the postmortem.

> **Key idea:** troubleshooting is a loop of falsifiable hypotheses tested against data, and the main mistakes are reading a signal wrongly, testing unsafely, anchoring on the last outage and trusting a coincidence.
