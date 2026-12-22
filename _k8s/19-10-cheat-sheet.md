---
title: "Cheat sheet"
order: 10
level: node-resources
summary: "Section 19 on one page: resource managers, NUMA policies, swap behaviors and limits, graceful and non-graceful node shutdown."
topics: ["cheat sheet"]
---

## Node resources on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-01-the-managers.md %}">Managers</a></h3>
    <dl>
      <dt>CPU, Memory, Device</dt><dd>kubelet components that hand out exclusive CPUs, memory and devices</dd>
      <dt>Topology Manager</dt><dd>collects NUMA hints from the others and admits or rejects the Pod</dd>
      <dt><code>cpuManagerPolicy</code></dt><dd><code>none</code> (default) or <code>static</code></dd>
      <dt><code>memoryManagerPolicy</code></dt><dd><code>None</code> (default) or <code>Static</code></dd>
      <dt>Who qualifies</dt><dd>only <code>Guaranteed</code> Pods; all of it is per-node kubelet configuration</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-02-pinned-cpus.md %}">Pinned CPUs</a></h3>
    <dl>
      <dt>Exclusive CPUs</dt><dd><code>Guaranteed</code> container with a whole-number CPU request under <code>static</code></dd>
      <dt>Shared pool</dt><dd>every other container, and fractional <code>Guaranteed</code> ones</dd>
      <dt><code>reservedSystemCPUs</code></dt><dd>CPUs for the system; must be above zero with <code>static</code></dd>
      <dt><code>full-pcpus-only</code></dt><dd>whole physical cores or <code>SMTAlignmentError</code></dd>
      <dt><code>strict-cpu-reservation</code></dt><dd>no Pod may use the reserved CPUs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-03-numa-alignment.md %}">NUMA alignment</a></h3>
    <dl>
      <dt><code>topologyManagerPolicy</code></dt><dd><code>none</code>, <code>best-effort</code>, <code>restricted</code>, <code>single-numa-node</code></dd>
      <dt><code>topologyManagerScope</code></dt><dd><code>container</code> (default) or <code>pod</code></dd>
      <dt><code>reservedMemory</code></dt><dd>per-NUMA-node memory kept from the Memory Manager</dd>
      <dt>Strict policies</dt><dd>use on dedicated, tainted nodes: a Pod can be rejected</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-04-pod-bubbles.md %}">Pod bubbles</a></h3>
    <dl>
      <dt><code>PodLevelResourceManagers</code></dt><dd>beta since v1.37, off by default</dd>
      <dt>Pod scope</dt><dd>one aligned block from <code>spec.resources</code>: exclusive slices plus a pod shared pool</dd>
      <dt>Container scope</dt><dd>pin single containers; the rest use the node pool; Pod limits cap the sum</dd>
      <dt>Empty pool</dt><dd>rejected at admission</dd>
      <dt>Quota</dt><dd>off for exclusive slices, on for the pod pool</dd>
      <dt>Needs</dt><dd><code>static</code> CPU and <code>Static</code> memory policy, Linux only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-05-swap.md %}">Swap</a></h3>
    <dl>
      <dt><code>failSwapOn: false</code></dt><dd>lets the kubelet start on a node with swap</dd>
      <dt><code>swapBehavior</code></dt><dd><code>NoSwap</code> (default), <code>LimitedSwap</code>, <code>WorkloadControlledSwap</code></dd>
      <dt>LimitedSwap eligible</dt><dd>Burstable, not critical, request below limit</dd>
      <dt>LimitedSwap formula</dt><dd>request / node RAM x swap available to Pods</dd>
      <dt><code>noswap</code> tmpfs</dt><dd>keeps Secret and memory volumes in RAM</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-06-swap-limits.md %}">Swap limits</a></h3>
    <dl>
      <dt><code>limits.swap</code></dt><dd>alpha in v1.38; gate <code>WorkloadControlledSwap</code>, API server and kubelet</dd>
      <dt>Where</dt><dd>container or <code>spec.resources</code>; never in <code>requests</code></dd>
      <dt>Precedence</dt><dd>container, then Pod, then node default</dd>
      <dt><code>swap: "0"</code></dt><dd>always no swap</dd>
      <dt>Resize</dt><dd>through the <code>resize</code> subresource, no restart</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-07-running-swap.md %}">Running swap</a></h3>
    <dl>
      <dt>Scheduler</dt><dd>cannot see swap: taint and label swap nodes</dd>
      <dt>Disk</dt><dd>fast, dedicated, encrypted; none on the control plane</dd>
      <dt>Eviction</dt><dd>threshold just below <code>vm.min_free_kbytes</code></dd>
      <dt><code>kubectl top nodes --show-swap</code></dt><dd>swap per node; same flag for <code>pods</code></dd>
      <dt>Capacity</dt><dd><code>.status.nodeInfo.swap.capacity</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-08-graceful-shutdown.md %}">Graceful shutdown</a></h3>
    <dl>
      <dt><code>shutdownGracePeriod</code></dt><dd>total delay; <code>0s</code> (default) means off</dd>
      <dt><code>shutdownGracePeriodCriticalPods</code></dt><dd>last part of it, for critical Pods</dd>
      <dt>Order</dt><dd>node NotReady, admission closed, regular Pods, critical Pods</dd>
      <dt><code>shutdownGracePeriodByPodPriority</code></dt><dd>phases by priority; exclusive with the two above</dd>
      <dt>Linux needs</dt><dd>systemd inhibitor locks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/19-09-out-of-service.md %}">Out of service</a></h3>
    <dl>
      <dt>Symptom</dt><dd>StatefulSet Pods stuck in <code>Terminating</code>, volumes still attached</dd>
      <dt>Taint</dt><dd><code>node.kubernetes.io/out-of-service</code>, <code>NoExecute</code> or <code>NoSchedule</code></dd>
      <dt>Effect</dt><dd>force-delete Pods, detach volumes now</dd>
      <dt>Before</dt><dd>check the node is off, not rebooting</dd>
      <dt>After</dt><dd>remove the taint yourself</dd>
      <dt>Timeout</dt><dd>force detach after 6 minutes if the node is unhealthy</dd>
    </dl>
  </section>
</div>
