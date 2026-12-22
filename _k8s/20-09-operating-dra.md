---
title: "Operating DRA"
order: 9
level: dra
summary: "Where to see device state, who may write which status, how to keep the drivers healthy and which metrics tell you the control plane is struggling."
topics: ["device health", "ResourcePoolStatusRequest", "RBAC", "metrics"]
takeaways:
  - "Device state is spread out: PodResources shows who holds what, claim `status.devices` has driver data, Pods show health."
  - "A `ResourcePoolStatusRequest` (alpha) answers how many devices a pool has, allocated, available or unavailable."
  - "Claim status writes need RBAC on `resourceclaims/binding` (scheduler) or `resourceclaims/driver` (drivers, by driver name)."
  - "Use the driver gRPC health socket as the liveness probe and drain the driver last, or devices cannot be unprepared."
  - "Watch the claim controller queue (`name=\"resource_claim\"`) and the kubelet `dra_operations_duration_seconds`."
---

## Where to look

DRA keeps device state in several places. Each answers a different question.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 215" role="img" aria-label="Three ways device state reaches you. Top: the DRA driver reports health to the kubelet over gRPC, and the kubelet writes device health into the container status of the Pod. Middle: the driver updates the status.devices field of the ResourceClaim. Bottom: a monitoring agent calls the kubelet's PodResources API.">
    <defs><marker id="od9-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 40H258" marker-end="url(#od9-head)" />
    <path class="edge" d="M410 40H508" marker-end="url(#od9-head)" />
    <path class="edge" d="M160 110H258" marker-end="url(#od9-head)" />
    <path class="edge" d="M160 180H258" marker-end="url(#od9-head)" />
    <text class="edge-label" x="209" y="30">health</text>
    <text class="edge-label" x="459" y="30">writes</text>
    <text class="edge-label" x="209" y="100">updates</text>
    <text class="edge-label" x="209" y="170">asks</text>
    <g class="node node--call"><rect x="10" y="15" width="150" height="50" rx="8" /><text x="85" y="40">DRA driver</text></g>
    <g class="node node--call"><rect x="260" y="15" width="150" height="50" rx="8" /><text x="335" y="40">kubelet</text></g>
    <g class="node node--ok"><rect x="510" y="15" width="240" height="50" rx="8" /><text x="630" y="33">container status</text><text x="630" y="51">device health</text></g>
    <g class="node node--call"><rect x="10" y="85" width="150" height="50" rx="8" /><text x="85" y="110">DRA driver</text></g>
    <g class="node node--ok"><rect x="260" y="85" width="240" height="50" rx="8" /><text x="380" y="103">ResourceClaim</text><text x="380" y="121">status.devices</text></g>
    <g class="node node--muted"><rect x="10" y="155" width="150" height="50" rx="8" /><text x="85" y="173">monitoring</text><text x="85" y="191">agent</text></g>
    <g class="node node--call"><rect x="260" y="155" width="240" height="50" rx="8" /><text x="380" y="173">kubelet</text><text x="380" y="191">PodResources API</text></g>
  </svg>
  <figcaption>Health goes through the kubelet, device details go straight to the claim, and usage is read from the kubelet</figcaption>
</figure>

| Question | Source | Stage in v1.38 |
|---|---|---|
| Which Pod holds which device? | the kubelet's PodResources API (`List`, `Get`) shows DRA claims with class, claim and CDI device names | stable |
| What does the driver say about my allocated device (IP addresses, MAC, conditions)? | `status.devices` of the ResourceClaim | stable since v1.37 |
| Is my device healthy? | `allocatedResourcesStatus` in each container's status | beta since v1.36, on by default |
| How many devices are free in a pool? | `ResourcePoolStatusRequest` | alpha since v1.36, off by default |
| Which model or address is this container using? | JSON files inside the container | beta since v1.37 |

### Claim device status

A driver can attach information to every device it allocated, under `status.devices[]` of the claim: standard conditions (a `Ready` condition when the device is configured as the class and claim asked), free-form driver `data` of up to 10 Ki, and for network devices `networkData` with the interface name, IP addresses and hardware address. The driver can only add an entry for a device that is allocated, and when a device is deallocated its entry disappears. How accurate it is depends on the driver, so do not treat it as the only truth about a device.

