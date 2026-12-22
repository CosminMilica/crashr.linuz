---
title: "Testing alerts"
order: 8
level: alerting
summary: "Check and unit-test alert rules with promtool, check Alertmanager config and routes with amtool, and run all of it in CI."
topics: ["promtool", "unit tests", "amtool", "CI"]
takeaways:
  - "Check in order: `promtool check config`, `check rules`, `test rules`, then `amtool check-config` and `amtool config routes test`."
  - "`promtool test rules` feeds fake series like `0+90x20` and asserts which alerts fire at which `eval_time`."
  - "Always test the negative case with `exp_alerts: []` and the moment just before `for` is satisfied."
  - "`routes test` with `--verify.receivers` exits 1 on a mismatch; it does not cover inhibition or silences."
  - "Pin tool image versions to production, change rules by pull request, and ship each new alert with a test."
---

An alert you never tested is a guess. Most alert failures are silent: a typo in a label makes a rule never match, a route sends pages to the wrong team, a template error eats the message. You find out during the incident. All of it can be checked offline, in seconds, with the tools that ship with Prometheus and Alertmanager.

## The checks, in order

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 64" role="img" aria-label="Six steps in order: edit the YAML in Git, promtool check rules, promtool test rules, amtool check-config and routes test, review in a pull request, reload and watch.">
    <defs><marker id="o0908-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="96" height="60" rx="8" /><text x="49" y="23">edit</text><text x="49" y="45">in Git</text></g>
    <g class="node node--proc"><rect x="117" y="1" width="118" height="60" rx="8" /><text x="176" y="23">promtool</text><text x="176" y="45">check rules</text></g>
    <g class="node node--proc"><rect x="255" y="1" width="118" height="60" rx="8" /><text x="314" y="23">promtool</text><text x="314" y="45">test rules</text></g>
    <g class="node node--proc"><rect x="393" y="1" width="128" height="60" rx="8" /><text x="457" y="23">amtool</text><text x="457" y="45">check-config</text></g>
    <g class="node node--call"><rect x="541" y="1" width="96" height="60" rx="8" /><text x="589" y="23">review</text><text x="589" y="45">in a PR</text></g>
    <g class="node node--ok"><rect x="657" y="1" width="104" height="60" rx="8" /><text x="709" y="23">reload</text><text x="709" y="45">and watch</text></g>
    <path class="edge" d="M97 31H117" marker-end="url(#o0908-arrow)" />
    <path class="edge" d="M235 31H255" marker-end="url(#o0908-arrow)" />
    <path class="edge" d="M373 31H393" marker-end="url(#o0908-arrow)" />
    <path class="edge" d="M521 31H541" marker-end="url(#o0908-arrow)" />
    <path class="edge" d="M637 31H657" marker-end="url(#o0908-arrow)" />
  </svg>
  <figcaption>Each step is a command that exits non-zero on failure, so CI can run them all</figcaption>
</figure>

| Command | Catches |
|---|---|
| `promtool check config prometheus.yml` | bad YAML, missing rule files, wrong `alerting:` block |
| `promtool check rules rules/*.yml` | PromQL syntax errors, template syntax errors, duplicate rules |
| `promtool test rules tests/*.yml` | logic errors: wrong threshold, wrong `for`, wrong labels or text |
| `amtool check-config alertmanager.yml` | invalid config, unknown fields, unreadable templates |
| `amtool config routes test ...` | alerts reaching the wrong receiver |
| `amtool template render ...` | missing template definitions ([notification text]({{ site.baseurl }}{% link _obs/09-05-notification-templates.md %})) |

Example output of a broken rule (a missing parenthesis, and a template that is not closed):

```text
$ promtool check rules rules.yml
rules.yml: 5:15: group "bad", rule 1, "Broken": could not parse expression: 1:40: parse error: unclosed left parenthesis
rules.yml: group "bad", rule 1, "BrokenTpl": annotation "summary": template: __alert_BrokenTpl:1: unclosed action
```

`check rules` also lints for duplicate rules by default (`--lint=none` turns it off).

## Unit tests for rules

A test file lists rule files, **fake input series**, and what alerts must exist at given times. No server runs; `promtool` evaluates the rules over your series.

{% raw %}
```yaml
rule_files:
  - rules.yml
evaluation_interval: 1m
tests:
  - name: checkout errors
    interval: 1m
    input_series:
      - series: 'http_requests_total{job="checkout", code="200"}'
        values: '0+90x20'
      - series: 'http_requests_total{job="checkout", code="500"}'
        values: '0+10x20'
    alert_rule_test:
      - eval_time: 4m
        alertname: CheckoutErrorRatioHigh
        exp_alerts: []
      - eval_time: 10m
        alertname: CheckoutErrorRatioHigh
        exp_alerts:
          - exp_labels:
              severity: page
              team: payments
              job: checkout
            exp_annotations:
              summary: "Checkout: 10% of requests fail"
              description: "Job checkout has had an error ratio above 2% for 5 minutes."
              runbook_url: "https://runbooks.example.com/checkout/errors"
```
{% endraw %}

