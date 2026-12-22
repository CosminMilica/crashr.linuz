---
title: "Cheat sheet"
order: 9
level: disaster-planning
summary: "Section 16 on one page: what to prepare, which roles, scales and documents to have, and how to test and learn."
topics: ["cheat sheet"]
---

## Disaster planning on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-01-what-is-a-disaster.md %}">Disasters</a></h3>
    <dl>
      <dt>disaster = crisis</dt><dd>anything that may justify declaring an incident</dd>
      <dt>kinds</dt><dd>natural, infrastructure, outage, degradation, intrusion, data exposure, urgent vulnerability, bad vendor update</dd>
      <dt>small signals</dt><dd>disasters start as smoke: plan for the ambiguous</dd>
      <dt>four phases</dt><dd>immediate, short-term recovery, long-term recovery, resumption</dd>
      <dt>exit criteria</dt><dd>decide early what "done" means</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-02-risk-analysis.md %}">Risk analysis</a></h3>
    <dl>
      <dt>tiers</dt><dd>mission-essential, mission-important, nonessential, with their dependencies</dd>
      <dt>score</dt><dd>likelihood x impact on written scales</dd>
      <dt>outliers</dt><dd>review rare and critical events by hand</dd>
      <dt>RTO / RPO</dt><dd>how long down, how much data lost, per critical system</dd>
      <dt>cadence</dt><dd>review yearly and after big changes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-03-the-team.md %}">The team</a></h3>
    <dl>
      <dt>staffing</dt><dd>dedicated, part-time or outsourced, often a mix</dd>
      <dt>roles</dt><dd>commander, ops, security, comms, legal, privacy, forensics, support: hats, not people</dd>
      <dt>no single point</dt><dd>deputies in every role and every time zone, plus a champion</dd>
      <dt>charter</dt><dd>mission, scope, success, honest workload</dd>
      <dt>severity vs priority</dt><dd>impact stays, tempo moves</dd>
      <dt>operating parameters</dt><dd>time to respond and to triage per priority</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-04-plans-and-playbooks.md %}">Plans &amp; playbooks</a></h3>
    <dl>
      <dt>response plan</dt><dd>approach per incident class, who does what</dd>
      <dt>playbook</dt><dd>exact steps for one task, owned by one team</dd>
      <dt>reporting duties</dt><dd>keep an index of who must be told and by when (e.g. GDPR 72 h)</dd>
      <dt>backup channel</dt><dd>independent of the main identity system; assume the main one may be watched</dd>
      <dt>documents</dt><dd>reachable offline, reviewed on a schedule</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-05-prestaging.md %}">Prestaging</a></h3>
    <dl>
      <dt>systems</dt><dd>logs and retention, agents, restorable and immutable backups, out-of-band access</dd>
      <dt>people</dt><dd>train responders and helpers, time-box a first responder, agree hard choices ahead</dd>
      <dt>process</dt><dd>fast buying, signed retainers, evidence rules, delegated approval</dd>
      <dt>gap check</dt><dd>data, automation and human steps for detect, contain, recover</dd>
      <dt>notes</dt><dd>responders log every action they take</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-06-audits-and-tabletops.md %}">Audits &amp; tabletops</a></h3>
    <dl>
      <dt>audit</dt><dd>backups, logs, patching, alerts, comms tools, each with a pass or fail</dd>
      <dt>restore drill</dt><dd>restore, checksum, time it</dd>
      <dt>tabletop</dt><dd>branching scenario, 10 to 20 decisions per hour</dd>
      <dt>make it real</dt><dd>realistic, detailed, hands-on, mixed audience</dd>
      <dt>ending</dt><dd>action items with owners</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-07-testing-live.md %}">Testing live</a></h3>
    <dl>
      <dt>fault injection</dt><dd>delays and errors on one component, e.g. a proxy filter</dd>
      <dt>missing people</dt><dd>run the drill without the usual expert</dd>
      <dt>multi-failure</dt><dd>check that access rules and fail-closed hold in failover</dd>
      <dt>site failover</dt><dd>lose a zone or region on purpose, in working hours</dd>
      <dt>red / purple</dt><dd>unannounced attack, then shared replay: regression tests for detections</dd>
      <dt>safety</dt><dd>announce, limit blast radius, abort switch</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/16-08-learning-loop.md %}">Learning loop</a></h3>
    <dl>
      <dt>measure</dt><dd>time every stage</dd>
      <dt>blameless review</dt><dd>fix systems and process, not people</dd>
      <dt>owners</dt><dd>every action has a name and a date</dd>
      <dt>feed detection</dt><dd>turn test artefacts into rules</dd>
      <dt>retest</dt><dd>prove the fix with a repeatable check</dd>
      <dt>start small</dt><dd>one critical system, one tabletop, one restore drill</dd>
    </dl>
  </section>
</div>
