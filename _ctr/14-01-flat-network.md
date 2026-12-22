---
title: "Flat by default"
order: 1
level: network
summary: "Every Pod can reach every other Pod, Service and node by default. What a compromised Pod can touch, and why namespaces are not network walls."
topics: ["flat network", "lateral movement", "segmentation"]
takeaways:
  - "Every Pod gets an IP and can reach any other Pod without NAT; the network is flat and open by default."
  - "A Kubernetes namespace draws no line on the network, so `shop` reaches `payments` as easily as a neighbour."
  - "A hacked Pod can reach other namespaces, the API server, the kubelet, the cloud metadata endpoint and your corporate network."
  - "Overlay traffic blinds a host firewall; get visibility from CNI flow logs such as Hubble or Calico."
  - "With no NetworkPolicy applied and enforced, assume internal services are open to every workload."
---

## The Kubernetes network model

Kubernetes sets three rules for the Pod network, and a CNI plugin makes them true:

- every Pod gets its own IP address;
- any Pod can reach any other Pod by that IP, without NAT, on any node;
- agents on a node can reach all Pods on that node.

Nothing in these rules says "only if allowed". The network is **flat** and **open**. A `Service` gets a cluster-wide virtual IP and a DNS name such as `db.payments.svc.cluster.local`, and any Pod can resolve and call it.

The word *namespace* means two different things in this course. A Linux network namespace gives one container its own network stack (see [Namespaces]({{ site.baseurl }}{% link _ctr/02-01-namespaces.md %})). A Kubernetes namespace is only a naming and permission scope in the API. It draws **no** line on the network: a Pod in `shop` reaches a Pod in `payments` as easily as its own neighbour.

Part I showed the same default on one host, where the Docker bridge lets every container reach every other ([Container networking]({{ site.baseurl }}{% link _ctr/04-03-container-networking.md %})). Kubernetes does it at cluster scale, across nodes.

## What a hacked Pod can reach

<figure class="flow" style="--w: 644px">
  <svg viewBox="-2 -2 644 314" role="img" aria-label="A compromised Pod in the shop namespace has arrows to five targets that it can reach by default: a database Pod in another namespace, a Service in another namespace, the Kubernetes API server, the kubelet port on its node, and the cloud metadata address.">
    <defs><marker id="fn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="125" width="150" height="40" rx="8" /><text x="76" y="145">hacked Pod</text></g>
    <g class="node node--proc"><rect x="371" y="11" width="260" height="40" rx="8" /><text x="501" y="31">Pod in other namespace</text></g>
    <g class="node node--proc"><rect x="371" y="71" width="260" height="40" rx="8" /><text x="501" y="91">Service, any namespace</text></g>
    <g class="node node--proc"><rect x="371" y="131" width="260" height="40" rx="8" /><text x="501" y="151">API server :443</text></g>
    <g class="node node--proc"><rect x="371" y="191" width="260" height="40" rx="8" /><text x="501" y="211">kubelet :10250</text></g>
    <g class="node node--muted"><rect x="371" y="251" width="260" height="40" rx="8" /><text x="501" y="271">metadata 169.254.169.254</text></g>
    <path class="edge" d="M151 135L369 35" marker-end="url(#fn-head)" />
    <path class="edge" d="M151 140L369 91" marker-end="url(#fn-head)" />
    <path class="edge" d="M151 145H369" marker-end="url(#fn-head)" />
    <path class="edge" d="M151 150L369 211" marker-end="url(#fn-head)" />
    <path class="edge" d="M151 155L369 271" marker-end="url(#fn-head)" />
  </svg>
  <figcaption>With no policy, one compromised Pod is a foothold for scanning and attacking everything it can route to</figcaption>
</figure>

| Target | Why it matters | Fixed by |
|---|---|---|
| Pods and Services in other namespaces | databases, caches and admin tools often have no password because "only internal services call them" | NetworkPolicy (next modules) |
| API server | a stolen service-account token becomes real power; the API is reachable from every Pod | RBAC and token hygiene, plus egress policy that lets only the Pods that need the API reach it |
| Kubelet on the node (`:10250`) | with anonymous auth off the kubelet checks tokens, but a closed path is better than a checked one | node and egress policy, kubelet hardening |
| Cloud metadata endpoint | node role credentials, sometimes reachable from Pods | egress block plus cloud settings (Egress & metadata module) |
| Anything on the corporate network | the Pod network is routed to your VPC or data centre | egress policy, VPC firewalls |

## Two network blind spots

NIST SP 800-190 names two risks for the container network (3.3.3):

1. **Cross talk between sensitivity levels.** If a public web app and an internal finance app share one virtual network, a break-in at the web app is a short step from the finance app. NIST's answer is to separate networks by sensitivity level, not necessarily per app, with a small number of well-defined crossing points.
2. **Blindness.** Between nodes, Pod traffic usually travels in an overlay (VXLAN, Geneve, WireGuard) or the cloud VPC's own routing. A classic firewall or IDS at the host edge sees packets between two nodes, not "web calls db". Put the visibility where the workload identity is: CNI flow logs and tools built on them (Cilium Hubble, Calico flow logs, cloud VPC flow logs with Pod IPs) show who talked to whom. See [Filtering]({{ site.baseurl }}{% link _sec/21-06-filtering.md %}) for what a perimeter firewall can and cannot see.

## Layers of control

| Layer | Decides on | Typical tool |
|---|---|---|
| Cluster edge | what enters and leaves the cluster | Ingress or Gateway, cloud firewalls, egress proxy ([Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}), [NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %})) |
| Pod network | IPs, ports, Pod labels, namespaces | NetworkPolicy and the CNI's own policies |
| Service identity | which workload calls which, over TLS | service mesh, mTLS and authorization policy |
| Application | who the user is, what they may do | your code, the Authentication and Authorization sections |

No single layer is enough. The rest of this section builds them from the Pod network outwards.

> **Note:** A Kubernetes cluster has **no** default firewall between Pods. If you have never applied a NetworkPolicy and checked that your CNI enforces it, assume your internal services are open to every workload in the cluster.

> **Key idea:** the Pod network is flat and open by default and namespaces do not change that, so every cluster needs deliberate segmentation, and flow logs to see it work.
