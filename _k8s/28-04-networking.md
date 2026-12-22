---
title: "Networking"
order: 4
level: windows
summary: "How Windows containers get their network: HNS and the vSwitch, the CNI modes (l2bridge, overlay, transparent), Services on Windows nodes, DSR and the limits."
topics: ["HNS", "l2bridge", "overlay", "DSR"]
takeaways:
  - "Each Windows container gets a vNIC on a Hyper-V vSwitch managed by HNS, so Windows needs its own CNI plugins."
  - "In practice choose `l2bridge` for best performance with routes between nodes, or `overlay` for isolation with VXLAN."
  - "kube-proxy on the node programs rules into HNS; session affinity needs Windows Server 2022, and DSR needs `--enable-dsr=true`."
  - "`externalTrafficPolicy: Local` needs DSR, and a Service supports at most 64 backend Pods."
  - "A node cannot reach a Service IP whose Pod is on that node; test with `curl`, since ICMP to outside does not return."
---

## A container is like a small VM

On Linux, the network of a Pod is a network namespace plus files such as `/etc/resolv.conf`. Windows has no such thing. Each Windows container gets its own virtual network adapter (a vNIC), which is plugged into a Hyper-V **virtual switch** (vSwitch) on the node. Two Windows services build this:

| Service | Short for | Job |
|---|---|---|
| HCS | Host Compute Service | creates and manages the containers |
| HNS | Host Networking Service | manages networks: vSwitches, endpoints (vNICs), namespaces, and policies such as encapsulation, load-balancing rules, ACLs and NAT |

DNS settings, routes and metrics live in the Windows **registry** of the container, which is separate from the host's. A CNI plugin therefore cannot hand a file such as `/etc/resolv.conf` to the container. It has to call HNS, which applies the settings with Windows APIs inside the container's context. That is why Windows needs its own CNI plugins.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="On a Windows node the kubelet calls a CNI plugin. The CNI plugin calls HNS, the Host Networking Service. HNS builds the vSwitch and gives each container a vNIC attached to it. In parallel, HCS, the Host Compute Service, creates the containers themselves.">
    <defs><marker id="nw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="20" width="150" height="50" rx="8" /><text x="85" y="50">kubelet</text></g>
    <g class="node node--proc"><rect x="225" y="20" width="150" height="50" rx="8" /><text x="300" y="50">CNI plugin</text></g>
    <g class="node node--proc"><rect x="440" y="20" width="250" height="50" rx="8" /><text x="565" y="50">HNS (networks)</text></g>
    <g class="node node--muted"><rect x="10" y="130" width="150" height="50" rx="8" /><text x="85" y="160">HCS</text></g>
    <g class="node node--ok"><rect x="225" y="130" width="150" height="50" rx="8" /><text x="300" y="160">containers</text></g>
    <g class="node node--ok"><rect x="440" y="130" width="250" height="50" rx="8" /><text x="565" y="160">vSwitch + vNICs</text></g>
    <path class="edge" d="M160 45H225" marker-end="url(#nw-head)" />
    <path class="edge" d="M375 45H440" marker-end="url(#nw-head)" />
    <path class="edge" d="M565 70V130" marker-end="url(#nw-head)" />
    <path class="edge" d="M160 155H225" marker-end="url(#nw-head)" />
    <path class="edge" d="M440 155H375" marker-end="url(#nw-head)" />
    <text class="edge-label" x="192" y="118">creates</text>
    <text class="edge-label" x="408" y="118">attached to</text>
  </svg>
  <figcaption>HCS makes the containers, HNS makes the networks, and the CNI plugin is the part that talks to HNS</figcaption>
</figure>

## Network modes

Windows has five network drivers (modes). One of them, NAT, is not used by Kubernetes. In a cluster with both kinds of node, choose a CNI solution that works on Windows and Linux alike.

