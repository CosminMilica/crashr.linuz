---
title: "Cheat sheet"
order: 9
level: storage-ops
summary: "Section 16 on one page: snapshots, restore and clone, populators, attribute classes, capacity, node limits and volume health."
topics: ["cheat sheet"]
---

## Storage operations on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-01-snapshots.md %}">Snapshots</a></h3>
    <dl>
      <dt><code>VolumeSnapshot</code></dt><dd>your request; namespaced, source is a PVC</dd>
      <dt><code>VolumeSnapshotContent</code></dt><dd>the cluster's record; bound 1:1</dd>
      <dt>CRDs</dt><dd>not core: CRDs, snapshot controller and CSI driver support needed</dd>
      <dt><code>status.readyToUse</code></dt><dd>true when the snapshot is usable</dd>
      <dt>snapshot vs backup</dt><dd>same backend, so not a backup</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-02-snapshot-classes.md %}">Snapshot classes</a></h3>
    <dl>
      <dt><code>driver</code></dt><dd>required, the CSI driver</dd>
      <dt><code>deletionPolicy</code></dt><dd><code>Delete</code> removes the backend copy, <code>Retain</code> keeps it</dd>
      <dt>default class</dt><dd>annotation <code>is-default-class</code>, one per driver</dd>
      <dt>immutable</dt><dd>a class cannot be edited; make a new one</dd>
      <dt>import</dt><dd>write a <code>VolumeSnapshotContent</code> with <code>snapshotHandle</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-03-restore-and-clone.md %}">Restore &amp; clone</a></h3>
    <dl>
      <dt>restore</dt><dd><code>dataSource</code> kind <code>VolumeSnapshot</code>, apiGroup <code>snapshot.storage.k8s.io</code></dd>
      <dt>clone</dt><dd><code>dataSource</code> kind <code>PersistentVolumeClaim</code></dd>
      <dt>clone rules</dt><dd>same namespace, source free, same volume mode, size at least the source</dd>
      <dt>result</dt><dd>an independent volume</dd>
      <dt>mode change</dt><dd>annotation <code>allow-volume-mode-change</code> on the content</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-04-populators.md %}">Populators</a></h3>
    <dl>
      <dt><code>dataSourceRef</code></dt><dd>any custom resource; use it on current clusters</dd>
      <dt><code>dataSource</code></dt><dd>PVC or snapshot only; mirrors <code>dataSourceRef</code></dd>
      <dt>populator</dt><dd>external controller that fills the volume</dd>
      <dt><code>AnyVolumeDataSource</code></dt><dd>stable since v1.33</dd>
      <dt>cross-namespace</dt><dd>alpha, off by default; needs a <code>ReferenceGrant</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-05-attribute-classes.md %}">Attribute classes</a></h3>
    <dl>
      <dt><code>VolumeAttributesClass</code></dt><dd><code>driverName</code> plus <code>parameters</code>, immutable</dd>
      <dt><code>volumeAttributesClassName</code></dt><dd>on the PVC; can change later</dd>
      <dt>stage</dt><dd>stable since v1.34, needs <code>ModifyVolume</code> in the driver</dd>
      <dt><code>modifyVolumeStatus</code></dt><dd><code>Pending</code>, <code>InProgress</code>, <code>Infeasible</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-06-capacity.md %}">Capacity</a></h3>
    <dl>
      <dt><code>CSIStorageCapacity</code></dt><dd>written by the driver, per StorageClass and topology</dd>
      <dt><code>CSIDriver.spec.storageCapacity</code></dt><dd><code>true</code> turns it on</dd>
      <dt>also needed</dt><dd><code>WaitForFirstConsumer</code> and a volume not yet created</dd>
      <dt>stale data</dt><dd>creation fails, node choice resets, scheduler retries</dd>
      <dt><code>kubectl get csistoragecapacities -A</code></dt><dd>list them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-07-node-limits.md %}">Node limits</a></h3>
    <dl>
      <dt><code>CSINode</code></dt><dd><code>allocatable.count</code> per driver, from <code>NodeGetInfo</code></dd>
      <dt><code>nodeAllocatableUpdatePeriodSeconds</code></dt><dd>periodic refresh, minimum 10; stable since v1.36</dd>
      <dt><code>ResourceExhausted</code></dt><dd>refresh now, kubelet fails the Pod</dd>
      <dt><code>preventPodSchedulingIfMissing</code></dt><dd>default <code>false</code>; mind the Cluster Autoscaler</dd>
      <dt><code>CSIControllerGetNodeInfo</code></dt><dd>alpha in v1.38, off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/16-08-volume-health.md %}">Volume health</a></h3>
    <dl>
      <dt>gate</dt><dd><code>CSIVolumeHealth</code>, alpha, off by default</dd>
      <dt>PVC</dt><dd><code>status.healthStatus</code>, from the sidecar</dd>
      <dt>CSINode</dt><dd><code>status.storageHealth</code>, from the kubelet</dd>
      <dt>volume values</dt><dd><code>Inaccessible</code>, <code>DataLoss</code>, <code>Degraded</code></dd>
      <dt>backend values</dt><dd><code>StorageUnreachable</code>, <code>StorageDegraded</code></dd>
      <dt>action</dt><dd>none: Kubernetes only reports</dd>
    </dl>
  </section>
</div>
