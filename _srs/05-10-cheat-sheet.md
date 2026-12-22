---
title: "Cheat sheet"
order: 10
level: least-privilege
summary: "Least privilege on one page: ambient power, risk classes, small APIs, auditing, policy, extra checks and breakglass."
topics: ["cheat sheet"]
---

## Least privilege on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-01-ambient-power.md %}">Ambient power</a></h3>
    <dl>
      <dt>assume</dt><dd>mistakes, phishing, the odd bad actor: cap each credential's reach</dd>
      <dt>ambient authority</dt><dd>power you hold just by being logged in (root, admin session)</dd>
      <dt>zero trust</dt><dd>judge user + device + request; network location earns nothing</dd>
      <dt>zero touch</dt><dd>humans change production through pipelines, not shells</dd>
      <dt>reality</dt><dd>some fallback is always trusted: know it and guard it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-02-risk-classes.md %}">Risk classes</a></h3>
    <dl>
      <dt>classify</dt><dd>data and actions by impact of misuse</dd>
      <dt>three access types</dt><dd>read, write, infrastructure (bypass power)</dd>
      <dt>read matters</dt><dd>over-broad read means mass breach</dd>
      <dt>keep it few</dt><dd>2 or 3 clear classes, in tags or an inventory</dd>
      <dt>two questions</dt><dd>what can X reach? who can reach Y?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-03-small-apis.md %}">Small APIs</a></h3>
    <dl>
      <dt>rule</dt><dd>one endpoint, one job</dd>
      <dt>admin API</dt><dd>as important as the user API, more tempting for attackers</dd>
      <dt>shell</dt><dd>widest API; its sessions cannot be audited reliably</dd>
      <dt>shrink</dt><dd>sudo rules, forced command, scoped roles, named tasks</dd>
      <dt>decompose</dt><dd>turn each recurring admin job into its own endpoint</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-04-config-push.md %}">Config push</a></h3>
    <dl>
      <dt>worst</dt><dd>automation with a shell on every host</dd>
      <dt>better</dt><dd>forced command, agent or sidecar, pull-based GitOps</dd>
      <dt><code>restrict,command=</code></dt><dd>an SSH key that runs one program only</dd>
      <dt>sign apart</dt><dd>signer, pusher and rate limiter are different roles</dd>
      <dt>canary</dt><dd>push to a few hosts, check health, widen</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-05-audit-trail.md %}">Audit trail</a></h3>
    <dl>
      <dt>granular</dt><dd>log action, target, hash, actor, time, reason</dd>
      <dt>justification</dt><dd>structured ID (ticket, case), machine-checkable</dd>
      <dt>team review</dt><dd>best practice; peers spot odd use and missing APIs</dd>
      <dt>central review</dt><dd>breaches; sees across teams; tripwires</dd>
      <dt>culture</dt><dd>without it, reviews rubber-stamp and breakglass is routine</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-06-policy-engine.md %}">Policy engine</a></h3>
    <dl>
      <dt>authn</dt><dd>who is calling: reuse strong mechanisms</dd>
      <dt>authz</dt><dd>may this role do this action now</dd>
      <dt>split</dt><dd>service asks, policy engine decides, policy ships separately</dd>
      <dt>payoff</dt><dd>one library change adds MFA or approval everywhere</dd>
      <dt>traps</dt><dd>language too weak or too general, policy tied to releases</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-07-denials-and-tests.md %}">Denials &amp; tests</a></h3>
    <dl>
      <dt>test of</dt><dd>scenarios per role, run before any ACL change</dd>
      <dt>test with</dt><dd>separate environment and credentials, anonymised data</dd>
      <dt>unknown caller</dt><dd>bare 403</dd>
      <dt>staff caller</dt><dd>403 plus an opaque denial token</dd>
      <dt>trusted caller</dt><dd>token plus reason and how to ask for access</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-08-extra-checks.md %}">Extra checks</a></h3>
    <dl>
      <dt>maybe tier</dt><dd>allow only after one more proof</dd>
      <dt>second person</dt><dd>stops mistakes and lone actors; show what is approved</dd>
      <dt>second device</dt><dd>hardened, phishing-resistant approval of one request</dd>
      <dt>justification</dt><dd>verifiable reason, narrowing over time</dd>
      <dt>temporary</dt><dd>expiring grants, on-demand, logged</dd>
      <dt>proxy</dt><dd>monitored bastion when backends lack fine controls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/05-09-breakglass.md %}">Breakglass &amp; costs</a></h3>
    <dl>
      <dt>breakglass</dt><dd>bypass the authorization system when it fails</dd>
      <dt>keep it</dt><dd>few people, few places, no shared dependency</dd>
      <dt>always</dt><dd>alert, review, rotate, test regularly</dd>
      <dt>frequent use</dt><dd>means a missing small API</dd>
      <dt>costs</dt><dd>complexity, culture, data quality, productivity, developer effort</dd>
    </dl>
  </section>
</div>
