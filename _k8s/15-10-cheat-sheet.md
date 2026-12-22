---
title: "Cheat sheet"
order: 10
level: persistent-storage
summary: "Section 15 on one page: PVs, claims, access modes, reclaim policies, StorageClasses, binding modes and resizing."
topics: ["cheat sheet"]
---

## Persistent volumes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-01-claims-and-volumes.md %}">Claims & volumes</a></h3>
    <dl>
      <dt>PV</dt><dd>real storage, cluster-wide, own lifecycle</dd>
      <dt>PVC</dt><dd>a namespaced request: size, modes, class</dd>
      <dt>StorageClass</dt><dd>how to create volumes on demand</dd>
      <dt>In a Pod</dt><dd><code>volumes[].persistentVolumeClaim.claimName</code>, same namespace</dd>
      <dt>Ship</dt><dd>claims with the app, never PVs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-02-static-volumes.md %}">Static volumes</a></h3>
    <dl>
      <dt><code>capacity.storage</code></dt><dd>size of the volume</dd>
      <dt><code>nfs</code> / <code>csi</code> / <code>local</code></dt><dd>the source; <code>hostPath</code> only for one-node tests</dd>
      <dt><code>nodeAffinity</code></dt><dd>required for <code>local</code> volumes</dd>
      <dt><code>mountOptions</code></dt><dd>not validated; wrong ones fail the mount</dd>
      <dt>Removed types</dt><dd>EBS, Azure, GCE, vSphere, Portworx: use CSI</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-03-binding.md %}">Binding</a></h3>
    <dl>
      <dt>Match on</dt><dd>class, access modes, size (at least), volume mode, selector</dd>
      <dt>No match</dt><dd>claim stays <code>Pending</code> until a volume fits</dd>
      <dt><code>volumeName</code></dt><dd>claim names its volume</dd>
      <dt><code>claimRef</code></dt><dd>volume reserved for one claim</dd>
      <dt>PV phases</dt><dd>Available, Bound, Released, Failed</dd>
      <dt>Selector</dt><dd>a claim with one is never provisioned</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-04-access-modes.md %}">Access modes</a></h3>
    <dl>
      <dt>RWO</dt><dd>one node (many Pods on it)</dd>
      <dt>ROX / RWX</dt><dd>many nodes, read-only / read-write</dd>
      <dt>RWOP</dt><dd>exactly one Pod, CSI only</dd>
      <dt>Not enforcement</dt><dd>modes match claims, the storage enforces</dd>
      <dt><code>volumeMode: Block</code></dt><dd>raw device via <code>volumeDevices</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-05-reclaiming.md %}">Reclaiming</a></h3>
    <dl>
      <dt><code>Delete</code></dt><dd>PV and disk removed with the claim; dynamic default</dd>
      <dt><code>Retain</code></dt><dd>PV and data kept, phase <code>Released</code></dd>
      <dt>Reuse a PV</dt><dd>clear <code>claimRef</code> to make it <code>Available</code></dd>
      <dt>Protection</dt><dd><code>pvc-protection</code> and <code>pv-protection</code> finalizers</dd>
      <dt>Unused claims</dt><dd><code>Unused</code> condition, beta since v1.37</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-06-storageclasses.md %}">StorageClasses</a></h3>
    <dl>
      <dt>Fields</dt><dd><code>provisioner</code>, <code>parameters</code>, <code>reclaimPolicy</code>, <code>volumeBindingMode</code></dd>
      <dt>Immutable</dt><dd>all four of those after creation</dd>
      <dt>Claim class</dt><dd>name = that class, <code>""</code> = none, missing = default</dd>
      <dt>Default</dt><dd>annotation <code>storageclass.kubernetes.io/is-default-class</code></dd>
      <dt>Several defaults</dt><dd>the newest wins</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-07-dynamic-provisioning.md %}">Provisioning</a></h3>
    <dl>
      <dt>Flow</dt><dd>claim, provisioner, disk, PV, bound</dd>
      <dt>Needs</dt><dd>a class with a running provisioner</dd>
      <dt>Debug</dt><dd><code>kubectl describe pvc</code>, then the events</dd>
      <dt>Pending causes</dt><dd>no class, no driver, <code>""</code>, selector, waiting for a Pod</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-08-late-binding.md %}">Late binding</a></h3>
    <dl>
      <dt><code>Immediate</code></dt><dd>default; volume made at claim time</dd>
      <dt><code>WaitForFirstConsumer</code></dt><dd>volume made after the Pod is scheduled</dd>
      <dt>Use it for</dt><dd>zonal disks and <code>local</code> volumes</dd>
      <dt>Trap</dt><dd><code>nodeName</code> skips the scheduler: use a hostname node selector</dd>
      <dt><code>allowedTopologies</code></dt><dd>limit zones, key set by the driver</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/15-09-expansion.md %}">Growing volumes</a></h3>
    <dl>
      <dt>Needs</dt><dd><code>allowVolumeExpansion: true</code> on the class</dd>
      <dt>Do</dt><dd>raise <code>resources.requests.storage</code> on the PVC</dd>
      <dt>Never</dt><dd>shrink, or edit the PV size</dd>
      <dt>File system</dt><dd>XFS, ext3, ext4; grows while a Pod uses it</dd>
      <dt>Stuck resize</dt><dd>request a smaller size, still above current capacity</dd>
    </dl>
  </section>
</div>
