---
title: "Device plugins"
order: 1
level: dra
summary: "The original way to hand GPUs and other hardware to Pods: a plugin on each node, integer counts, and no sharing."
topics: ["device plugin", "extended resource", "Allocate", "PodResources"]
takeaways:
  - "A device plugin, usually a DaemonSet, tells the kubelet which devices exist; Pods claim them as an extended resource in `limits`."
  - "Counts are whole numbers with no overcommit and no sharing, so write the limit alone and each container asks for its own."
  - "The plugin must serve on a socket under `/var/lib/kubelet/device-plugins/` before `Register`, and register again if it vanishes."
  - "A bad device lowers allocatable while capacity stays the same, and running Pods keep the device."
  - "Plugins give only a count, so you cannot ask for a GPU with 40 GB or share a device."
---

## Hardware the kubelet does not know

CPU and memory are easy: the kubelet reads them from the operating system and reports them on the Node. A GPU, an InfiniBand adapter or an FPGA is different. It needs a vendor driver, a device file, sometimes a reset before each use. Kubernetes core cannot carry that vendor code, so it offers a plug-in point instead: the **device plugin framework**. It is stable since v1.26.

A vendor ships a small program, the **device plugin**, usually as a DaemonSet, so one copy runs on every node that has the hardware. The plugin tells the kubelet what devices exist. The kubelet then advertises them on the Node like any other resource, and Pods ask for them in `resources.limits`.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="Two rows. Setup, top row: the device plugin registers with the kubelet and sends its device list, then the kubelet reports the device count in the node status. Start of a Pod, bottom row: the Pod asks for the resource in its limits, the scheduler picks a node with enough free devices, the kubelet on that node calls Allocate, and the plugin answers with device files, environment variables and mounts for the container.">
    <defs><marker id="dp1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="14">setup, once per node</text>
    <path class="edge" d="M180 60H298" marker-end="url(#dp1-head)" />
    <path class="edge" d="M460 60H558" marker-end="url(#dp1-head)" />
    <text class="edge-label" x="239" y="50">register</text>
    <text class="edge-label" x="509" y="50">report</text>
    <g class="node node--proc"><rect x="10" y="35" width="170" height="50" rx="8" /><text x="95" y="53">device plugin</text><text x="95" y="71">(DaemonSet)</text></g>
    <g class="node node--call"><rect x="300" y="35" width="160" height="50" rx="8" /><text x="380" y="60">kubelet</text></g>
    <g class="node node--ok"><rect x="560" y="35" width="190" height="50" rx="8" /><text x="655" y="53">Node status</text><text x="655" y="71">2 foo available</text></g>
    <text class="edge-label" x="380" y="118">when a Pod starts</text>
    <path class="edge" d="M150 155H193" marker-end="url(#dp1-head)" />
    <path class="edge" d="M355 155H398" marker-end="url(#dp1-head)" />
    <path class="edge" d="M550 155H593" marker-end="url(#dp1-head)" />
    <g class="node node--proc"><rect x="10" y="130" width="140" height="50" rx="8" /><text x="80" y="148">1 Pod</text><text x="80" y="166">limits foo: 1</text></g>
    <g class="node node--call"><rect x="195" y="130" width="160" height="50" rx="8" /><text x="275" y="148">2 scheduler</text><text x="275" y="166">picks a node</text></g>
    <g class="node node--call"><rect x="400" y="130" width="150" height="50" rx="8" /><text x="475" y="148">3 kubelet</text><text x="475" y="166">calls Allocate</text></g>
    <g class="node node--muted"><rect x="595" y="130" width="155" height="50" rx="8" /><text x="672" y="148">4 plugin</text><text x="672" y="166">devices, env</text></g>
  </svg>
  <figcaption>The plugin never talks to the API server: the kubelet is its only partner</figcaption>
</figure>

## Asking for a device

A device is an **extended resource**: a resource name with a domain in front, such as `nvidia.com/gpu` or `example.com/gpu`. Pods ask for it in the container's `resources` block, in the same place as CPU and memory.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: classifier
spec:
  containers:
    - name: model
      image: busybox:1.37
      command: ["sleep", "3600"]
      resources:
        limits:
          example.com/gpu: 2
