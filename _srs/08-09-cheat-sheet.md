---
title: "Cheat sheet"
order: 9
level: resilience
summary: "Resilience on one page: layers, degradation, shedding, compartments, place and time, failure domains, backups and validation."
topics: ["cheat sheet"]
---

## Resilience on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-01-layers.md %}">Layers</a></h3>
    <dl>
      <dt>four stages</dt><dd>recon, delivery, execution, compromise: a defense for each</dd>
      <dt>independent layers</dt><dd>same vendor or same feed counts as one layer</dd>
      <dt>assume the last failed</dt><dd>each layer sits where the previous one leaks</dd>
      <dt>inner alert</dt><dd>a hit on an inner layer is a strong signal</dd>
      <dt>sandbox today</dt><dd>seccomp, gVisor, microVMs, WebAssembly</dd>
      <dt>outside eyes</dt><dd>keep a way for researchers to report</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-02-degrading-gracefully.md %}">Degrading gracefully</a></h3>
    <dl>
      <dt>choose the break</dt><dd>rank features and security checks before the overload</dd>
      <dt>trim cheaply</dt><dd>drop rare or costly features; use cheaper crypto if equally strong</dd>
      <dt>fail early</dt><dd>cheap checks before costly work (SYN cookies, quota, validity)</dd>
      <dt>lame duck</dt><dd>unhealthy server tells callers to send less</dd>
      <dt>keep what users have</dt><dd>cached data, offline mode, clear stale notices</dd>
      <dt>no startup dependency</dt><dd>app must open without a fresh fetch</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-03-shed-and-automate.md %}">Shed &amp; automate</a></h3>
    <dl>
      <dt>shed</dt><dd>reject excess early (429/503) rather than crash</dd>
      <dt>throttle</dt><dd>delay work so clients send less</dd>
      <dt>priority and cost</dt><dd>security paths high; estimate cost cheaply</dd>
      <dt>fail open / closed</dt><dd>write the non-negotiable security floor first</dd>
      <dt>self-reported</dt><dd>decide from local signals an attacker cannot fake</dd>
      <dt>change budget</dt><dd>automation limited; humans renew; recovery path untouchable</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-04-compartments.md %}">Compartments</a></h3>
    <dl>
      <dt>blast radius</dt><dd>limit what an intruder or a fault can reach</dd>
      <dt>named callers</dt><dd>mutual TLS, workload identity, no network trust</dd>
      <dt>one role per job</dt><dd>no shared service account or key</dd>
      <dt>granularity</dt><dd>per API method is a sound middle</dd>
      <dt>leaky is useful</dt><dd>slows and exposes the attacker</dd>
      <dt>rehearse sealing</dt><dd>proportional action, not all-off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-05-place-and-time.md %}">Place &amp; time</a></h3>
    <dl>
      <dt>location identity</dt><dd>per-site roots of trust and certificates</dd>
      <dt>local keys</dt><dd>keys and key rules per region</dd>
      <dt>control plane</dt><dd>tighter location limits than user APIs</dd>
      <dt>location is not trust</dt><dd>authenticate devices and workloads anyway</dd>
      <dt>short lifetimes</dt><dd>minutes or hours, auto-renewed</dd>
      <dt>watch rotation</dt><dd>alert on credential age before expiry</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-06-failure-domains.md %}">Failure domains</a></h3>
    <dl>
      <dt>domain</dt><dd>full independent copy, with its own data</dd>
      <dt>validate input</dt><dd>refuse empty or allow-all changes at the door</dd>
      <dt>rate-limit pushes</dt><dd>quota on how much one change may touch</dd>
      <dt>last known good</dt><dd>on local disk, with some older versions</dd>
      <dt>two is enough</dt><dd>canary, regions, version diversity, parallel fixes</dd>
      <dt>cost</dt><dd>config sprawl, hidden shared dependencies</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-07-alternative-components.md %}">Backup components</a></h3>
    <dl>
      <dt>high capacity</dt><dd>the normal main fleet</dd>
      <dt>high availability</dt><dd>fewer dependencies, fewer changes</dd>
      <dt>low dependency</dt><dd>separate simple build, minimal stack, recovery use</dd>
      <dt>caller decides</dt><dd>separate backends; holdable failback</dd>
      <dt>pitfalls</dt><dd>backup becomes normal, rots, creeps, or auto-restores a quarantined host</dd>
      <dt>security check</dt><dd>old code, local keys, slower ACL refresh: decide early</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/08-08-keep-it-proven.md %}">Keep it proven</a></h3>
    <dl>
      <dt>validate</dt><dd>confirm promised properties repeatedly</dd>
      <dt>loop</dt><dd>discover, write check, run often, retire</dd>
      <dt>fault injection</dt><dd>step up latency, abort fast</dd>
      <dt>mirror / split</dt><dd>compare backup answers; test one domain</dd>
      <dt>rotation drill</dt><dd>measure latency, prove the old key is dead</dd>
      <dt>start with</dt><dd>domains and blast radius, then HA, shedding, low dependency</dd>
    </dl>
  </section>
</div>
