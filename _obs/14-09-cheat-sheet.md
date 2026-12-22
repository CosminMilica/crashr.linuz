---
title: "Cheat sheet"
order: 9
level: incidents
summary: "Section 14 on one page: emergency patterns, roles, declaring, severity, updates, postmortems, blameless debriefs and incident metrics."
topics: ["cheat sheet"]
---

## Incidents and postmortems on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-01-emergency-patterns.md %}">Emergency patterns</a></h3>
    <dl>
      <dt>test-induced</dt><dd>a test or script touches real state</dd>
      <dt>change-induced</dt><dd>release or config behaves differently at scale</dd>
      <dt>process-induced</dt><dd>automation hits too many targets</dd>
      <dt>guard: slice</dt><dd>canary 5%, compare <code>by (version)</code>, then promote or roll back</dd>
      <dt>guard: limits</dt><dd>dry run, empty filter means nothing, rate limit, capacity floor, kill switch</dd>
      <dt>first question</dt><dd>"what changed?" so draw deploys as annotations</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-02-unmanaged-incident.md %}">Unmanaged incidents</a></h3>
    <dl>
      <dt>tunnel vision</dt><dd>everyone on the bug, nobody on the process</dd>
      <dt>freelancing</dt><dd>unannounced changes; nobody knows what helped</dd>
      <dt>silence</dt><dd>stakeholders ping responders</dd>
      <dt>four sentences</dt><dd>declare; "I am IC"; one channel, announce changes; next update at HH:MM</dd>
      <dt>annotate</dt><dd><code>POST /api/annotations</code> for every change</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-03-incident-roles.md %}">Incident roles</a></h3>
    <dl>
      <dt>IC</dt><dd>decides and delegates; does not type commands</dd>
      <dt>ops lead</dt><dd>the only one who changes the system</dd>
      <dt>comms lead</dt><dd>status page and stakeholder updates</dd>
      <dt>planning / scribe</dt><dd>timeline in UTC, open actions</dd>
      <dt>split</dt><dd>new lead reports to the same parent; keep reports to about five</dd>
      <dt>handoff</dt><dd>one minute of state, then "I am the IC now", announced</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-04-declaring-incidents.md %}">Declaring</a></h3>
    <dl>
      <dt>declare when</dt><dd>users hurt, budget burning, 2+ people needed, 30 min lost, or unsure</dd>
      <dt>alert carries</dt><dd>urgency (<code>page</code> or <code>ticket</code>), runbook, dashboard, declare link</dd>
      <dt>route test</dt><dd><code>amtool config routes test --config.file=am.yml severity=page</code></dd>
      <dt>severity</dt><dd>written as numbers: error ratio, regions, data loss</dd>
      <dt>unsure</dt><dd>take the higher level, review later</dd>
      <dt>change level</dt><dd>say it in the channel when it moves</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-05-incident-communication.md %}">Communication</a></h3>
    <dl>
      <dt>stages</dt><dd>investigating, identified, monitoring, resolved</dd>
      <dt>template</dt><dd>impact, action, workaround, next update time</dd>
      <dt>quantify</dt><dd><code>1 / checkout:<wbr>sli_error:<wbr>ratio_rate5m</code> gives "1 in N"</dd>
      <dt>never</dt><dd>guess a cause or promise an ETA; promise the next update</dd>
      <dt>cadence</dt><dd>SEV-1 about 30 min, SEV-2 about 60 min; "no change" counts</dd>
      <dt>host</dt><dd>status page outside your own infrastructure</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-06-postmortems.md %}">Postmortems</a></h3>
    <dl>
      <dt>triggers</dt><dd>top severities, data loss, manual intervention, found by customer, budget spent</dd>
      <dt>sections</dt><dd>summary, impact, timeline, detection, trigger and factors, response, actions</dd>
      <dt>impact</dt><dd>budget spent = bad requests / (total 28d requests * (1 - SLO)), with <code>@ timestamp</code></dd>
      <dt>save</dt><dd>PNG or snapshot of graphs; metrics expire</dd>
      <dt>actions</dt><dd>typed detect / mitigate / prevent, one owner, ticket, date</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-07-blameless-culture.md %}">Blameless culture</a></h3>
    <dl>
      <dt>rewrite</dt><dd>"who did it" becomes "which guard was missing"</dd>
      <dt>ask</dt><dd>"how did it make sense", not "why did you"</dd>
      <dt>replay</dt><dd>dashboards with the time range ending at the decision</dd>
      <dt>agenda</dt><dd>mindset, timeline, decisions, well / badly / lucky, then actions</dd>
      <dt>culture</dt><dd>leaders attend; reward closed actions; reading clubs; replay old incidents</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/14-08-tracking-outages.md %}">Tracking outages</a></h3>
    <dl>
      <dt>record</dt><dd>started, detected, declared, mitigated, resolved (UTC); source; tags; impact</dd>
      <dt>bad minutes</dt><dd><code>sum_over_time(<wbr>checkout:bad_minute:<wbr>bool[28d])</code></dd>
      <dt>noisy alerts</dt><dd><code>topk(10, alerts:<wbr>firing_minutes:<wbr>count7d)</code></dd>
      <dt>avoid</dt><dd>MTTR targets: skewed durations, few incidents, four meanings</dd>
      <dt>use</dt><dd>budget spent, time to detect, detection source, repeat rate, action closure</dd>
      <dt>always</dt><dd>show single incidents next to any average</dd>
    </dl>
  </section>
</div>