### Device health

When the driver implements the `DRAResourceHealth` gRPC service, it tells the kubelet when a device goes bad or recovers, and the kubelet writes that into `allocatedResourcesStatus` of the container, with an optional message. If the kubelet hears nothing from a driver for 30 seconds (a driver may choose its own timeout per device with `health_check_timeout_seconds`), the health becomes `Unknown`. The status is not updated once the Pod has ended, so read it while a failing Pod is still around.

### Pool status

`ResourcePoolStatusRequest` is a one-shot question with an answer: how many devices does a driver's pools have, and how many are allocated, available or unavailable (tainted but not allocated)? It is alpha and the API version is `v1alpha3`.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 105" role="img" aria-label="Four steps. You create a ResourcePoolStatusRequest with a driver name. A controller in kube-controller-manager counts the devices, waiting up to 15 seconds if a pool is still being published. The request gets a Complete or Failed condition. You read the status and delete the request, which is otherwise removed after one hour.">
    <defs><marker id="od9b-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 50H208" marker-end="url(#od9b-head)" />
    <path class="edge" d="M363 50H406" marker-end="url(#od9b-head)" />
    <path class="edge" d="M561 50H604" marker-end="url(#od9b-head)" />
    <g class="node node--proc"><rect x="10" y="25" width="155" height="50" rx="8" /><text x="87" y="43">1 create</text><text x="87" y="61">the request</text></g>
    <g class="node node--call"><rect x="210" y="25" width="153" height="50" rx="8" /><text x="286" y="43">2 controller</text><text x="286" y="61">counts devices</text></g>
    <g class="node node--ok"><rect x="408" y="25" width="153" height="50" rx="8" /><text x="484" y="43">3 condition</text><text x="484" y="61">Complete</text></g>
    <g class="node node--muted"><rect x="606" y="25" width="144" height="50" rx="8" /><text x="678" y="43">4 read, then</text><text x="678" y="61">delete</text></g>
  </svg>
  <figcaption>The answer is a snapshot: to see newer numbers, create a new request</figcaption>
</figure>

```yaml
apiVersion: resource.k8s.io/v1alpha3
kind: ResourcePoolStatusRequest
metadata:
  name: check-gpus
spec:
  driver: gpu.example.com
```

Wait for it and read it:

```
kubectl wait --for=condition=Complete resourcepoolstatusrequest/check-gpus --timeout=30s
kubectl get resourcepoolstatusrequest/check-gpus -o yaml
```

The status has `poolCount` and a `pools` list. Each pool shows `totalDevices`, `allocatedDevices`, `availableDevices` (total minus allocated minus unavailable) and `unavailableDevices`, plus its generation, slice count and node. A pool with a `validationError` is not fully published. The controller waits up to 15 seconds for an incomplete pool before it answers. Completed requests are removed after one hour, and requests that never finish after 24 hours. No default ClusterRole may create these objects.

Two extra views exist for special pools: `shareableSummary` totals the capacity consumed in pools with shareable devices, and `partitionSummary` (alpha since v1.37, `DRAPartitionableDevicesType`) tells how many more devices of each partition type could still be allocated, grouped by a string attribute named in the slice's `partitionTypeAttribute`.

### Metadata inside the container

An application sometimes needs to know the PCI address or UUID of the device it got. Drivers can write device metadata as JSON files into the container, so the app needs no API access. It is beta since v1.37. It is a driver-side feature with no Kubernetes gate: the driver must switch it on in its deployment settings.

| Claim comes from | File path under `/var/run/kubernetes.io/dra-device-attributes` |
|---|---|
| an existing ResourceClaim | `resourceclaims/<claim>/<request>/<driver>-metadata.json` |
| a ResourceClaimTemplate | `resourceclaimtemplates/<pod claim name>/<request>/<driver>-metadata.json` |

A file holds `DeviceMetadata` objects with the claim's identity, the requests and the devices with their driver, pool, name and attributes, and network data for network devices. Its `metadata.generation` starts at 1 and rises with every update, so a reader can tell that something changed. The files are mounted read-only through CDI, and only into containers that actually ask for the device.

## Who may write what

Plain RBAC rules govern the DRA kinds. The usual split is:

