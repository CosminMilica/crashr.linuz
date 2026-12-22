---
title: "Cheat sheet"
order: 8
level: resources
summary: "Requests, limits, units, throttle versus OOM kill, effective Pod requests, LimitRange, ResourceQuota and PID limits on one page."
topics: ["requests", "limits", "ResourceQuota", "LimitRange"]
---

## Requests, limits & quotas on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/18-01-requests-and-limits.md %}">Requests & limits</a></h3>
    <dl>
      <dt>request</dt><dd>reserved by the scheduler; also the CPU weight</dd>
      <dt>limit</dt><dd>ceiling enforced by the kernel through cgroups</dd>
      <dt>CPU units</dt><dd><code>1</code> = a core, <code>250m</code> = a quarter; nothing finer than <code>1m</code></dd>
      <dt>memory units</dt><dd><code>Mi</code>, <code>Gi</code> (powers of two); <code>400m</code> is 0.4 bytes</dd>
      <dt>limit only</dt><dd>the request is copied from the limit</dd>
      <dt>no limit or <code>0</code></dt><dd>unlimited for <code>cpu</code> and <code>memory</code></dd>
      <dt>size from data</dt><dd>measure real use, then add headroom</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/18-02-throttle-or-kill.md %}">Throttle or kill</a></h3>
    <dl>
      <dt>CPU over limit</dt><dd>throttled, even on an idle node; never killed</dd>
      <dt>memory over limit</dt><dd>OOM kill, <code>OOMKilled</code>, exit code 137, restart</dd>
      <dt>memory over request</dt><dd>first to be evicted when the node is short</dd>
      <dt>diagnose</dt><dd><code>kubectl describe pod</code>: Last State, Reason, Restart Count</dd>
      <dt><code>emptyDir</code> in memory</dt><dd>counts as memory; set <code>sizeLimit</code></dd>
      <dt>one unlimited container</dt><dd>leaves the Pod cgroup unlimited</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/18-03-effective-requests.md %}">Pod totals</a></h3>
    <dl>
      <dt>effective request</dt><dd>larger of init phase and steady state, plus overhead</dd>
      <dt>init phase</dt><dd>one init container + sidecars listed before it</dd>
      <dt>steady state</dt><dd>sum of sidecars and app containers</dd>
      <dt><code>spec.resources</code></dt><dd>Pod-level budget (stable): <code>cpu</code>, <code>memory</code>, hugepages</dd>
      <dt>Pod-level rules</dt><dd>request at least the container total; no container limit above the Pod limit</dd>
      <dt>used by</dt><dd>scheduler, quota, LimitRange, Pod cgroup</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/18-04-fit-and-resize.md %}">Fit & resize</a></h3>
    <dl>
      <dt>fit rule</dt><dd>sum of requests on a node &lt;= its allocatable</dd>
      <dt>allocatable</dt><dd>capacity minus system and daemon reservations</dd>
      <dt><code>FailedScheduling</code></dt><dd>read the event: <code>insufficient cpu</code> or memory</dd>
      <dt>extended resources</dt><dd><code>domain/name</code>, whole numbers, request = limit</dd>
      <dt>resize in place</dt><dd><code>kubectl patch pod NAME --subresource resize</code>; CPU and memory only</dd>
      <dt><code>resizePolicy</code></dt><dd><code>NotRequired</code> or <code>RestartContainer</code> per resource</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/18-05-limitranges.md %}">LimitRanges</a></h3>
    <dl>
      <dt><code>defaultRequest</code></dt><dd>request for containers that set none</dd>
      <dt><code>default</code></dt><dd>the limit for containers that set none</dd>
      <dt><code>min</code> / <code>max</code></dt><dd>smallest and largest allowed</dd>
      <dt><code>maxLimitRequestRatio</code></dt><dd>largest burst, limit divided by request</dd>
      <dt><code>type</code></dt><dd><code>Container</code>, <code>Pod</code>, <code>PersistentVolumeClaim</code></dd>
      <dt>when</dt><dd>on create and update only; failure is <code>403</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/18-06-resourcequotas.md %}">ResourceQuotas</a></h3>
    <dl>
      <dt><code>spec.hard</code></dt><dd>maximums for the whole namespace</dd>
      <dt>compute</dt><dd><code>requests.cpu</code>, <code>requests.memory</code>, <code>limits.cpu</code>, <code>limits.memory</code></dd>
      <dt>counts</dt><dd><code>pods</code>, <code>count/jobs.batch</code>, <code>count/secrets</code></dd>
      <dt>storage</dt><dd><code>requests.storage</code>, per class <code>NAME.storageclass.storage.k8s.io/...</code></dd>
      <dt>scopes</dt><dd><code>BestEffort</code>, <code>NotBestEffort</code>, <code>PriorityClass</code>, <code>Terminating</code></dd>
      <dt>side effect</dt><dd>Pods must state numbers; Deployment is created, Pods may not be</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/18-07-pid-limits.md %}">PID limits</a></h3>
    <dl>
      <dt><code>podPidsLimit</code></dt><dd>kubelet setting, per Pod, per node</dd>
      <dt><code>pid=N</code></dt><dd>in <code>--system-reserved</code> and <code>--kube-reserved</code></dd>
      <dt><code>limits.pids</code></dt><dd>alpha in v1.38, <code>PerPodPIDLimit</code>, off by default; 128 to 16384</dd>
      <dt>which wins</dt><dd>the lower of node and Pod limit</dd>
      <dt>on hit</dt><dd>the next fork in that Pod fails</dd>
      <dt><code>pid.available</code></dt><dd>eviction signal, a safety net, not a cap</dd>
    </dl>
  </section>
</div>
