---
title: "Test and treat"
order: 5
level: troubleshooting
summary: "Design tests that rule causes out, change one thing at a time, avoid the observer effect, and keep negative results."
topics: ["testing", "experiments", "negative results", "notes"]
takeaways:
  - "Prefer read-only observation to settle a question; treat (change production) only when just a change can tell."
  - "A good test splits the hypothesis list; run the cheapest and likeliest first, from where real traffic starts."
  - "Debug logging adds work, so compare the changed pod with an untouched one."
  - "Change one variable on a small slice, mark the time with an annotation, compare, then keep or revert and write down which."
  - "Negative results are results: record what you ruled out, with the evidence and the scope."
---

## Two kinds of test

Once you have a short list of causes, test them. There are two ways:

| Kind | What you do | Risk |
|---|---|---|
| Observe | compare the system with what each hypothesis predicts: a trace, a query, a config diff | none, read-only |
| Treat | change the system in a controlled way and watch the SLI | a change in production |

Always use an observation when one can settle the question. A treatment is for the cases where only a change can tell. It also confirms a fix, since "the error ratio fell when I did X" is stronger than "the logs looked normal".

<figure class="flow" style="--w: 639px">
  <svg viewBox="-2 -2 639 110" role="img" aria-label="A test cycle: predict the result, change one thing, watch the SLI. If the change helps, keep it. If it has no effect, write down the negative result and return to predict with the next hypothesis.">
    <defs><marker id="o1305-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M88 23H137" marker-end="url(#o1305-arrow)" />
    <path class="edge" d="M306 23H355" marker-end="url(#o1305-arrow)" />
    <path class="edge" d="M497 23H546" marker-end="url(#o1305-arrow)" />
    <path class="edge" d="M426.5 45V81H44.5V46" marker-end="url(#o1305-arrow)" />
    <text class="edge-label" x="235.5" y="101">no effect: write it down, next hypothesis</text>
    <g class="node node--proc"><rect x="1" y="1" width="87" height="44" rx="8" /><text x="44.5" y="23">predict</text></g>
    <g class="node node--call"><rect x="138" y="1" width="168" height="44" rx="8" /><text x="222" y="23">change one thing</text></g>
    <g class="node node--proc"><rect x="356" y="1" width="141" height="44" rx="8" /><text x="426.5" y="23">watch the SLI</text></g>
    <g class="node node--ok"><rect x="547" y="1" width="87" height="44" rx="8" /><text x="590.5" y="23">keep it</text></g>
  </svg>
  <figcaption>Every test starts with a written prediction; a test with no effect is still a result</figcaption>
</figure>

## Design the test

- **Split the list.** A good test rules some hypotheses in and others out. "Do pay calls fail when the gateway is called directly from a debug pod?" separates the gateway from the checkout pool.
- **Cheapest and likeliest first.** Test the network path before you suspect a rights change on the second machine. Order by probability and by risk.
- **Beware confounders.** A ping from your laptop fails because of a firewall rule, not because the service is down. Run the test from the place where the real traffic starts.
- **Beware the observer effect.** Turning on debug logging adds work. If latency gets worse afterwards, you cannot tell whether the cause or the logging did it. Raise logging on one pod, and compare it with a pod that was left alone.
- **Expect weak evidence.** Races and deadlocks rarely reproduce on demand. A test that is only suggestive is still useful if you write that it is only suggestive.

## Change one thing, safely

A safe treatment is small, reversible and visible:

1. Change one variable: one flag, one version, one pool size.
2. Apply it to a slice of traffic: one pod, a canary, a single tenant (see [canary and promote]({{ site.baseurl }}{% link _cicd/14-05-canary-and-promote.md %})).
3. Mark the time on the board. Grafana accepts annotations over its HTTP API:

```bash
curl -s -X POST "$GRAFANA_URL/api/annotations" \
  -H "Authorization: Bearer $GRAFANA_TOKEN" -H "Content-Type: application/json" \
  -d '{"dashboardUID": "checkout-red", "tags": ["checkout", "test"],
       "text": "H1 test: payments pool 20 to 50 on pod checkout-7f9c-x2"}'
```

4. Compare with the untouched pods:

```promql
sum by (pod) (rate(http_server_request_duration_seconds_count{job="checkout",http_response_status_code=~"5.."}[5m]))
/ sum by (pod) (rate(http_server_request_duration_seconds_count{job="checkout"}[5m]))
```

5. Keep it or revert it, and write which.

The notes are part of the test. Record the idea, the command, the time and the result, in the shared ticket. Without notes you will not know which of the changes in the last hour mattered, and the system is left in a state nobody can describe.

## Negative results are results

A test that fails to confirm a theory is not a waste. "The database is not the cause" is a fact that removes a branch of the search, and it keeps the next person from repeating the check.

| Write | Example |
|---|---|
| What you ruled out | DB spans stay under 20 ms in all failing traces |
| The evidence | the TraceQL query and the time range |
| The scope | for the 14:00 to 14:30 window, route `POST /pay` only |

Put them in the ticket as you go and into the [postmortem]({{ site.baseurl }}{% link _srs/18-07-postmortem.md %}) afterwards. The same applies to experiments outside incidents, such as a tuning that did nothing: publish the failure inside your team, with the setup, so it is not tried again.

## When it is the cause

Proof in production is often only probable. Systems have several factors, and you cannot always trigger the failure again. Treat a cause as confirmed when it predicts the symptom, the fix removes it, and a revert brings it back (if you can safely revert). Then fix the cause, add a test or an alert that would have caught it, and write down what happened.

> **Key idea:** test one cause at a time with a written prediction, prefer read-only checks, change one thing on a small slice of traffic, keep notes, and record negative results as carefully as positive ones.
