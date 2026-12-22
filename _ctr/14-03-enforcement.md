---
title: "Who enforces it"
order: 3
level: network
summary: "NetworkPolicy is only a request to the CNI plugin. Which plugins enforce it, what Cilium and Calico add (L7 and DNS-name rules, cluster-wide policy), and the AdminNetworkPolicy API."
topics: ["CNI", "Cilium", "Calico", "FQDN policy"]
takeaways:
  - "The API server only stores a NetworkPolicy; the CNI plugin turns it into packet rules."
  - "Flannel alone enforces nothing, and a managed CNI may have policy off, so `kubectl apply` succeeds silently."
  - "Prove enforcement with a real blocked connection at build time and after CNI upgrades."
  - "Cilium and Calico add cluster-wide policy, explicit deny, L7 rules and FQDN rules, at the cost of CNI lock-in."
  - "FQDN rules are IP-based underneath, and they do not stop data leaving through an allowed service."
---

## The API stores it, the CNI enforces it

The Kubernetes API server accepts a NetworkPolicy and stores it in etcd. It enforces nothing. An agent from your **CNI plugin** watches the policies on each node and turns them into packet rules.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 194" role="img" aria-label="You apply a NetworkPolicy to the API server. The CNI agent on each node watches the API and programs the node dataplane, either eBPF or iptables or nftables, which drops or allows Pod traffic. A cluster with a CNI that has no policy engine stores the object but nothing is programmed, so traffic is unaffected.">
    <defs><marker id="en-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="20" width="160" height="40" rx="8" /><text x="81" y="40">NetworkPolicy</text></g>
    <g class="node node--proc"><rect x="221" y="20" width="160" height="40" rx="8" /><text x="301" y="40">API server</text></g>
    <g class="node node--ok"><rect x="441" y="20" width="140" height="40" rx="8" /><text x="511" y="40">CNI agent</text></g>
    <g class="node node--call"><rect x="621" y="20" width="118" height="40" rx="8" /><text x="680" y="40">dataplane</text></g>
    <g class="node node--muted"><rect x="441" y="130" width="140" height="40" rx="8" /><text x="511" y="150">no agent</text></g>
    <path class="edge" d="M161 40H219" marker-end="url(#en-head)" />
    <path class="edge" d="M381 40H439" marker-end="url(#en-head)" />
    <path class="edge" d="M581 40H619" marker-end="url(#en-head)" />
    <path class="edge" d="M301 62V150H439" marker-end="url(#en-head)" />
    <text class="edge-label" x="410" y="82">watch</text>
    <text class="edge-label" x="650" y="84">eBPF / iptables</text>
    <text class="edge-label" x="650" y="150">never applied</text>
  </svg>
  <figcaption>Without a policy engine in the CNI, the object exists and the network stays open</figcaption>
</figure>

| CNI or setup | NetworkPolicy enforced? |
|---|---|
| Cilium | yes, eBPF dataplane, plus its own richer policy objects |
| Calico | yes, iptables, nftables or eBPF dataplane, plus its own policy objects |
| Flannel alone | **no**: it provides connectivity only. Pairing it with Calico's policy engine ("Canal") adds enforcement |
| Managed Kubernetes | usually yes, but often off until you enable it (a network policy add-on or mode on the cloud CNI). Check your provider's documentation |
| Kindnet, simple bridge setups | check; many lab clusters enforce nothing |

> **Note:** The dangerous case is silent. Flannel, or a managed CNI with policy disabled, happily accepts `kubectl apply` of a default-deny and nothing changes. Verify enforcement with a real blocked connection when you build the cluster, and again after CNI upgrades.

## What Cilium and Calico add

The core object is small. Both major CNIs extend it with their own resources, which only they understand:

| Extension | What it gives | Example resources |
|---|---|---|
| Cluster-wide policy | one default deny and a baseline for all namespaces | `CiliumClusterwideNetworkPolicy`, Calico `GlobalNetworkPolicy` |
| Explicit deny, ordering, logging | tiers, priorities, deny and log actions | Calico policy `order` and `action`; Cilium deny rules |
| L7 rules | allow `GET /v1/*`, not `DELETE` | Cilium HTTP, gRPC, Kafka rules through a proxy in the dataplane |
| DNS-name (FQDN) rules | allow egress to `api.example.com`, not to "the Internet" | Cilium `toFQDNs`; Calico domain rules in its policy |
| Node and host policy | protect the node itself, not only Pods | Cilium host policies, Calico `HostEndpoint` |
| Flow visibility | who talked to whom, allowed or dropped | Hubble, Calico flow logs |

A Cilium example: the `api` Pod may do DNS lookups and call one external name on 443, and nothing else.

```
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: api-egress
  namespace: shop
spec:
  endpointSelector:
    matchLabels: {app: api}
  egress:
  - toEndpoints:
    - matchLabels:
        io.kubernetes.pod.namespace: kube-system
        k8s-app: kube-dns
    toPorts:
    - ports:
      - {port: "53", protocol: ANY}
      rules:
        dns:
        - matchPattern: "*"
  - toFQDNs:
    - matchName: "api.example.com"
    toPorts:
    - ports:
      - {port: "443", protocol: TCP}
```

The DNS rule matters: the agent watches the lookups to learn which IPs belong to the allowed name.

Limits of name-based rules:

- they work on IPs learned from DNS, so an app that caches addresses, or one that connects to a hard-coded IP, behaves unexpectedly;
- many names share CDN addresses, so allowing one name can allow a large IP range in practice;
- they do not stop data leaving **through** an allowed service (an S3 bucket you do not own, a paste site on the same CDN).

Vendor-specific policy ties you to one CNI. Use core NetworkPolicy where it is enough, and the extension for what it cannot express.

## AdminNetworkPolicy

Core NetworkPolicy is namespaced and can only add allows, so a platform team cannot set a cluster rule that tenants cannot override. The Kubernetes network-policy-api project defines **AdminNetworkPolicy** and **BaselineAdminNetworkPolicy**, cluster-scoped resources for this. An admin policy is evaluated before namespace policies and can `Allow`, `Deny` or `Pass` (hand the decision to namespace policies). The baseline policy applies after them, as a default only. Support depends on the CNI, and the API is still alpha and its names are changing, so look at your CNI's documentation for the version and kind names it serves before you rely on it. Until then, the CNI-native cluster-wide policies above do the same job.

## Choosing

| If you need | Use |
|---|---|
| a default deny and tier-to-tier rules | core NetworkPolicy, on any CNI that enforces it |
| the same rule in every namespace, not overridable by tenants | CNI cluster-wide policy, or AdminNetworkPolicy where supported |
| egress to named external services | FQDN rules, or an egress proxy (Egress & metadata module) |
| per-method HTTP rules | an L7-aware CNI, or a service mesh authorization policy (Mesh module) |
| proof it works | flow logs from the CNI |

> **Key idea:** NetworkPolicy is only a request to the CNI, so choose a CNI that enforces it, prove it with a blocked connection, and use its cluster-wide and DNS-name policies for what the core object cannot say.
