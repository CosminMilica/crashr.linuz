---
title: "Node plugins"
order: 7
level: extending
summary: "Plugins that live on nodes: CNI network plugins and what they must provide (loopback, hostPort, bandwidth shaping), plus where CSI drivers and device plugins fit."
topics: ["CNI", "portmap", "bandwidth", "CSI"]
takeaways:
  - "Kubernetes defines the contract for networking, volumes and hardware but ships no implementation; you install plugins per node."
  - "A fresh cluster needs a CNI plugin before Pods have a working network, and the runtime runs the plugin binaries."
  - "CNI plugins are chained: a main plugin first, then helpers like `portmap` for `hostPort` and `bandwidth` for shaping."
  - "Config is read from `/etc/cni/net.d`, binaries from `/opt/cni/bin`; the CNI choice also decides if NetworkPolicy is enforced."
  - "CSI drivers add volume types and replaced FlexVolume, while device plugins register GPUs and similar resources."
---

## Kubernetes does not ship these

The cluster pieces you reach through the API are only half of Kubernetes. The other half is what happens on each node: how a Pod gets a network, how a volume is mounted, how a GPU is handed to a container. Kubernetes defines the contract for these jobs and leaves the implementation to plugins that you install.

| Job | Plugin type | How it is called |
|---|---|---|
| Pod networking | **CNI** plugin | the container runtime runs the plugin binaries |
| Volumes | **CSI** driver | the kubelet and the cluster talk to a driver service over gRPC |
| Special hardware | **device plugin** | the plugin registers with the kubelet over gRPC |

A fresh cluster **must** have a network plugin before it is useful: without one, Pods have no working network.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="The kubelet asks the container runtime to start a Pod. The runtime runs the CNI plugin binaries from the CNI directory, which set up the Pod network. For volumes the kubelet talks to a CSI driver, and for devices it talks to a device plugin. Both are services reached over gRPC.">
    <defs><marker id="np-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="95" width="150" height="60" rx="8" /><text x="85" y="120">kubelet</text><text x="85" y="142">on the node</text></g>
    <g class="node node--proc"><rect x="270" y="20" width="170" height="60" rx="8" /><text x="355" y="45">container</text><text x="355" y="67">runtime</text></g>
    <g class="node node--ok"><rect x="530" y="20" width="180" height="60" rx="8" /><text x="620" y="45">CNI plugin</text><text x="620" y="67">binaries</text></g>
    <g class="node node--muted"><rect x="270" y="110" width="170" height="40" rx="8" /><text x="355" y="135">CSI driver</text></g>
    <g class="node node--muted"><rect x="270" y="180" width="170" height="40" rx="8" /><text x="355" y="205">device plugin</text></g>
    <path class="edge" d="M160 115L268 60" marker-end="url(#np-head)" />
    <path class="edge" d="M442 50H528" marker-end="url(#np-head)" />
    <path class="edge" d="M160 130H268" marker-end="url(#np-head)" />
    <path class="edge" d="M160 145L268 195" marker-end="url(#np-head)" />
    <text class="edge-label" x="460" y="40">runs</text>
    <text class="edge-label" x="185" y="80">CRI</text>
    <text class="edge-label" x="214" y="120">gRPC</text>
    <text class="edge-label" x="175" y="190">gRPC</text>
  </svg>
  <figcaption>The runtime executes CNI binaries; storage and device plugins are services the kubelet talks to</figcaption>
</figure>

## CNI network plugins

The **Container Network Interface** is a small specification for how a runtime asks a program to connect a container to a network. Kubernetes works with CNI plugins to implement its network model (every Pod gets its own IP address and Pods reach each other without NAT; the Cluster architecture section describes it). The plugin must follow CNI specification version 0.4.0 or later, and the project recommends one that supports version 1.0.0. A plugin can support several versions.

Where the plugin is installed:

- The **container runtime** (containerd or CRI-O, say) is configured to load the CNI plugins and run them for each new Pod sandbox. The details differ by runtime; read the runtime's documentation.
- Before Kubernetes 1.24 the kubelet could manage CNI itself, through command-line parameters. They were removed in 1.24, and the kubelet no longer manages CNI.
- Installing and configuring the plugin itself is described by the plugin or the network provider; many are installed as a DaemonSet.

### What a plugin must provide

| Requirement | Meaning |
|---|---|
| The network model | Pod IPs, Pod-to-Pod traffic across nodes, and the other parts of the model |
| **Loopback** | every Pod sandbox needs an `lo` interface. The runtime can reuse the standard CNI loopback plugin or implement its own |
| **hostPort** (optional) | support for `hostPort` in a container's `ports`, usually by chaining the official `portmap` plugin |
| **Traffic shaping** (experimental) | per-Pod limits on incoming and outgoing bandwidth, usually through the official `bandwidth` plugin |

Plugins are **chained**: a configuration file lists a main plugin first, then helpers that act on the same network. This chain enables `hostPort` and bandwidth limits next to whatever the main plugin is:

```json
{
  "name": "pod-network",
  "cniVersion": "1.0.0",
  "plugins": [
    {
      "type": "calico",
      "datastore_type": "kubernetes",
      "ipam": { "type": "host-local", "subnet": "usePodCidr" },
      "policy": { "type": "k8s" },
      "kubernetes": { "kubeconfig": "/etc/cni/net.d/calico-kubeconfig" }
    },
    {
      "type": "portmap",
      "capabilities": { "portMappings": true }
    },
    {
      "type": "bandwidth",
      "capabilities": { "bandwidth": true }
    }
  ]
}
```

The configuration is read from the CNI configuration directory (default `/etc/cni/net.d`), and the plugin executables must be in the CNI binary directory (default `/opt/cni/bin`). Calico stands in for whichever main plugin your cluster uses; its settings are specific to that plugin.

With the `bandwidth` plugin in place, a Pod asks for shaping with two annotations:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: batch-export
  annotations:
    kubernetes.io/ingress-bandwidth: 1M
    kubernetes.io/egress-bandwidth: 1M
spec:
  containers:
    - name: export
      image: busybox:1.37
      command: ["sleep", "3600"]
```

> **Note:** your choice of CNI plugin also decides whether NetworkPolicy is enforced. The Cluster architecture section lists well-known plugins (Calico, Cilium, Flannel and others).

## CSI and device plugins in one minute

- **CSI** (Container Storage Interface) is the way to add new kinds of volume: durable external storage, ephemeral storage, or even read-only information presented as files. It replaced the older **FlexVolume** mechanism, in which the kubelet ran a binary to mount a volume. FlexVolume has been deprecated since v1.23. The Volumes and Persistent volumes sections show how Pods use CSI-backed storage.
- **Device plugins** let a node announce resources beyond CPU and memory, such as GPUs, and hand them to the Pods that request them. The Dynamic resource allocation section covers them and their successor.

> **Key idea:** node-level extensions are plugins that you install per node: the runtime executes chained CNI binaries to build the Pod network (it must provide loopback and may add hostPort and bandwidth shaping), while CSI drivers and device plugins are services that the kubelet talks to.
