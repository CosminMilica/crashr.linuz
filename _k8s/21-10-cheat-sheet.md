---
title: "Cheat sheet"
order: 10
level: scheduling
summary: "Section 21 on one page: filter and score, node and pod affinity, taints, topology spread, gates, overhead, the framework and tuning."
topics: ["cheat sheet"]
---

## Scheduling on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-01-filter-and-score.md %}">Filter and score</a></h3>
    <dl>
      <dt>Steps</dt><dd>queue, filter, score, bind (<code>spec.nodeName</code>)</dd>
      <dt>Filter</dt><dd>required rules, requests, taints, <code>DoNotSchedule</code></dd>
      <dt>Score</dt><dd>preferred rules, <code>PreferNoSchedule</code>, <code>ScheduleAnyway</code></dd>
      <dt>Tie</dt><dd>random among the best</dd>
      <dt>No node fits</dt><dd><code>Pending</code>, event <code>FailedScheduling</code>, retried</dd>
      <dt><code>nodeName</code></dt><dd>skips the scheduler and its checks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-02-node-affinity.md %}">Node affinity</a></h3>
    <dl>
      <dt><code>nodeSelector</code></dt><dd>all labels must match</dd>
      <dt><code>required...</code></dt><dd>hard; terms are ORed, expressions in a term ANDed</dd>
      <dt><code>preferred...</code></dt><dd>soft; <code>weight</code> 1 to 100 added to the score</dd>
      <dt>Operators</dt><dd><code>In NotIn Exists DoesNotExist Gt Lt</code></dd>
      <dt>Label a node</dt><dd><code>kubectl label nodes N k=v</code></dd>
      <dt>Isolation</dt><dd>use the <code>node-restriction.kubernetes.io/</code> prefix</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-03-pod-affinity.md %}">Pod affinity</a></h3>
    <dl>
      <dt><code>podAffinity</code></dt><dd>be in a domain that already runs matching Pods</dd>
      <dt>podAnti<wbr>Affinity</dt><dd>avoid such a domain</dd>
      <dt><code>topologyKey</code></dt><dd>node label that defines the domain</dd>
      <dt>Hostname key</dt><dd><code>kubernetes.io/hostname</code>: one domain per node</dd>
      <dt>matchLabelKeys</dt><dd><code>pod-template-hash</code> keeps rollouts moving</dd>
      <dt>Cost</dt><dd>slow on clusters above a few hundred nodes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-04-taints.md %}">Taints</a></h3>
    <dl>
      <dt>Add / remove</dt><dd><code>kubectl taint nodes N k=v:NoSchedule</code> / same with <code>-</code></dd>
      <dt>Effects</dt><dd><code>NoSchedule</code>, <code>PreferNoSchedule</code>, <code>NoExecute</code> (evicts)</dd>
      <dt>Match</dt><dd>same key and effect; <code>Equal</code> same value, <code>Exists</code> any</dd>
      <dt>toleration<wbr>Seconds</dt><dd>time a <code>NoExecute</code> taint is tolerated</dd>
      <dt>Node trouble</dt><dd><code>not-ready</code> and <code>unreachable</code>: 300 s by default</dd>
      <dt>Dedicated nodes</dt><dd>taint + label on nodes, toleration + selector on Pods</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-05-spreading.md %}">Spreading</a></h3>
    <dl>
      <dt>topologySpread<wbr>Constraints</dt><dd>list in the Pod spec</dd>
      <dt>Skew</dt><dd>Pods in the target domain after placing, minus the minimum</dd>
      <dt><code>maxSkew</code></dt><dd>largest skew allowed, above 0</dd>
      <dt>when<wbr>Unsatisfiable</dt><dd><code>DoNotSchedule</code> (default) or <code>ScheduleAnyway</code></dd>
      <dt><code>labelSelector</code></dt><dd>must match the Pod's own labels</dd>
      <dt>Several</dt><dd>ANDed; one per key and <code>whenUnsatisfiable</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-06-spread-rules.md %}">Spread rules</a></h3>
    <dl>
      <dt><code>minDomains</code></dt><dd>fewer domains than this: minimum counts as 0</dd>
      <dt>nodeAffinity<wbr>Policy</dt><dd><code>Honor</code> by default</dd>
      <dt>nodeTaints<wbr>Policy</dt><dd><code>Ignore</code> by default</dd>
      <dt>Missing label</dt><dd>node without the key is skipped</dd>
      <dt>Built-in defaults</dt><dd>soft: hostname skew 3, zone skew 5</dd>
      <dt>Limit</dt><dd>scale-down can unbalance; empty domains are unknown</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-07-gates-and-overhead.md %}">Gates &amp; overhead</a></h3>
    <dl>
      <dt>scheduling<wbr>Gates</dt><dd>set at creation, removal only</dd>
      <dt>Status</dt><dd><code>SchedulingGated</code>; metric <code>queue="gated"</code></dd>
      <dt>While gated</dt><dd>only tighten selectors and required affinity</dd>
      <dt>overhead.<wbr>podFixed</dt><dd>from the RuntimeClass, copied into the Pod</dd>
      <dt>Overhead counts in</dt><dd>scheduling, quota, cgroup size, eviction order</dd>
      <dt>status.<wbr>declared<wbr>Features</dt><dd>features a node offers to the scheduler</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-08-framework.md %}">Framework</a></h3>
    <dl>
      <dt>Cycles</dt><dd>scheduling (serial), binding (parallel)</dd>
      <dt>Points</dt><dd>PreEnqueue, QueueSort, PreFilter, Filter, PostFilter, PreScore, Score, Reserve, Permit, PreBind, Bind, PostBind</dd>
      <dt>Profile</dt><dd>named plugin set, chosen by <code>spec.schedulerName</code></dd>
      <dt>Several schedulers</dt><dd>leader election for HA, disjoint nodes otherwise</dd>
      <dt>Unknown name</dt><dd>Pod waits, no events</dd>
      <dt>Harden</dt><dd>no profiling, bind to localhost, review custom plugins</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/21-09-tuning.md %}">Scoring &amp; tuning</a></h3>
    <dl>
      <dt>percentageOf<wbr>NodesToScore</dt><dd>default 50% at 100 nodes to 10% at 5000, floor 5%</dd>
      <dt>LeastAllocated</dt><dd>default: spread by use</dd>
      <dt><code>MostAllocated</code></dt><dd>pack, so nodes can be removed</dd>
      <dt>RequestedTo<wbr>CapacityRatio</dt><dd>your <code>shape</code> of utilization and score</dd>
      <dt>Batching</dt><dd>reuses results for equal Pods, beta, on</dd>
      <dt>Backoff</dt><dd>1 s up to 10 s; <code>parallelism</code> 16</dd>
    </dl>
  </section>
</div>