```

The scheduler treats this like any other resource: the Pod fits only on a node whose free count of `example.com/gpu` is at least 2. The rules are stricter than for CPU:

| Rule | What it means |
|---|---|
| Whole numbers only | `example.com/gpu: 0.5` is invalid; there is no half a device |
| No overcommit | the sum over all Pods can never pass what the node advertises, so setting only the limit is enough (a request, if you write one, must equal the limit) |
| No sharing | a device given to one container is not visible to any other container, even in the same Pod |
| Per container | every container that needs a device must ask for it itself |

> **Note:** The extended resource name is just a label. Kubernetes does not know what a `gpu` is. It counts units, and the plugin gives meaning to them.

## How the plugin talks to the kubelet

The kubelet runs a gRPC service called `Registration`. A plugin follows this order:

1. Do any vendor setup, so the devices are in a usable state.
2. Start its own gRPC server on a Unix socket under `/var/lib/kubelet/device-plugins/`. That path is fixed in the kubelet and does not follow the kubelet's `--root-dir`.
3. Call `Register` on the kubelet socket `kubelet.sock` in the same directory, sending its socket name, the plugin API version it was built for and the resource name, for example `example.com/gpu`.
4. Stay in serving mode: watch device health and answer `Allocate`.

> **Note:** The order matters. A plugin must already be serving before it registers, or the registration fails.

The kubelet calls these methods on the plugin:

| Call | Purpose |
|---|---|
| `GetDevicePluginOptions` | tells the kubelet which optional calls the plugin supports; always called first |
| `ListAndWatch` | a stream of the device list; a new message arrives whenever a device appears, disappears or changes health |
| `Allocate` | called when a container is created; the answer carries annotations, device nodes, environment variables, mounts and fully qualified CDI device names for the container runtime |
| `GetPreferredAllocation` | optional hint: which devices to prefer among the free ones |
| `PreStartContainer` | optional hook before each container start, for example to reset a device |

A new kubelet deletes every socket in the plugin directory when it starts. A plugin must notice that its socket vanished and register again. A DaemonSet is the usual way to deploy: Kubernetes places the plugin on nodes, restarts it and rolls upgrades. The pod needs a privileged security context and the plugin directory mounted as a volume, because that directory is only writable by root.

The device plugin API has its own version, separate from Kubernetes releases. Plugin authors are told to support several versions at once, and when you upgrade nodes you should upgrade plugins first so that both sides still understand each other.

## When a device fails

A plugin reports a bad device through `ListAndWatch`. The kubelet lowers the node's **allocatable** count for that resource, so no new Pod is placed on the broken device. The **capacity** stays the same. Pods that already use the device keep it. The application inside usually starts failing: a Pod with `restartPolicy: Always` crash-loops, other Pods end in phase `Failed`.

Since v1.36 the `ResourceHealthStatus` feature is beta and on by default. The kubelet then fills `allocatedResourcesStatus` in each container's status with the health of every device that container holds, with an optional human-readable `message` (for example an over-temperature event). Before it existed you had to join the node's PodResources data with Pods by hand.

## Looking at what is in use

The kubelet serves a gRPC API called **PodResources** on `pod-resources/kubelet.sock` in its root directory (normally `/var/lib/kubelet/pod-resources/kubelet.sock`). Monitoring agents use it to link a device to the Pod and container holding it.

| Endpoint | Returns | Stage |
|---|---|---|
| `List` | per Pod and container: device IDs, exclusive CPUs, memory and hugepages, NUMA nodes; also DRA claims | stable |
| `GetAllocatableResources` | everything that could be allocated on the node, not what is free | stable since v1.28 |
| `Get` | the same data as `List`, for one named Pod | beta since v1.34 |

`List` and `Get` include resources that DRA allocated, and that has been on by default since v1.34. A monitoring DaemonSet should mount the whole `pod-resources` directory, not the socket file. After a kubelet restart the socket is a new file, and a bind-mounted old one goes stale.

If a device also has a NUMA node, the plugin can send that as `TopologyInfo` and the Topology Manager (stable since v1.27) can use it to keep CPU and device on the same node. The Node resources section covers the managers.

## Where device plugins stop

Device plugins work, and many clusters run them today. Their limits are the reason a second design exists:

- The Pod can only ask for a **count**. It cannot say "a GPU with 40 GB of memory" or "two devices on the same PCIe switch".
- A device belongs to one container. There is no sharing, except what a vendor invents behind one resource name.
- Configuration is per node: the plugin decides how a device looks, not the workload.
- All devices of a resource name look the same to the scheduler.

The rest of this section is about **dynamic resource allocation**, which fixes these points.

> **Key idea:** A device plugin advertises a counted extended resource through the kubelet, and Pods claim whole units in `resources.limits`; it is simple and stable, but it cannot filter by device properties or share a device.
