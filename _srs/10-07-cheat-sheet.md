---
title: "Cheat sheet"
order: 7
level: denial-of-service
summary: "Section 10 on one page: strategy, layers, request cost, degradation, mitigation and self-inflicted load."
topics: ["cheat sheet"]
---

## Denial of service on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/10-01-demand-vs-capacity.md %}">Demand vs capacity</a></h3>
    <dl>
      <dt>DoS</dt><dd>demand above supply; could come from one host: defend in the app</dd>
      <dt>DDoS</dt><dd>botnet or amplification: defend in the infrastructure</dd>
      <dt>weakest link</dt><dd>DNS, network, frontend or backend: rank by machines the attacker needs</dd>
      <dt>costly request</dt><dd>cheap to send, dear to answer: the sophisticated attack</dd>
      <dt>autoscaling</dt><dd>not a defense: it turns floods into a bill; set hard caps</dd>
      <dt>extortion</dt><dd>check the attacker's real capacity before paying or panicking</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/10-02-layered-defense.md %}">Layered defense</a></h3>
    <dl>
      <dt>drop early</dt><dd>every layer protects the one behind it</dd>
      <dt>shared defense</dt><dd>CDN or DDoS service: one big capacity, many customers</dd>
      <dt>anycast</dt><dd>same IP in many places: attacks are split, not focused</dd>
      <dt>stateless ACLs</dt><dd>on inbound paths; no connection-tracking firewall in front</dd>
      <dt>SYN cookies</dt><dd>stateless handshake check against SYN floods</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/10-03-cheap-requests.md %}">Cheap requests</a></h3>
    <dl>
      <dt>cache</dt><dd><code>Cache-Control</code> and edge caches answer repeats</dd>
      <dt>fewer requests</dt><dd>bundle assets; fewer real requests also exposes bots</dd>
      <dt>egress</dt><dd>shrink responses; limit very large downloads</dd>
      <dt>rate limit</dt><dd>per user or token first, per address as the fallback</dd>
      <dt>cheap first</dt><dd>validate and authenticate before the costly work</dd>
      <dt>caps</dt><dd>page size, export size, fan-out per request</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/10-04-detect-and-degrade.md %}">Detect &amp; degrade</a></h3>
    <dl>
      <dt>page when</dt><dd>demand above capacity and automatic defenses engaged</dd>
      <dt>request rate</dt><dd>graph it next to CPU and memory</dd>
      <dt>throttle</dt><dd>limit, don't block forever: keep visibility</dd>
      <dt>QoS</dt><dd>batch and background traffic yield to users</dd>
      <dt>shed load</dt><dd><code>429</code> or <code>503</code> with <code>Retry-After</code>, fast and cheap</dd>
      <dt>ladder</dt><dd>decide the degraded modes before the attack</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/10-05-mitigation-system.md %}">Mitigation system</a></h3>
    <dl>
      <dt>two parts</dt><dd>detection (sampled traffic) and response (policy push)</dd>
      <dt>challenge</dt><dd>beats blocking: shared addresses mean false positives</dd>
      <dt>exemption</dt><dd>signed token: id, challenge type, time, address, signature</dd>
      <dt>independence</dt><dd>no dependency on what is under attack, own comms and playbooks</dd>
      <dt>fail static</dt><dd>if the controller dies, keep the last policy</dd>
      <dt>strategy</dt><dd>don't teach the attacker how you matched them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/10-06-self-inflicted-load.md %}">Self-inflicted load</a></h3>
    <dl>
      <dt>first check</dt><dd>real users and real browsers? suspect yourself first</dd>
      <dt>backoff</dt><dd>wait longer after every failure</dd>
      <dt>jitter</dt><dd>randomise the wait, or clients return in waves</dd>
      <dt>retry budget</dt><dd>retries capped at a fraction of traffic; retry in one layer only</dd>
      <dt>unknown clients</dt><dd>answer as many as you can so the loops end</dd>
    </dl>
  </section>
</div>