This runs against the rule from [alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}). Read it as: at minute 4 the alert is *not* firing (still pending), at minute 10 it is, with exactly these labels and rendered text.

The series notation:

| Written | Means |
|---|---|
| `0+90x20` | start at 0, add 90 per step, 20 more samples (a counter) |
| `5x10` | the value 5, 11 samples in total |
| `1 1 0 0` | plain list of samples |
| `_` and `stale` | a missing sample, and a staleness marker (a vanished target) |

Notes that save time:

- `eval_time` counts from the start of the series. `exp_alerts: []` is how you assert "not firing"; always test the negative case and the boundary just before `for` is satisfied.
- Expected labels include the labels of the series that fired plus the rule's and group's labels, but not `alertname`.
- List **all** expected alerts of one `alertname` in the same `alert_rule_test` entry, even if they come from different rules.
- Annotations are compared after templating, so a changed wording fails the test; that is a feature for runbook links, and a nuisance for long text. Test the important annotation fields.
- `promql_expr_test` checks a plain expression, handy for recording rules (`expr`, `eval_time`, `exp_samples`).
- Use `start_timestamp` when the rule uses `time()` or `day_of_week()`, and `--run <regex>` to run one test group. `--junit file.xml` produces a CI report.
- Long windows cost nothing: the [burn-rate tests]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}) feed 3 days of samples and run in seconds.

A failing test prints the expected and the actual alerts side by side, so you can see which label or number differs.

## Testing Alertmanager

`amtool` works offline against the config file:

```bash
amtool check-config alertmanager.yml
amtool config routes show --config.file=alertmanager.yml
amtool config routes test --config.file=alertmanager.yml \
  --verify.receivers=payments-pager,payments-chat team=payments severity=page
```

`routes test` takes the labels of an alert and prints the receivers it reaches; `--verify.receivers` turns a mismatch into exit code 1. Test the cases that matter: every severity of every team, the Watchdog, the catch-all, and an alert with a label you did *not* expect. Inhibition and silences are not covered by it; try those on a throwaway Alertmanager by posting alerts to `/api/v2/alerts` or with `amtool alert add` ([inhibit and silence]({{ site.baseurl }}{% link _obs/09-04-inhibit-and-silence.md %})).

## Run it in CI

Keep rules, tests, and Alertmanager config in one repository, and one script that CI and developers share:

```bash
#!/bin/sh
set -eu
PROM=prom/prometheus:v3.17.0
AM=prom/alertmanager:v0.35.1
promtool() { docker run --rm --entrypoint promtool -v "$PWD:/w:ro" -w /w "$PROM" "$@"; }
amtool()   { docker run --rm --entrypoint amtool   -v "$PWD:/w:ro" -w /w "$AM" "$@"; }

promtool check config prometheus/prometheus.yml
promtool check rules prometheus/rules/*.yml
promtool test rules prometheus/tests/*.yml

amtool check-config alertmanager/alertmanager.yml
amtool config routes test --config.file=alertmanager/alertmanager.yml \
  --verify.receivers=payments-pager,payments-chat team=payments severity=page
```

Layout: `prometheus/rules/`, `prometheus/tests/`, `alertmanager/templates/`. Pin the image versions to the ones you run in production, so a check cannot pass on a version the server does not have. Prefer the binaries or images that match your servers.

## Maintain it like code

The 2016 book described this discipline for Google's internal tool: rules kept apart from the list of targets, reusable rule libraries, unit tests on synthesized time series, and a CI service that validates before shipping. You cannot use that tool, but Prometheus has the same pieces, and you build the pipeline yourself:

- **One owner per rule**, a `runbook_url` on every page, and the same naming (`team`, `severity`, `service`) everywhere, so routes stay short.
- **Change by pull request**, with the test output as the evidence. A new alert comes with a test that fires it and a test that does not.
- **Reload safely**: Prometheus reloads on `SIGHUP`, on `POST /-/reload` (with `--web.enable-lifecycle`), or by itself with `--config.auto-reload`. Alertmanager reloads on `SIGHUP` or `POST /-/reload`. After a reload check `alertmanager_config_last_reload_successful` and `prometheus_config_last_reload_successful`.
- **Review the pages**: count how often each alert fired (`ALERTS`) and delete the ones nobody acts on ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})).
- **Practise**: send a test alert with `amtool alert add` once in a while, and check that it arrives and then resolves.

> **Key idea:** Treat alert rules and routes as code: validate them, unit-test them with fake data (including the case where they must stay silent), and run those checks on every change.
