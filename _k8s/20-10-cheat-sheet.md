---
title: "Cheat sheet"
order: 10
level: dra
summary: "Device plugins, the DRA kinds, requests and CEL, slices, sharing, extended resources, taints and operations on one page."
topics: ["DeviceClass", "ResourceClaim", "ResourceSlice", "DeviceTaintRule"]
---

## Dynamic resource allocation on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-01-device-plugins.md %}">Device plugins</a></h3>
    <dl>
      <dt>request</dt><dd><code>resources.limits: example.com/gpu: 2</code>, whole numbers only</dd>
      <dt>rules</dt><dd>no overcommit, no sharing between containers, request must equal limit</dd>
      <dt>plugin socket</dt><dd><code>/var/lib/kubelet/device-plugins/</code>; serve first, then <code>Register</code></dd>
      <dt>calls</dt><dd><code>ListAndWatch</code>, <code>Allocate</code>, optional <code>GetPreferredAllocation</code>, <code>PreStartContainer</code></dd>
      <dt>bad device</dt><dd>allocatable drops, capacity stays; health in <code>allocatedResourcesStatus</code></dd>
      <dt>PodResources</dt><dd><code>List</code>, <code>Get</code>, <code>GetAllocatableResources</code>; mount the directory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-02-claims-and-classes.md %}">Claims & classes</a></h3>
    <dl>
      <dt>API group</dt><dd><code>resource.k8s.io/v1</code>, stable since v1.34</dd>
      <dt>DeviceClass</dt><dd>category and CEL filter, made by admins or drivers</dd>
      <dt>ResourceClaim</dt><dd>a request you create; Pods sharing it share the device</dd>
      <dt>ResourceClaimTemplate</dt><dd>one claim per Pod, deleted with the Pod</dd>
      <dt>ResourceSlice</dt><dd>the driver's device inventory</dd>
      <dt>in the Pod</dt><dd><code>spec.resourceClaims[]</code> plus <code>resources.claims[].name</code> in the container</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-03-allocation-flow.md %}">Allocation flow</a></h3>
    <dl>
      <dt>order</dt><dd>claim, scheduler filters slices, <code>status.allocation</code>, bind, kubelet prepares</dd>
      <dt>choice</dt><dd>first fit, by pool and slice name order</dd>
      <dt><code>reservedFor</code></dt><dd>who may use the claim; at most 256</dd>
      <dt><code>spec.nodeName</code></dt><dd>skips the scheduler; use a hostname <code>nodeSelector</code> instead</dd>
      <dt>binding conditions</dt><dd>PreBind waits (600 s default) for external readiness; stable v1.38</dd>
      <dt>preemption</dt><dd>off by default; alpha <code>DRAPreemption</code> since v1.38</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-04-requests.md %}">Requests & CEL</a></h3>
    <dl>
      <dt><code>exactly</code></dt><dd><code>deviceClassName</code>, <code>selectors</code>, <code>count</code>, <code>allocationMode</code></dd>
      <dt>CEL input</dt><dd><code>device.driver</code>, <code>.attributes["dom"].x</code>, <code>.capacity["dom"].x</code></dd>
      <dt>CEL error</dt><dd>aborts allocation: guard with <code>has()</code></dd>
      <dt>constraints</dt><dd><code>matchAttribute</code> same value, <code>distinctAttribute</code> all different</dd>
      <dt><code>firstAvailable</code></dt><dd>ranked alternatives; stable v1.36</dd>
      <dt><code>adminAccess</code></dt><dd>namespace label <code>resource.kubernetes.io/admin-access: "true"</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-05-slices-and-pools.md %}">Slices & pools</a></h3>
    <dl>
      <dt>slice</dt><dd><code>driver</code>, <code>pool</code>, one node-access field, <code>devices[]</code></dd>
      <dt>pool</dt><dd><code>name</code>, <code>generation</code>, <code>resourceSliceCount</code></dd>
      <dt>node access</dt><dd><code>nodeName</code>, <code>nodeSelector</code>, <code>allNodes</code>, <code>perDeviceNodeSelection</code></dd>
      <dt>device</dt><dd>name, <code>attributes</code> (string, int, bool, version), <code>capacity</code></dd>
      <dt>limits</dt><dd>128 devices per slice, 64 with taints or counters</dd>
      <dt><code>skipNodeOperations</code></dt><dd>no node driver needed; beta, on by default in v1.38</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-06-sharing-devices.md %}">Sharing devices</a></h3>
    <dl>
      <dt>consumable capacity</dt><dd><code>allowMultipleAllocations</code> and <code>capacity.requests</code>; stable v1.38</dd>
      <dt><code>requestPolicy</code></dt><dd><code>default</code>, <code>validRange</code> min, max, step; rounds up</dd>
      <dt>partitions</dt><dd><code>sharedCounters</code> in one slice, <code>consumesCounters</code> in the devices</dd>
      <dt>compatibility groups</dt><dd>alpha; devices need a common group to co-allocate</dd>
      <dt>shared consumable</dt><dd>alpha; <code>valueFrom.capacityName</code> and <code>consumedCounters</code></dd>
      <dt>PodGroup claims</dt><dd>beta, off by default; beyond 256 consumers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-07-extended-resources.md %}">Extended resources</a></h3>
    <dl>
      <dt>bridge</dt><dd><code>extendedResourceName</code> on a DeviceClass; stable v1.37</dd>
      <dt>any class</dt><dd><code>deviceclass.resource.kubernetes.io/&lt;class&gt;: N</code></dd>
      <dt>result</dt><dd>a generated claim, listed in <code>status.extendedResourceClaimStatus</code></dd>
      <dt>capacity</dt><dd><code>extendedResourceRequest</code>; alpha v1.38</dd>
      <dt>host footprint</dt><dd><code>nodeAllocatableResources</code>: <code>mapping</code> or <code>overhead</code>; beta v1.38</dd>
      <dt>hand-over</dt><dd><code>status.extraNodeAllocatableResources</code> on the Pod</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-08-device-taints.md %}">Device taints</a></h3>
    <dl>
      <dt>effects</dt><dd><code>NoSchedule</code>, <code>NoExecute</code> (evicts), <code>None</code> (dry run)</dd>
      <dt>toleration</dt><dd>on the request: <code>key</code>, <code>operator</code>, <code>effect</code>, <code>tolerationSeconds</code></dd>
      <dt>by driver</dt><dd><code>taints</code> on a device in the slice</dd>
      <dt>by admin</dt><dd><code>DeviceTaintRule</code> with <code>deviceSelector</code> and <code>taint</code></dd>
      <dt>selector</dt><dd>none taints nothing; use <code>all: true</code> for everything</dd>
      <dt>watch</dt><dd>condition <code>EvictionInProgress</code>; status message counts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/20-09-operating-dra.md %}">Operating DRA</a></h3>
    <dl>
      <dt>claim device status</dt><dd><code>status.devices[]</code>, written by the driver</dd>
      <dt>health</dt><dd><code>allocatedResourcesStatus</code>; <code>Unknown</code> after 30 s of silence</dd>
      <dt>pool counts</dt><dd><code>ResourcePoolStatusRequest</code>, <code>v1alpha3</code></dd>
      <dt>status RBAC</dt><dd><code>resourceclaims/binding</code>, <code>resourceclaims/driver</code> with <code>associated-node:</code> verbs</dd>
      <dt>drivers</dt><dd>seamless upgrade, liveness probe, drain last</dd>
      <dt>metrics</dt><dd><code>resource_claim</code> workqueue, <code>dra_operations_duration_seconds</code></dd>
    </dl>
  </section>
</div>
