---
title: "Cheat sheet"
order: 4
level: safe-proxies
summary: "Section 3 on one page: what a safe proxy is, how a command proxy works, and the traps to avoid."
topics: ["cheat sheet"]
---

## Safe proxies on one page

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 74" role="img" aria-label="The safe proxy chain: caller, then proxy with log, policy and approval, then target which only accepts the proxy.">
    <defs><marker id="sheet-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H201" marker-end="url(#sheet-head)" />
    <path class="edge" d="M501 40H561" marker-end="url(#sheet-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">caller</text></g>
    <g class="node node--ok"><rect x="201" y="20" width="300" height="40" rx="8" /><text x="351" y="40">log, policy, approval</text></g>
    <g class="node node--call"><rect x="561" y="20" width="138" height="40" rx="8" /><text x="630" y="40">target</text></g>
  </svg>
  <figcaption>One door: every change passes through it</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/03-01-one-door.md %}">One door</a></h3>
    <dl>
      <dt>proxy</dt><dd>sits in front of a system; new rules without changing it</dd>
      <dt>safe proxy</dt><dd>the only path for admin changes to production</dd>
      <dt>audit</dt><dd>one record per request, tied to a person</dd>
      <dt>MPA</dt><dd>a second person approves risky actions</dd>
      <dt>rate limit</dt><dd>slows a mistake so people can stop it</dd>
      <dt>zero touch</dt><dd>changes come from automation, checks or loud breakglass</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/03-02-command-proxy.md %}">A command proxy</a></h3>
    <dl>
      <dt>chain</dt><dd>log, check policy, approve, run, return the result</dd>
      <dt>policy</dt><dd>data in version control, with unit tests</dd>
      <dt>tools</dt><dd>register exact binaries; constrain arguments</dd>
      <dt>identity</dt><dd>forward the caller's identity; the proxy holds no big role</dd>
      <dt>logs</dt><dd>may hold secrets: restrict and expire them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/03-03-costs-and-traps.md %}">Costs &amp; traps</a></h3>
    <dl>
      <dt>SPOF</dt><dd>run several instances; own every dependency</dd>
      <dt>bypass</dt><dd>the target must refuse everyone but the proxy</dd>
      <dt>bad policy</dt><dd>templates, tests and review</dd>
      <dt>big target</dt><dd>short-lived credentials, tight exposure</dd>
      <dt>breakglass</dt><dd>loud, reviewed, tested, hard to trigger by accident</dd>
      <dt>new system</dt><dd>build checks into the framework instead</dd>
    </dl>
  </section>
</div>
