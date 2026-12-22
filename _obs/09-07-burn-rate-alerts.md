---
title: "Burn-rate alerts"
order: 7
level: alerting
summary: "Page on how fast the error budget is being spent, using a long and a short window together, and open tickets for slower leaks."
topics: ["burn rate", "multiwindow", "SLO alerts", "error budget"]
takeaways:
  - "Burn rate is observed error ratio divided by the allowed one (`1 - SLO`); a burn rate of 1 spends the whole budget in the window."
  - "The long window shows the loss matters, the short one (about a twelfth) shows it is still going; require both."
  - "Starter rows: page at 14.4 (1h and 5m), page at 6 (6h and 30m), ticket at 1 (3d and 6h)."
  - "No `for:` is needed because the two windows already ignore blips."
  - "At low traffic one failure is a huge ratio, so add synthetic probes or merge small services; test the rules with `promtool`."
---

You have an SLO and an error budget ([control loop]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %})). The question now is the alert: *when* should the budget loss wake a person? This module follows the SRE Workbook chapter "Alerting on SLOs", the current reference, and turns it into Prometheus rules you can test.

## Why a plain threshold fails

Four properties judge an SLO alert: **precision** (is every alert a real threat?), **recall** (does every real threat alert?), **detection time** and **reset time** (how long it keeps firing after the fix).

| Attempt | What goes wrong |
|---|---|
| error ratio over 10 minutes above the SLO's error rate | fires on blips that cost almost nothing: great recall, poor precision, and many pages a day |
| the same over a very long window | precise, but after a real outage it keeps firing for hours: reset time is bad |
| short window plus a long `for:` | a total outage waits as long as a small leak, and one good minute resets the timer |
| one burn rate, one window | misses a leak that is slow but will still eat the whole budget |

The fix has two ideas: look at **how fast** the budget is spent, and require **two windows** to agree.

## Burn rate

**Burn rate** = observed error ratio divided by the allowed error ratio (`1 - SLO`). Burn rate 1 spends exactly the whole budget by the end of the window. For a 99.9% SLO over 30 days:

| Burn rate | Error ratio | Budget gone in |
|---|---|---|
| 1 | 0.1% | 30 days |
| 6 | 0.6% | 5 days |
| 14.4 | 1.44% | about 2 days |
| 100 | 10% | 7.2 hours |

A total outage is a burn rate of 1000 (43 minutes to empty). Budget spent when an alert fires = burn rate × alert window ÷ SLO window. Pick the *share of the budget* you care about, and the burn rate follows: 2% in 1 hour means 0.02 × 720 h ÷ 1 h = 14.4.

## Two windows

A long window shows the loss is **significant**. A short window, about a twelfth of the long one, shows it is **still happening**. The alert needs both:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 196" role="img" aria-label="Three rows. Page: the 1 hour error ratio above 14.4 times the budget rate and the 5 minute ratio above it too means page, 2 percent of budget. Page: 6 hour and 30 minute ratios above 6 times means page, 5 percent. Ticket: 3 day and 6 hour ratios above 1 times means ticket, 10 percent.">
    <defs><marker id="o0907-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="250" height="50" rx="8" /><text x="126" y="31">1h ratio &gt; 14.4 x 0.1%</text></g>
    <g class="node node--proc"><rect x="311" y="1" width="250" height="50" rx="8" /><text x="436" y="31">5m ratio &gt; 14.4 x 0.1%</text></g>
    <g class="node node--call"><rect x="601" y="1" width="160" height="50" rx="8" /><text x="681" y="20">page</text><text x="681" y="40">2% of budget</text></g>
    <g class="node node--proc"><rect x="1" y="71" width="250" height="50" rx="8" /><text x="126" y="101">6h ratio &gt; 6 x 0.1%</text></g>
    <g class="node node--proc"><rect x="311" y="71" width="250" height="50" rx="8" /><text x="436" y="101">30m ratio &gt; 6 x 0.1%</text></g>
    <g class="node node--call"><rect x="601" y="71" width="160" height="50" rx="8" /><text x="681" y="90">page</text><text x="681" y="110">5% of budget</text></g>
    <g class="node node--proc"><rect x="1" y="141" width="250" height="50" rx="8" /><text x="126" y="171">3d ratio &gt; 1 x 0.1%</text></g>
    <g class="node node--proc"><rect x="311" y="141" width="250" height="50" rx="8" /><text x="436" y="171">6h ratio &gt; 1 x 0.1%</text></g>
    <g class="node node--muted"><rect x="601" y="141" width="160" height="50" rx="8" /><text x="681" y="160">ticket</text><text x="681" y="180">10% of budget</text></g>
    <path class="edge" d="M251 26H311" marker-end="url(#o0907-arrow)" />
    <text class="edge-label" x="281" y="18">and</text>
    <path class="edge" d="M561 26H601" marker-end="url(#o0907-arrow)" />
    <path class="edge" d="M251 96H311" marker-end="url(#o0907-arrow)" />
    <text class="edge-label" x="281" y="88">and</text>
    <path class="edge" d="M561 96H601" marker-end="url(#o0907-arrow)" />
    <path class="edge" d="M251 166H311" marker-end="url(#o0907-arrow)" />
    <text class="edge-label" x="281" y="158">and</text>
    <path class="edge" d="M561 166H601" marker-end="url(#o0907-arrow)" />
  </svg>
  <figcaption>Starting values for a 99.9% SLO over 30 days; 0.1% is the allowed error ratio</figcaption>
</figure>

