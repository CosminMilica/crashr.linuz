---
title: "Cheat sheet"
order: 7
level: stateful-daemon
summary: "Section 8 on one page: StatefulSet identity, storage, ordering and updates, and DaemonSet spec, updates and placement."
topics: ["cheat sheet"]
---

## StatefulSets & DaemonSets on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/08-01-stable-identity.md %}">Stable identity</a></h3>
    <dl>
      <dt>Pod name</dt><dd><code>name-0</code> to <code>name-N-1</code>, kept when rebuilt</dd>
      <dt><code>serviceName</code></dt><dd>a headless Service (<code>clusterIP: None</code>) you create first</dd>
      <dt>Pod DNS</dt><dd><code>pod.service.namespace.svc.cluster.local</code></dd>
      <dt><code>spec.ordinals.start</code></dt><dd>first ordinal, default 0</dd>
      <dt>Labels</dt><dd><code>statefulset.kubernetes.io/pod-name</code>, <code>apps.kubernetes.io/pod-index</code></dd>
      <dt>Not included</dt><dd>data replication: the app does that</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/08-02-own-storage.md %}">Own storage</a></h3>
    <dl>
      <dt><code>volumeClaimTemplates</code></dt><dd>one PVC per Pod, per template</dd>
      <dt>Claim name</dt><dd><code>template-name-ordinal</code>, e.g. <code>data-queue-0</code></dd>
      <dt>Default</dt><dd>claims are kept on Pod delete, scale-down and set delete</dd>
      <dt><code>whenDeleted</code></dt><dd><code>Retain</code> or <code>Delete</code></dd>
      <dt><code>whenScaled</code></dt><dd><code>Retain</code> or <code>Delete</code></dd>
      <dt>Node failure</dt><dd>the claim is always kept and reattached</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/08-03-order-and-scale.md %}">Order &amp; scale</a></h3>
    <dl>
      <dt><code>OrderedReady</code></dt><dd>default: up 0 to N-1, down N-1 to 0, each waits</dd>
      <dt><code>Parallel</code></dt><dd>all at once, no waiting</dd>
      <dt><code>kubectl scale statefulset x --replicas=5</code></dt><dd>a later <code>apply</code> resets it</dd>
      <dt>With an HPA</dt><dd>leave <code>replicas</code> out of the manifest</dd>
      <dt>Grace period</dt><dd>never 0</dd>
      <dt>Before delete</dt><dd>scale to 0 for an ordered stop</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/08-04-updating.md %}">Updating</a></h3>
    <dl>
      <dt><code>RollingUpdate</code></dt><dd>default; highest ordinal first, one at a time</dd>
      <dt><code>partition: n</code></dt><dd>only ordinals &gt;= n are updated</dd>
      <dt><code>maxUnavailable</code></dt><dd>beta, default 1, never 0</dd>
      <dt><code>OnDelete</code></dt><dd>Pods update when you delete them</dd>
      <dt><code>Recreate</code></dt><dd>beta in v1.38: delete all, then create</dd>
      <dt>Stuck rollout</dt><dd>revert the template and delete the broken Pods</dd>
      <dt>Rollback</dt><dd><code>kubectl rollout undo statefulset/x --to-revision=3</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/08-05-daemonsets.md %}">DaemonSets</a></h3>
    <dl>
      <dt>What</dt><dd>one Pod per matching node, no <code>replicas</code></dd>
      <dt>Selector</dt><dd>must match template labels; immutable</dd>
      <dt><code>restartPolicy</code></dt><dd>only <code>Always</code></dd>
      <dt><code>maxUnavailable</code> / <code>maxSurge</code></dt><dd>defaults 1 / 0, not both 0</dd>
      <dt><code>OnDelete</code></dt><dd>replace a Pod only when deleted</dd>
      <dt><code>--cascade=orphan</code></dt><dd>delete the set, keep the Pods</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/08-06-node-placement.md %}">Node placement</a></h3>
    <dl>
      <dt>Limit nodes</dt><dd><code>nodeSelector</code> or <code>nodeAffinity</code> in the template</dd>
      <dt>How it lands</dt><dd>controller pins node affinity, scheduler binds</dd>
      <dt>Important daemon</dt><dd>set <code>priorityClassName</code></dd>
      <dt>Auto tolerations</dt><dd>not-ready, unreachable, pressure, unschedulable</dd>
      <dt>Reaching it</dt><dd>push, hostPort, headless Service, Service</dd>
      <dt>Rule of thumb</dt><dd>replicas: Deployment; names and disks: StatefulSet; per node: DaemonSet</dd>
    </dl>
  </section>
</div>
