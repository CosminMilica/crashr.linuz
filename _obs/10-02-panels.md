---
title: "Panels"
order: 2
level: grafana
summary: "Choose the right visualization, then set unit, thresholds and mappings so that the panel reads without a legend hunt."
topics: ["panels", "thresholds", "units", "heatmap"]
takeaways:
  - "Pick the visualization from the question: time series for change, stat for now, table for worst, heatmap for latency mass."
  - "Use `$__rate_interval` as the `rate()` range and set the unit once on the panel; send seconds and let Grafana scale them."
  - "Instant queries feed stat, gauge and table; range queries feed graphs."
  - "Use the same numbers in thresholds as in the alert rule, so the dashboard shows what would page."
  - "Aggregate in the query (`sum by`, `topk`) rather than render hundreds of series."
---

A panel is a query plus a drawing. Pick the drawing from the question, not from what looks nice.

<figure class="flow" style="--w: 694px">
  <svg viewBox="-2 -2 694 46" role="img" aria-label="A panel is built in four steps: a query returns data, transformations reshape it, field options set unit, thresholds and overrides, and the visualization draws it.">
    <defs><marker id="o1002-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="73" height="40" rx="8" /><text x="37.5" y="21">Query</text></g>
    <g class="node node--proc"><rect x="146" y="1" width="109" height="40" rx="8" /><text x="200.5" y="21">Transform</text></g>
    <g class="node node--proc"><rect x="327" y="1" width="145" height="40" rx="8" /><text x="399.5" y="21">Field options</text></g>
    <g class="node node--ok"><rect x="544" y="1" width="145" height="40" rx="8" /><text x="616.5" y="21">Visualization</text></g>
    <path class="edge" d="M74 21H146" marker-end="url(#o1002-arrow)" />
    <text class="edge-label" x="110" y="13">frames</text>
    <path class="edge" d="M255 21H327" marker-end="url(#o1002-arrow)" />
    <text class="edge-label" x="291" y="13">frames</text>
    <path class="edge" d="M472 21H544" marker-end="url(#o1002-arrow)" />
    <text class="edge-label" x="508" y="13">styled</text>
  </svg>
  <figcaption>Every panel is the same four-step pipeline</figcaption>
</figure>

## Which visualization

| Question | Visualization | Notes |
|---|---|---|
| How does it change over time? | **Time series** | the default; lines, bars or points |
| What is it right now? | **Stat** | one big number, optional sparkline |
| How close to a limit? | **Gauge** or **Bar gauge** | needs a min and a max; the revamped gauge is GA in 13 |
| Which ones are worst? | **Table** | one row per series, sort by a column |
| Where does the latency mass sit? | **Heatmap** | histogram buckets over time |
| What state was it in? | **State timeline** | up/down, deploy phases |
| What did it log? | **Logs** | lines with level colours and labels |
| Where did the time go in one request? | **Traces** | waterfall of spans from Tempo |

Avoid pie charts and gauges for things without a natural 100%.

## Query options that matter

- Use `$__rate_interval` as the range of `rate()`: Grafana computes it from the step and the scrape interval, so it is always long enough.
- **Instant** queries feed stat, gauge and table; **Range** queries feed graphs.
- **Format** `Heatmap` converts classic `le` buckets for the heatmap panel. Native histograms work in Prometheus 3 when the data source supports them (see [native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %})).
- Turn on **Exemplars** on a latency panel to get dots that open the trace ([correlation]({{ site.baseurl }}{% link _obs/11-08-correlation.md %})).

```promql
histogram_quantile(0.99,
  sum by (le) (rate(http_server_request_duration_seconds_bucket{job="checkout"}[$__rate_interval])))
```

## Field options: unit, min, max, decimals

Set the **unit** once on the panel (`seconds (s)`, `percent (0.0-1.0)`, `requests/sec (reqps)`) and Grafana scales and labels it for you. Send seconds from the query and let the panel show ms or s. Without a unit a latency of `0.25` is a puzzle.

## Thresholds

Thresholds colour values by steps. They are absolute numbers or percentages of the min-max range.

| Step | Value | Colour |
|---|---|---|
| Base | none | green |
| | 0.01 | orange |
| | 0.05 | red |

On a time series you can draw them as lines or regions. Use the same numbers as the alert rule, so the dashboard shows what would page ([alerting]({{ site.baseurl }}{% link _obs/10-07-grafana-alerting.md %})).

## Value mappings and overrides

- **Value mappings** turn values into words and colours: `0` becomes "down" in red, `1` becomes "up" in green.
- **Overrides** change one field only: a right axis for one series, a unit for another, a hidden column in a table, a data link on one value.
- **Data links** turn a value into a URL with variables, for example a link from a table row to the dashboard of that service.

> **Note:** panels that draw hundreds of series are slow in the browser and unreadable. Aggregate in the query (`sum by`, `topk`), and use the legend limit option instead of letting 5000 entries render.

> **Key idea:** state the question first, pick the visualization that answers it, then fix unit, thresholds and mappings so that a tired person reads the panel in one second.