| Severity | Long window | Short window | Burn rate | Budget spent | Error ratio (99.9%) |
|---|---|---|---|---|---|
| page | 1h | 5m | 14.4 | 2% | 1.44% |
| page | 6h | 30m | 6 | 5% | 0.6% |
| ticket | 3d | 6h | 1 | 10% | 0.1% |

Fast and total outages are caught within minutes by the first row; a 2% leak that would take days to hurt is a ticket for tomorrow morning. The short window gives a quick **reset**: the page stops about 5 minutes after the errors stop, not an hour later. The numbers are a starting point: busy services may want a ticket on the 6h row, and you tune them from real pages.

## The rules

Record each ratio once, then compare. The recording rules are the same shape as in the [control loop]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %}) module:

```yaml
groups:
  - name: checkout-slo-ratios
    rules:
      - record: checkout:sli_error:ratio_rate5m
        expr: |
          sum(rate(http_requests_total{job="checkout", code=~"5.."}[5m]))
          /
          sum(rate(http_requests_total{job="checkout"}[5m]))
      # the same rule for 30m, 1h, 6h and 3d: only the range changes

  - name: checkout-slo-alerts
    rules:
      - alert: CheckoutErrorBudgetBurn
        expr: |
          checkout:sli_error:ratio_rate1h > (14.4 * (1 - 0.999))
          and
          checkout:sli_error:ratio_rate5m > (14.4 * (1 - 0.999))
        labels:
          severity: page
          service: checkout
          long_window: 1h
        annotations:
          summary: "Checkout spends its 99.9% error budget 14.4 times too fast"
          runbook_url: "https://runbooks.example.com/checkout/error-budget"
      - alert: CheckoutErrorBudgetBurn
        expr: |
          checkout:sli_error:ratio_rate6h > (6 * (1 - 0.999))
          and
          checkout:sli_error:ratio_rate30m > (6 * (1 - 0.999))
        labels: { severity: page, service: checkout, long_window: 6h }
      - alert: CheckoutErrorBudgetBurn
        expr: |
          checkout:sli_error:ratio_rate3d > (1 * (1 - 0.999))
          and
          checkout:sli_error:ratio_rate6h > (1 * (1 - 0.999))
        labels: { severity: ticket, service: checkout, long_window: 3d }
```

All three have the same `alertname` and differ in labels, so one inhibit rule ([inhibit and silence]({{ site.baseurl }}{% link _obs/09-04-inhibit-and-silence.md %})) can let the page mute the ticket for the same service. There is no `for:` on purpose: the windows already do the job of ignoring blips. (The Workbook shows the same logic as one expression with `or`; separate alerts are easier to test and to route.) If the SLI series disappears (the service is gone), the ratios are empty and nothing fires, so keep a probe or an `absent()` rule for that case.

The expression compares *ratios*, so it works at any traffic level. At low traffic it is too jumpy: one failed request in a quiet hour is a huge ratio. See below.

## Test them

A unit test builds the counters for you. This one hands the fast rule a 3-minute total outage after three days of health, and checks 12 minutes later that only the 6-hour page is left ([testing alerts]({{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %})):

```yaml
rule_files:
  - slo-rules.yml
evaluation_interval: 1m
tests:
  - name: three minute outage
    interval: 1m
    input_series:
      - series: 'http_requests_total{job="checkout", code="200"}'
        values: '0+600x4440 2664000x2 2664600+600x200'
      - series: 'http_requests_total{job="checkout", code="500"}'
        values: '0x4440 600+600x2 1800x200'
    alert_rule_test:
      - eval_time: 4455m
        alertname: CheckoutErrorBudgetBurn
        exp_alerts:
          - exp_labels: {severity: page, service: checkout, long_window: 6h}
            exp_annotations:
              summary: "Checkout spends its 99.9% error budget 6 times too fast"
              runbook_url: "https://runbooks.example.com/checkout/error-budget"
```

The same file (checked with `promtool test rules`) also holds a healthy service that stays quiet, a sustained 10% error rate that fires all three, and a 0.5% leak that raises only the ticket. These tests are what stop a typo in a threshold from silently disabling your pager.

## Where it gets harder

- **Low traffic**: with 10 requests an hour, one failure is a 10% error ratio. Options, best first: send synthetic traffic with a probe ([black-box and white-box]({{ site.baseurl }}{% link _obs/03-04-black-and-white-box.md %})), merge related small services into one SLI, make clients retry so one failure matters less, or loosen the SLO.
- **Very high or very low targets**: at 99.999% a total outage eats the month in seconds, so alerting cannot save the budget; design the rollout so a bad change reaches 1% of users first ([canary and promote]({{ site.baseurl }}{% link _cicd/14-05-canary-and-promote.md %})). At 90% the highest possible burn rate is 10, so the 14.4 row can never fire; rescale the windows.
- **Many services**: use one set of windows and burn rates for all of them, and group request types into a few classes (critical, normal, low). Do not tune each service by hand.
- **Generate, do not hand-write**: Sloth, Pyrra and OpenSLO tooling emit rules of this shape from a short SLO file ([SLOs as code]({{ site.baseurl }}{% link _obs/02-09-slos-as-code.md %})). Read what they generate once; it is the table above.
- **Latency SLOs** work the same: the SLI is the share of requests slower than the target, taken from a histogram bucket ([native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %})).

> **Key idea:** Alert on burn rate, not on the raw error ratio: a long window proves the loss matters, a short window proves it is still going on, and the severity follows from how fast the budget is going.
