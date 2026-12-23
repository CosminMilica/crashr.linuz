---
title: "Cheat sheet"
order: 10
level: dns-and-load-balancing
summary: "Section 8 on one page: zones, records, routing, health checks, load balancers, listeners, target groups, certificates and CloudFront."
topics: ["cheat sheet"]
---

## DNS & load balancing on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-01-hosted-zones.md %}">Hosted zones</a></h3>
    <dl>
      <dt>public zone</dt><dd>answers the internet; needs NS records at the registrar or parent</dd>
      <dt>private zone</dt><dd>answers only inside associated VPCs; most specific zone wins, no fallback</dd>
      <dt>NS and SOA</dt><dd>created with the zone; the SOA minimum sets negative caching</dd>
      <dt>split view</dt><dd>same name in a public and a private zone, different answers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-02-records.md %}">Records</a></h3>
    <dl>
      <dt>alias</dt><dd>A or AAAA to an AWS target; works at the apex, one query, no charge</dd>
      <dt>CNAME</dt><dd>never at the apex; costs a second lookup</dd>
      <dt>change batch</dt><dd><code>CREATE</code>, <code>DELETE</code>, <code>UPSERT</code>; wait for <code>INSYNC</code></dd>
      <dt>check</dt><dd><code>aws route53 test-dns-answer</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-03-routing-policies.md %}">Routing policies</a></h3>
    <dl>
      <dt>simple, weighted</dt><dd>one answer set; weights 0 to 255 for canary or blue-green</dd>
      <dt>latency, geolocation</dt><dd>nearest Region, or by user location</dd>
      <dt>geoproximity</dt><dd>distance with a bias of -99 to 99</dd>
      <dt>multivalue</dt><dd>up to 8 healthy answers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-04-dns-failover.md %}">DNS failover</a></h3>
    <dl>
      <dt>health checker vote</dt><dd>healthy if more than 18% of checkers pass</dd>
      <dt>interval</dt><dd>30 s standard, 10 s fast</dd>
      <dt>Evaluate Target Health</dt><dd>alias follows the target's health</dd>
      <dt>all unhealthy</dt><dd>Route 53 fails open and returns them all</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-05-load-balancers.md %}">Load balancers</a></h3>
    <dl>
      <dt>ALB</dt><dd>HTTP and HTTPS, layer 7, path and host routing</dd>
      <dt>NLB</dt><dd>TCP, UDP, TLS, layer 4, static IP per zone</dd>
      <dt>GWLB</dt><dd>sends traffic through virtual appliances</dd>
      <dt>cross-zone</dt><dd>on by default for ALB; off for NLB</dd>
      <dt>client IP</dt><dd>behind an ALB, read <code>X-Forwarded-For</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-06-listeners-and-rules.md %}">Listeners &amp; rules</a></h3>
    <dl>
      <dt>listener</dt><dd>protocol and port; has a default action</dd>
      <dt>rule</dt><dd>conditions plus action; lowest priority number first</dd>
      <dt>actions</dt><dd>forward, redirect, fixed-response, authenticate</dd>
      <dt>edit</dt><dd><code>create-rule</code>, <code>set-rule-priorities</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-07-target-groups.md %}">Target groups</a></h3>
    <dl>
      <dt>types</dt><dd>instance, ip, lambda, alb</dd>
      <dt>states</dt><dd>initial, healthy, unhealthy, draining, unused</dd>
      <dt>errors</dt><dd>502 bad reply, 503 no healthy target, 504 timeout</dd>
      <dt>deploys</dt><dd>deregistration delay and slow start</dd>
      <dt>look</dt><dd><code>describe-target-health</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-08-tls-and-acm.md %}">TLS &amp; ACM</a></h3>
    <dl>
      <dt>validation</dt><dd>DNS CNAME; keep it in the zone so renewal works</dd>
      <dt>renewal</dt><dd>automatic, 45 days before expiry</dd>
      <dt>SNI</dt><dd>many certificates on one listener</dd>
      <dt>policy</dt><dd>set <code>--ssl-policy</code> on the listener</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/08-09-cloudfront.md %}">CloudFront</a></h3>
    <dl>
      <dt>behavior</dt><dd>ordered path patterns; default <code>*</code></dd>
      <dt>TTL</dt><dd>default 86,400 s</dd>
      <dt>update</dt><dd>versioned names, or <code>create-invalidation</code></dd>
      <dt>origin lock</dt><dd>OAC for S3; secret header or VPC origin for ALB</dd>
      <dt>certificate</dt><dd><code>us-east-1</code>; alias zone ID <code>Z2FDTNDATAQYW2</code></dd>
    </dl>
  </section>
</div>
