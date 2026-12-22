---
title: "Cheat sheet"
order: 7
level: troubleshooting
summary: "Section 13 on one page: the loop, triage levers, the alert-to-logs path and the queries to run."
topics: ["cheat sheet"]
---

## Troubleshooting on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/13-01-hypothesis-loop.md %}">Hypothesis loop</a></h3>
    <dl>
      <dt>loop</dt><dd>report, triage, examine, diagnose, test and treat, fix</dd>
      <dt>hypothesis</dt><dd>claim + prediction if true + prediction if false + test</dd>
      <dt>pitfall</dt><dd>misread signal, unsafe test, anchoring, coincidence</dd>
      <dt>rule</dt><dd>list two or more; test the simplest first</dd>
      <dt>notes</dt><dd>one ticket, a line per idea, command and result</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/13-02-triage.md %}">Triage</a></h3>
    <dl>
      <dt>report</dt><dd>expected, actual, how to reproduce</dd>
      <dt>size</dt><dd>how many, which, since when, getting worse?</dd>
      <dt>levers</dt><dd>rollback, flag off, shift traffic, shed load, pause rollout</dd>
      <dt>evidence</dt><dd>fixed-range dashboard link, trace ids, exact times</dd>
      <dt>alert</dt><dd><code>summary</code> with numbers + <code>dashboard</code> + <code>runbook</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/13-03-examine.md %}">Examine</a></h3>
    <dl>
      <dt>path</dt><dd>alert, RED board, exemplar, trace, logs</dd>
      <dt>where</dt><dd><code>sum by (http_route) (rate(...[5m]))</code></dd>
      <dt>exemplar</dt><dd><code>--enable-feature=exemplar-storage</code>, <code>exemplarTraceIdDestinations</code></dd>
      <dt>TraceQL</dt><dd><code>{ resource.service.name = "checkout" &amp;&amp; status = error }</code></dd>
      <dt>trace to logs</dt><dd><code>tracesToLogsV2</code> in the Tempo data source</dd>
      <dt>LogQL</dt><dd><code>{service_name="checkout"} &#124; trace_id="..."</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/13-04-diagnose.md %}">Diagnose</a></h3>
    <dl>
      <dt>reduce</dt><dd>a known request with a known answer</dd>
      <dt>bisect</dt><dd>per-hop client metrics by <code>server_address</code>, test the middle</dd>
      <dt>3 questions</dt><dd>what is it doing, where does time go, why</dd>
      <dt>last change</dt><dd><code>sum by (service_version) (...)</code>, deploy annotations</dd>
      <dt>gap</dt><dd>caller sees 5 s, callee 200 ms: look between them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/13-05-test-and-treat.md %}">Test and treat</a></h3>
    <dl>
      <dt>order</dt><dd>read-only first, cheapest and likeliest first</dd>
      <dt>treat</dt><dd>one change, one slice of traffic, easy to revert</dd>
      <dt>annotate</dt><dd><code>POST /api/annotations</code> with <code>text</code> and <code>tags</code></dd>
      <dt>compare</dt><dd>changed pod against untouched pods</dd>
      <dt>negative</dt><dd>write what was ruled out, with the evidence</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/13-06-easier-troubleshooting.md %}">Easier troubleshooting</a></h3>
    <dl>
      <dt>ids</dt><dd><code>trace_id</code> in every log, request id in the response</dd>
      <dt>names</dt><dd><code>service.name</code>, <code>service.version</code>, <code>deployment.environment.name</code></dd>
      <dt>boards</dt><dd>same first row for each service, deploys as annotations</dd>
      <dt>runbook</dt><dd>first three checks and safe mitigations, linked from the alert</dd>
      <dt>on demand</dt><dd>runtime log level, tail sampling, profiles, probes</dd>
    </dl>
  </section>
</div>