| Mode | How it works | Plugins | Pick it when |
|---|---|---|---|
| **L2bridge** | containers attach to an external vSwitch on the underlay network; the container's MAC is rewritten to the host's | win-bridge, Flannel host-gateway (stable, uses win-bridge), Azure-CNI | you want the best performance and can set up routes between nodes, because you need user-defined routes for inter-node traffic |
| **L2Tunnel** | a special case of l2bridge that works only on Azure; packets go to the virtualization host, where SDN policy is applied | Azure-CNI | you run on Azure and want containers inside the virtual network, with its features |
| **Overlay** | each overlay network has its own IP subnet and VXLAN encapsulation | win-overlay, Flannel VXLAN (uses win-overlay) | you want container networks isolated from the hosts' underlay, or you must reuse IP ranges |
| **Transparent** | an external vSwitch plus logical networks; Pod traffic between hosts is tunnelled with GENEVE or STT | ovn-kubernetes | a special case for that plugin |
| **NAT** | a vNIC on an internal vSwitch, address rewriting | nat | not used in Kubernetes |

The Flannel plugin works on Windows through a daemon (flanneld) on each node, which leases a subnet to the node and creates the HNS network. The plugin reads its own configuration plus the generated `subnet.env`, then hands over to win-overlay or win-bridge. Flannel VXLAN is limited to VNI 4096 and UDP port 4789 on Windows, and node-to-Pod traffic works only for local Pods (Flannel v0.12.0 or later).

IP address management is done with one of: `host-local`, `azure-vnet-ipam` (Azure-CNI only), or the Windows Server IPAM as the fallback if none is set.

### What can talk to what

For TCP and UDP, these flows work:

- Pod to Pod, by IP or by name;
- Pod to Service by cluster IP, by FQDN, and by a short name that has no dots;
- Pod to external destinations, by IP or by DNS name;
- Node to Pod and Pod to Node.

## Services on Windows nodes

`ClusterIP`, `NodePort`, `LoadBalancer` and `ExternalName` all work. kube-proxy on the Windows node programs the load-balancing rules into HNS. Some Service features depend on the Windows build and on a switch:

| Feature | Needs at least | How to turn it on |
|---|---|---|
| Session affinity | Windows Server 2022 | `spec.sessionAffinity: ClientIP` |
| Direct Server Return (DSR) | Windows Server 2019 | kube-proxy flag `--enable-dsr=true` |
| Preserve-destination (skip DNAT, keep the virtual IP in packets) | Windows Server 1903 | annotation `"preserve-destination": "true"` and DSR in kube-proxy |
| Client IP preservation | Windows Server 2019 | `externalTrafficPolicy: Local` and DSR in kube-proxy |
| Dual-stack | Windows Server 2019 | as the Services section describes |

**DSR** changes the return path. The load-balancing translation happens at the container's vSwitch port, so the backend sees the original pod IP as the source, and replies go back to the client without passing through the load balancer again. That lowers the load on the balancer and the latency. The `WinDSR` feature gate is stable (since v1.34), so the flag is all you need.

Both preserve-destination and client IP preservation also turn off node-to-node forwarding.

## Limits to remember

| Limit | What to do instead |
|---|---|
| No host networking | Pods always use the container network |
| A Windows node cannot reach a Service IP whose Pod runs on that same node | test from a Pod, from another node or from outside; only Windows Pods can reach Service IPs from that node |
| Local access to a NodePort from the node itself does not work (other nodes and external clients work) | connect from elsewhere |
| A Service can have at most 64 backend Pods (unique destination addresses) | split the workload across Services |
| `externalTrafficPolicy: Local` without DSR | not supported; enable DSR |
| IPv6 between Windows Pods on overlay networks | not supported |
| ICMP leaving the network through win-overlay, win-bridge or Azure-CNI | use `curl` rather than `ping` to test the outside world |

On ICMP: ping between Pods in the same network works, and so do TCP and UDP everywhere. The Windows data path cannot translate ICMP packets that go through a remote network, so replies to a `ping` of an Internet address never find their way back. This is a property of the plugin, not a fault in your cluster.

> **Note:** win-bridge and win-overlay do not implement the CHECK operation, so they do not meet the CNI specification version 0.4.0.

> **Key idea:** Windows networking runs through HNS and a Hyper-V vSwitch, so you need a Windows-capable CNI plugin (l2bridge or overlay in practice), turn on DSR for client IP preservation, and test with `curl` rather than `ping` for anything outside the cluster network.
