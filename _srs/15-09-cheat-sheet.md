---
title: "Cheat sheet"
order: 9
level: investigating
summary: "Section 15 on one page: debugging method, getting unstuck, bug versus breach, logs, privacy, retention and debug access."
topics: ["cheat sheet"]
---

## Investigating systems on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-01-debug-method.md %}">Debug method</a></h3>
    <dl>
      <dt>loop</dt><dd>observe, expect, hypothesise, test on data</dd>
      <dt>notes</dt><dd>write down sightings, expectations, every theory</dd>
      <dt>baseline</dt><dd>know what normal looks like before the problem</dd>
      <dt>reproduce</dt><dd>outside production, then isolate to one component</dd>
      <dt>horses, zebras</dt><dd>new code: common bugs; old, large systems: rare ones</dd>
      <dt>correlation</dt><dd>a clue to chase, not a proof</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-02-when-stuck.md %}">When stuck</a></h3>
    <dl>
      <dt>cannot see</dt><dd>add logs, traces (OpenTelemetry), profiles</dd>
      <dt>cannot reason</dt><dd>clean up, warnings, sanitizers, tests</dd>
      <dt>legacy mystery</dt><dd>delete it</dd>
      <dt>far-off effects</dt><dd>fail closed on mismatches</dd>
      <dt>many writers</dt><dd>fewer roles, justify access</dd>
      <dt>team</dt><dd>driver plus note taker, group decides</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-03-bug-or-breach.md %}">Bug or breach</a></h3>
    <dl>
      <dt>bug question</dt><dd>why did the code do that?</dd>
      <dt>breach question</dt><dd>who did it, are they still here?</dd>
      <dt>red flags</dt><dd>missing logs, odd files, account-centred theory, unexplained shells</dd>
      <dt>do</dt><dd>read, copy, keep your own action log</dd>
      <dt>do not</dt><dd>delete files, reboot, tip off the attacker</dd>
      <dt>escalate</dt><dd>when oddities add up, before proof</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-04-useful-logs.md %}">Useful logs</a></h3>
    <dl>
      <dt>five answers</dt><dd>when, who, what, from where, outcome</dd>
      <dt>structure</dt><dd>JSON, shared field names, trace ID</dd>
      <dt>sources</dt><dd>OS, EDR, apps, cloud audit, network and DNS</dd>
      <dt>never log</dt><dd>passwords, tokens, keys, card numbers</dd>
      <dt>inject</dt><dd>escape newlines; patch the logging library</dd>
      <dt>blind spots</dt><dd>keep an asset inventory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-05-tamper-proof.md %}">Tamper-proof logs</a></h3>
    <dl>
      <dt>ship at once</dt><dd>off the host, over TLS</dd>
      <dt>separate domain</dt><dd>another account and admins</dd>
      <dt>write-only</dt><dd>append credentials, WORM storage</dd>
      <dt>detect edits</dt><dd>hash chains, signed digests</dd>
      <dt>silence</dt><dd>heartbeats and volume alarms</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %}">Privacy in logs</a></h3>
    <dl>
      <dt>minimise</dt><dd>do not log what you do not need</dd>
      <dt>redact</dt><dd>scrub secrets in the pipeline</dd>
      <dt>pseudonymise</dt><dd>keyed hash, key kept apart</dd>
      <dt>encrypt</dt><dd>short-lived keys; destroy key to erase</dd>
      <dt>access</dt><dd>log reads of the logs too</dd>
      <dt>metadata</dt><dd>sensitive as well</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-07-retention-and-budget.md %}">Retention &amp; budget</a></h3>
    <dl>
      <dt>by value</dt><dd>identity and audit long, packets short</dd>
      <dt>tiers</dt><dd>hot, warm, cold</dd>
      <dt>summaries</dt><dd>write at collection, keep after raw is gone</dd>
      <dt>filter</dt><dd>drop noise, sample, compress</dd>
      <dt>degrade</dt><dd>lose detail, never all new records</dd>
      <dt>budget</dt><dd>cost of ingest, index, store, query</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/15-08-debug-access.md %}">Debug access</a></h3>
    <dl>
      <dt>least data</dt><dd>metrics and metadata first</dd>
      <dt>raw data</dt><dd>justified, approved, time-boxed, recorded</dd>
      <dt>special tools</dt><dd>impersonation and consoles: log and alert</dd>
      <dt>ephemeral</dt><dd>short-lived debug sessions</dd>
      <dt>logging fails</dt><dd>choose open or closed per event</dd>
      <dt>lockout</dt><dd>offline emergency credentials, loud alarm</dd>
    </dl>
  </section>
</div>
