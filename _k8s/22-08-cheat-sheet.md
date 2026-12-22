---
title: "Cheat sheet"
order: 8
level: eviction
summary: "PriorityClass values, preemption rules, kubelet signals and thresholds, the eviction order, the Eviction API codes and EvictionRequest roles on one page."
topics: ["PriorityClass", "preemption", "node-pressure eviction", "EvictionRequest"]
---

## Priority & eviction on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/22-01-priority-classes.md %}">Priority classes</a></h3>
    <dl>
      <dt>object</dt><dd><code>scheduling.k8s.io/v1</code> PriorityClass, cluster-scoped, <code>value</code> required</dd>
      <dt>range</dt><dd>up to 1,000,000,000; negative allowed; no <code>system-</code> prefix</dd>
      <dt>system classes</dt><dd><code>system-cluster-critical</code> 2000000000, <code>system-node-critical</code> 2000001000</dd>
      <dt>use</dt><dd><code>priorityClassName</code> in the Pod template; admission fills <code>spec.priority</code></dd>
      <dt>no class</dt><dd>the <code>globalDefault</code> class, else <code>0</code>; one default only</dd>
      <dt>changes</dt><dd>never rewrite existing Pods; deleting a class blocks new Pods that name it</dd>
      <dt>guard</dt><dd>ResourceQuota with a PriorityClass scope</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/22-02-preemption.md %}">Preemption</a></h3>
    <dl>
      <dt>when</dt><dd>a pending Pod fits nowhere, and strictly lower-priority Pods on one node could make room</dd>
      <dt><code>preemptionPolicy: Never</code></dt><dd>goes first in the queue, never removes a running Pod</dd>
      <dt>hint</dt><dd><code>status.nominatedNodeName</code>: a reservation, not a promise</dd>
      <dt>victims</dt><dd>keep their grace period; <code>DisruptionTarget</code> reason <code>PreemptionByScheduler</code></dd>
      <dt>PDB</dt><dd>respected only if possible</dd>
      <dt>affinity</dt><dd>only point at equal or higher priority Pods</dd>
      <dt>never</dt><dd>cross-node preemption</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/22-03-pressure-signals.md %}">Pressure signals</a></h3>
    <dl>
      <dt>signals</dt><dd><code>memory.available</code>, <code>nodefs</code>, <code>imagefs</code>, <code>containerfs</code> (available, inodesFree), <code>pid.available</code></dd>
      <dt>conditions</dt><dd><code>MemoryPressure</code>, <code>DiskPressure</code>, <code>PIDPressure</code></dd>
      <dt>taints</dt><dd><code>node.kubernetes.io/memory-pressure</code> and the disk and pid ones, <code>NoSchedule</code></dd>
      <dt>intervals</dt><dd>checks and status every <code>10s</code>; condition held <code>5m</code></dd>
      <dt>PDB and grace</dt><dd>ignored by node-pressure eviction</dd>
      <dt>result</dt><dd>Pod phase <code>Failed</code>, recreated by its controller</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/22-04-thresholds.md %}">Thresholds</a></h3>
    <dl>
      <dt>syntax</dt><dd><code>memory.available&lt;1Gi</code> or a percentage, not both</dd>
      <dt><code>evictionHard</code></dt><dd>acts at once, grace <code>0s</code></dd>
      <dt><code>evictionSoft</code></dt><dd>needs <code>evictionSoftGracePeriod</code>; cap with <code>evictionMaxPodGracePeriod</code></dd>
      <dt>defaults</dt><dd>memory 100Mi, nodefs 10%, imagefs 15%, inodes 5%</dd>
      <dt>trap</dt><dd>list one hard signal and the others become 0; use <code>mergeDefaultEvictionSettings</code></dd>
      <dt><code>evictionMinimumReclaim</code></dt><dd>keep freeing past the threshold</dd>
      <dt>reserve</dt><dd><code>systemReserved</code> and <code>kubeReserved</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/22-05-choosing-victims.md %}">Choosing victims</a></h3>
    <dl>
      <dt>free first</dt><dd>dead containers, then unused images</dd>
      <dt>rank</dt><dd>usage above request, then priority, then size of the excess</dd>
      <dt>last</dt><dd>Pods within their requests, lowest priority first</dd>
      <dt>inodes, PIDs</dt><dd>priority only</dd>
      <dt>static Pod</dt><dd>set <code>spec.priority</code>, not a class name</dd>
      <dt>OOM score</dt><dd>Guaranteed -997, BestEffort 1000, Burstable 2 to 999</dd>
      <dt>OOM kill</dt><dd>one container, restarted per <code>restartPolicy</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/22-06-api-eviction.md %}">API eviction</a></h3>
    <dl>
      <dt>call</dt><dd>POST <code>policy/v1</code> Eviction to <code>pods/NAME/eviction</code></dd>
      <dt><code>200</code></dt><dd>allowed; the Pod is deleted gracefully</dd>
      <dt><code>429</code></dt><dd>a budget says not now; retry</dd>
      <dt><code>500</code></dt><dd>misconfiguration, such as two budgets on one Pod</dd>
      <dt>no budget</dt><dd>always <code>200</code></dd>
      <dt>stuck</dt><dd>pause the automation, or delete the Pod directly</dd>
      <dt>condition reason</dt><dd><code>EvictionByEvictionAPI</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/22-07-eviction-requests.md %}">Eviction requests</a></h3>
    <dl>
      <dt>stage</dt><dd>alpha in v1.38, <code>EvictionRequestAPI</code> gate, off by default</dd>
      <dt>group</dt><dd><code>lifecycle.k8s.io/v1alpha1</code></dd>
      <dt>requester</dt><dd>creates an <code>EvictionRequest</code> with Pod name and UID, intent <code>Eviction</code> or <code>Withdrawn</code></dd>
      <dt>responder</dt><dd>listed in <code>spec.evictionResponders</code>, priority 0 to 100000, managing controller 10000</dd>
      <dt>states</dt><dd>Inactive, Active, Interrupted, Canceled, Completed</dd>
      <dt>deadline</dt><dd>no heartbeat for 20 minutes means Interrupted</dd>
      <dt>result</dt><dd><code>TargetEvicted</code> or <code>Failed</code> condition</dd>
    </dl>
  </section>
</div>
