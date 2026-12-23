---
title: "Cheat sheet"
order: 9
level: well-architected
summary: "Section 22 on one page: the six pillars, availability math, static stability, failure habits, RTO and RPO, the four DR strategies, recovery tests and the shop review."
topics: ["cheat sheet"]
---

## Well-Architected & recovery on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-01-six-pillars.md %}">Six pillars</a></h3>
    <dl>
      <dt>pillars</dt><dd>operations, security, reliability, performance, cost, sustainability</dd>
      <dt>foundations</dt><dd>accounts, identity, observability, inventory, compliance, finance, network</dd>
      <dt>review</dt><dd>one workload; answer each area; rank gaps by risk</dd>
      <dt>tone</dt><dd>a conversation about decisions, not an audit</dd>
      <dt>teams</dt><dd>practices (standards) plus mechanisms (SCPs, Config, IaC)</dd>
      <dt>trade-offs</dt><dd>spare capacity buys reliability, costs money: write the choice down</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-02-availability-math.md %}">Availability math</a></h3>
    <dl>
      <dt>99.9%</dt><dd>8 h 45 min a year</dd>
      <dt>99.95%</dt><dd>4 h 22 min a year</dd>
      <dt>99.99%</dt><dd>52 min a year</dd>
      <dt>series</dt><dd>multiply: three at 99.9% is 99.7%</dd>
      <dt>parallel</dt><dd>1 minus the product of failure rates: two at 99.9% is 99.9999%</dd>
      <dt>estimate</dt><dd>MTBF / (MTBF + MTTR)</dd>
      <dt>planes</dt><dd>data plane runs the service, control plane changes it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-03-static-stability.md %}">Static stability</a></h3>
    <dl>
      <dt>rule</dt><dd>capacity for a lost zone is already running</dd>
      <dt>sizing</dt><dd>each zone holds 1/(N-1) of peak: 200% for 2 zones, 150% for 3</dd>
      <dt>recovery</dt><dd>no launches, no record edits; use health checks and routing controls</dd>
      <dt>quotas</dt><dd>headroom for the replacements, raised in the recovery Region</dd>
      <dt>zonal shift</dt><dd>move load balancer or group traffic away from one zone</dd>
      <dt>cells</dt><dd>isolated slices by customer key; 10 cells, one failure hits 10%</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-04-failing-gracefully.md %}">Failing gracefully</a></h3>
    <dl>
      <dt>timeouts</dt><dd>set on every remote call, from normal latency</dd>
      <dt>retries</dt><dd>idempotent calls, retriable errors, backoff, jitter, a cap, one layer</dd>
      <dt>wait</dt><dd><code>random(0, min(cap, base * 2**n))</code></dd>
      <dt>throttle</dt><dd>per caller at the edge; cap consumer concurrency</dd>
      <dt>queues</dt><dd>alarm on oldest message age and on the DLQ</dd>
      <dt>degrade</dt><dd>name the core function; fall back for the rest</dd>
      <dt>lever</dt><dd>a tested switch that turns non-critical features off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-05-rto-and-rpo.md %}">RTO &amp; RPO</a></h3>
    <dl>
      <dt>RPO</dt><dd>how much data you may lose: age of the newest copy</dd>
      <dt>RTO</dt><dd>how long you may be down, detection and declaration included</dd>
      <dt>HA vs DR</dt><dd>components of one workload vs whole separate copies</dd>
      <dt>disasters</dt><dd>natural, technical, human, each local to global</dd>
      <dt>tiers</dt><dd>objectives per workload from business impact; never zero</dd>
      <dt>distance</dt><dd>copy as far as the disaster reaches: place, account, credentials</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-06-dr-strategies.md %}">DR strategies</a></h3>
    <dl>
      <dt>backup, restore</dt><dd>RPO hours, RTO up to 24 h; data and code copied</dd>
      <dt>pilot light</dt><dd>RPO minutes, RTO tens of min; data live, app off</dd>
      <dt>warm standby</dt><dd>RPO seconds, RTO minutes; scaled-down copy serves</dd>
      <dt>active/active</dt><dd>near zero both; writes need a pattern</dd>
      <dt>traffic</dt><dd>Route 53 health checks, ARC routing controls, Global Accelerator</dd>
      <dt>always</dt><dd>point-in-time backups: replication copies mistakes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-07-recovery-tests.md %}">Recovery tests</a></h3>
    <dl>
      <dt>restore test</dt><dd>restore to a new resource, query it, time it, delete it</dd>
      <dt>game day</dt><dd>realistic failure, unannounced steps, blameless write-up</dd>
      <dt>FIS</dt><dd>template = actions + targets + stop conditions</dd>
      <dt>targets</dt><dd><code>ALL</code>, <code>COUNT(n)</code>, <code>PERCENT(n)</code></dd>
      <dt>safety lever</dt><dd><code>aws fis get-safety-lever --id default</code></dd>
      <dt>Resilience Hub</dt><dd>policy, assessment, estimated RTO and RPO, score</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/22-08-shop-review.md %}">Shop review</a></h3>
    <dl>
      <dt>format</dt><dd>per pillar: question, answer, control that proves it</dd>
      <dt>first findings</dt><dd>untimed restores, shared credentials, no agreed RTO</dd>
      <dt>zone loss</dt><dd>spare capacity plus Multi-AZ database</dd>
      <dt>bad change</dt><dd>point-in-time restore and service rollback</dd>
      <dt>account loss</dt><dd>locked vault in another account</dd>
      <dt>Region loss</dt><dd>replica, code, manual traffic switch</dd>
    </dl>
  </section>
</div>
