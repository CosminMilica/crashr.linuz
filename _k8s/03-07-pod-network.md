---
title: "Pod network"
order: 7
level: architecture
summary: "The Kubernetes network model: one IP address per Pod, Pods talking without NAT, the three address ranges a cluster needs, IP families and the CNI plugin that makes it real."
topics: ["Pod IP", "CNI", "network plugin", "dual-stack"]
takeaways:
  - "Every Pod gets its own cluster-wide IP, so each Pod has the whole port space to itself."
  - "Pods reach all other Pods directly, on any node, with no NAT; node agents reach every Pod on their node."
  - "Pod, Service and node address ranges must not overlap each other or the networks around the cluster, like your VPC."
  - "A cluster is IPv4-only, IPv6-only or dual-stack, and all components must agree on the primary family."
  - "A CNI plugin (Calico, Cilium, Flannel, ...) makes the model real, and your choice decides features like NetworkPolicy."
---

## Four problems, one of them here

Networking in a cluster is four separate problems:

| Problem | Solved by |
|---|---|
| Container to container, inside one Pod | the Pod itself: its containers share one network namespace and talk over `localhost` |
| **Pod to Pod** | the Pod network: this module |
| Pod to Service | the Service API, in the Services section |
| Outside to Service | also Services, plus Ingress and Gateway, in the sections after it |

Kubernetes is about sharing machines among many applications, and shared machines raise the problem of ports: two applications must not both want port 8080. Coordinating ports across many teams is very hard, and handing out ports dynamically complicates everything, because every application must take its port as a flag and every client must learn where to find it. Kubernetes avoids it by giving every Pod **its own IP address**. Each Pod has the whole port space to itself.

## The rules of the model

| Rule | Meaning |
|---|---|
| Every Pod has a unique, cluster-wide IP | no two Pods share an address, and all of a Pod's containers share it |
| Pods reach all other Pods directly | same node or not, with no proxies and no address translation (NAT) in between |
| Node agents reach every Pod on their node | system daemons and the kubelet can talk to all Pods there |

"All Pods can reach all Pods" is the default, unless you deliberately cut the network up. That is what NetworkPolicy does; see [A flat network]({{ site.baseurl }}{% link _ctr/14-01-flat-network.md %}) and [NetworkPolicy]({{ site.baseurl }}{% link _ctr/14-02-network-policy.md %}). It means that a Pod can use its own IP as the address other Pods see, and you can reason about traffic without thinking about port mappings.

## Three address ranges

A cluster needs three sets of IP addresses that must not overlap. Three different components hand them out:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="Three address ranges and who assigns each. Pod addresses are assigned by the network plugin. Service addresses are assigned by the kube-apiserver. Node addresses are assigned by the kubelet or the cloud-controller-manager. A bar underneath says the three ranges must not overlap.">
    <defs><marker id="net-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M125 85V59" marker-end="url(#net-head)" />
    <path class="edge" d="M380 85V59" marker-end="url(#net-head)" />
    <path class="edge" d="M635 85V59" marker-end="url(#net-head)" />
    <text class="edge-label" x="165" y="72">assigns</text>
    <text class="edge-label" x="420" y="72">assigns</text>
    <text class="edge-label" x="675" y="72">assigns</text>
    <g class="node node--ok"><rect x="5" y="15" width="240" height="44" rx="8" /><text x="125" y="37">Pod addresses</text></g>
    <g class="node node--ok"><rect x="260" y="15" width="240" height="44" rx="8" /><text x="380" y="37">Service addresses</text></g>
    <g class="node node--ok"><rect x="515" y="15" width="240" height="44" rx="8" /><text x="635" y="37">Node addresses</text></g>
    <g class="node node--proc"><rect x="5" y="85" width="240" height="60" rx="8" /><text x="125" y="105">network plugin</text><text x="125" y="127">(CNI)</text></g>
    <g class="node node--call"><rect x="260" y="85" width="240" height="60" rx="8" /><text x="380" y="115">kube-apiserver</text></g>
    <g class="node node--proc"><rect x="515" y="85" width="240" height="60" rx="8" /><text x="635" y="105">kubelet or</text><text x="635" y="127">cloud-controller-mgr</text></g>
    <g class="node node--muted"><rect x="5" y="165" width="750" height="38" rx="8" /><text x="380" y="184">the three ranges must not overlap</text></g>
  </svg>
  <figcaption>Pods, Services and nodes each get addresses from their own range, set in a different place</figcaption>
</figure>

When you plan a cluster, pick the ranges together, and make sure they also do not collide with the networks around the cluster (for example your VPC or office network), because routing to those will fail otherwise.

## IP families

The family of addresses each component is set up for decides the type of the cluster:

| Cluster type | Network plugin, API server, kubelet or CCM assign |
|---|---|
| IPv4 only | IPv4 addresses only |
| IPv6 only | IPv6 addresses only |
| **Dual-stack** (IPv4/IPv6 or IPv6/IPv4) | both families; all components must agree which one is primary |

A machine or a Pod may have more IP addresses on its interfaces than that, but Kubernetes only considers the addresses recorded in `node.status.addresses` and `pod.status.ips` when it decides how the network model applies. Dual-stack Services are explained in the Services section.

## Who builds the network

The model is a contract; something has to implement it. On each node, the **container runtime** sets up the network of new Pods, usually through a **Container Network Interface (CNI)** plugin. Plugins differ a lot. Some only add and remove interfaces, some add advanced address management or run several plugins together, and some also enforce NetworkPolicy. A few families you will meet:

| Plugin | Known for |
|---|---|
| Calico | flexible networking with or without BGP, and network policy |
| Cilium | an eBPF data plane, network policy up to layer 7; it can replace kube-proxy |
| Flannel | a simple overlay network |
| OVN-Kubernetes | overlay networking built on OVN, with its own load balancing and network policy |
| Multus | attaches several network interfaces to a Pod by combining other CNI plugins |

The choice of plugin is made when the cluster is built, and it decides which features you get, NetworkPolicy among them. How a plugin is plugged into the kubelet is in the Extending Kubernetes section.

> **Key idea:** every Pod gets its own cluster-wide IP and can reach every other Pod directly without NAT; three non-overlapping ranges (Pods, Services, nodes) are assigned by the network plugin, the API server and the kubelet or cloud controller, and a CNI plugin makes the model real.
