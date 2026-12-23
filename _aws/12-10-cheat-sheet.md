---
title: "Cheat sheet"
order: 10
level: serverless
summary: "Section 12 on one page: functions, the execution environment, invocation types, event sources, concurrency, releases, EventBridge, Scheduler and API Gateway."
topics: ["cheat sheet"]
---

## Lambda & events on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-01-functions.md %}">Functions</a></h3>
    <dl>
      <dt>handler</dt><dd>receives <code>event</code> and <code>context</code>; returns the result</dd>
      <dt>two roles</dt><dd>execution role (what code may call) and resource policy (who may invoke)</dd>
      <dt>limits</dt><dd>128 to 10,240 MB memory; timeout 3 s by default, 1,800 s at most</dd>
      <dt>wait</dt><dd><code>aws lambda wait function-active-v2</code> after create</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-02-environment.md %}">Environment</a></h3>
    <dl>
      <dt>phases</dt><dd>Init (billed, up to 10 s), Invoke, freeze, shutdown</dd>
      <dt>cold start</dt><dd>new environment; fewer packages, init outside the handler, SnapStart</dd>
      <dt>state</dt><dd>globals and <code>/tmp</code> survive warm calls only; never rely on them</dd>
      <dt>logs</dt><dd><code>aws logs tail --follow</code>; set retention, it is forever by default</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-03-invocation.md %}">Invocation</a></h3>
    <dl>
      <dt>sync</dt><dd>caller waits and sees errors; no automatic retry</dd>
      <dt>async</dt><dd>queued; 2 retries by default; 1 MB payload</dd>
      <dt>failure</dt><dd>destination (SQS, SNS, Lambda, EventBridge) or DLQ</dd>
      <dt>idempotent</dt><dd>any retry means a repeat; design for duplicates</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-04-event-sources.md %}">Event sources</a></h3>
    <dl>
      <dt>mapping</dt><dd>Lambda polls SQS or a stream and calls the function with a batch</dd>
      <dt>visibility</dt><dd>queue visibility timeout at least 6 times the function timeout</dd>
      <dt>partial batch</dt><dd><code>ReportBatchItemFailures</code> returns only the failed IDs</dd>
      <dt>streams</dt><dd>a failing record blocks its shard; use bisect and a failure destination</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-05-concurrency.md %}">Concurrency</a></h3>
    <dl>
      <dt>formula</dt><dd>requests per second times average duration in seconds</dd>
      <dt>reserved</dt><dd>guarantee and cap; 0 turns the function off</dd>
      <dt>provisioned</dt><dd>warm environments on a version or alias</dd>
      <dt>watch</dt><dd><code>Throttles</code>, <code>ConcurrentExecutions</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-06-releases.md %}">Releases</a></h3>
    <dl>
      <dt>version</dt><dd>immutable snapshot of code and settings</dd>
      <dt>alias</dt><dd>movable pointer; roll back by pointing it back</dd>
      <dt>weighted alias</dt><dd>send a small share to the new version first</dd>
      <dt>layers, images</dt><dd>layers mount under <code>/opt</code>; images up to 10 GB, you rebuild them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-07-eventbridge.md %}">EventBridge</a></h3>
    <dl>
      <dt>bus</dt><dd>default (AWS events) or custom (yours)</dd>
      <dt>rule</dt><dd>pattern on the event; up to 5 targets</dd>
      <dt>delivery</dt><dd>retries for 24 hours; add an SQS DLQ per target</dd>
      <dt>test</dt><dd><code>aws events test-event-pattern</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-08-scheduler.md %}">Scheduler</a></h3>
    <dl>
      <dt>expressions</dt><dd><code>rate()</code>, six-field <code>cron()</code>, <code>at()</code></dd>
      <dt>zone</dt><dd>UTC unless you set an IANA zone</dd>
      <dt>role</dt><dd>trusts the Scheduler service; allows the target call</dd>
      <dt>failures</dt><dd>schedule DLQ for delivery, function destination for code errors</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/12-09-api-gateway.md %}">API Gateway</a></h3>
    <dl>
      <dt>HTTP API</dt><dd>cheap and simple; JWT authorizers, CORS, auto-deploy</dd>
      <dt>REST API</dt><dd>keys, usage plans, validation, WAF, caching</dd>
      <dt>proxy</dt><dd>return <code>statusCode</code>, <code>headers</code>, string <code>body</code></dd>
      <dt>timeout</dt><dd>29 s (REST) and 30 s (HTTP) at most</dd>
      <dt>function URL</dt><dd>one endpoint, IAM or no auth, no gateway features</dd>
    </dl>
  </section>
</div>