| Kinds | Who |
|---|---|
| DeviceClass, ResourceSlice, DeviceTaintRule | cluster admins and the drivers only |
| ResourceClaim, ResourceClaimTemplate (namespaced) | the people who deploy workloads |

Writes to a claim's **status** are checked more strictly (beta since v1.36, on by default). Besides `update` on `resourceclaims/status`, the caller also needs rights on a synthetic subresource that matches the fields it changes:

| Subresource | Allows changing | Typical caller | Verbs |
|---|---|---|---|
| `resourceclaims/binding` | `status.allocation`, `status.reservedFor` | kube-scheduler, allocation controllers | `update`, `patch` |
| `resourceclaims/driver` | `status.devices` | the DRA drivers, per driver | node-aware: `associated-node:<verb>` for a driver on a node, `arbitrary-node:<verb>` for a controller that updates claims from anywhere |

The `resourceNames` of the rule hold the driver name, so a driver can touch only its own devices:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: gpu-driver-status
rules:
  - apiGroups: ["resource.k8s.io"]
    resources: ["resourceclaims/status"]
    verbs: ["get", "patch", "update"]
  - apiGroups: ["resource.k8s.io"]
    resources: ["resourceclaims/driver"]
    verbs: ["associated-node:patch", "associated-node:update"]
    resourceNames: ["gpu.example.com"]
```

With `associated-node`, the API server also checks that the caller is associated with the node of the device, so a driver on one node cannot rewrite the status of devices on another. The RBAC section of the [Container & Kubernetes Security course]({{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %}) explains roles and bindings.

## Keeping drivers healthy

DRA drivers are third-party programs, usually a DaemonSet on the nodes with the hardware. They are in the path of every Pod start and stop, so treat them like part of the node:

- **Prefer seamless upgrades.** A driver built with the standard kubelet plugin library can run two versions side by side for a short time, which needs a kubelet of v1.33 or later. Without it, during a driver upgrade Pods cannot start unless their claims were already prepared, cleanup after the last Pod of a claim waits (the Pod is not marked terminated, and the device cannot be reused), and running Pods keep running.
- **Use the health check.** Drivers usually expose a gRPC health socket. Make it the liveness probe of the DaemonSet, so a stuck driver restarts and scheduling delays stay short.
- **Drain the driver last.** The driver must unprepare devices when their Pods end. If you drain the driver pod before the Pods that hold claims, those devices cannot be cleaned up. A custom drain procedure should check that no allocated or reserved claims remain on the node first.

## What to measure

For Pods that use claims, the scheduler and the claim controller do more work and make more API calls than for ordinary Pods. If scale grows, tune the clients: low QPS and burst limits on kube-scheduler can leave a Pod waiting to bind after the node is already chosen, and on kube-controller-manager they slow claim creation. In a test with 100 nodes, 720 long-lived Pods and a churn of 80 Pods, a kube-controller-manager limit of 75 QPS with burst 150 kept start-up times at the level of Pods without DRA. Treat it as a starting point and measure your own cluster.

| Component | Metric | What it tells you |
|---|---|---|
| claim controller | `workqueue_adds_total`, `workqueue_depth`, `workqueue_work_duration_seconds` with `name="resource_claim"` | how fast claims are queued, backlog, and time per item |
| kube-scheduler | `scheduler_pod_scheduling_sli_duration_seconds`, `scheduler_scheduling_algorithm_duration_seconds` | end-to-end and algorithm latency, for all Pods, not only DRA ones |
| kubelet | `dra_operations_duration_seconds` with `operation_name` set to `PrepareResources` or `UnprepareResources` | time the node spends waiting for the driver |
| driver | `dra_grpc_operations_duration_seconds` | the same calls seen from inside the driver library |

Reading the claim controller:

| Add rate | Queue depth | Work duration | Meaning |
|---|---|---|---|
| low | high | high | the controller is slow: raise client QPS and burst, or give it CPU and memory |
| high | high | fine | the controller keeps up per item but concurrency is fixed in the code: lower the Pod creation rate |

> **Key idea:** Device state is spread over the Pod status, the claim status, PodResources and pool status requests; keep drivers upgradable and drained last, give status writers least-privilege RBAC, and watch the claim controller queue and the kubelet prepare latency.
