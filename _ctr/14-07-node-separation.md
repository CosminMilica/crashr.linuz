---
title: "Node separation"
order: 7
level: network
summary: "Keeping workloads of different sensitivity off the same node: taints, tolerations and node selectors, the traps that make them leaky, and when to use separate clusters."
topics: ["taints", "tolerations", "node pools", "sensitivity levels"]
takeaways:
  - "By default a public web server can share a node and kernel with a Pod handling payment data."
  - "A taint repels, a toleration only permits, and a `nodeSelector` attracts, so you need a taint plus a label and selector."
  - "Labels under `node-restriction.kubernetes.io/` cannot be set by a kubelet, so a compromised node cannot join the sensitive pool."
  - "Limit who may add tolerations, since a tenant Pod that tolerates the taint lands next to its target."
  - "Node separation does nothing for the network, so pair it with NetworkPolicy, and keep to two or three sensitivity levels."
---

## The problem

An orchestrator packs Pods where there is room. By default it can put a public web server next to a Pod that handles payment data, because that node happened to have free CPU. They then share a kernel. NIST SP 800-190 (3.3.4) calls this **mixing of workload sensitivity levels** and recommends (4.3.4) that a host kernel run only containers of one sensitivity level, using host pinning in the orchestrator or separate clusters. Containers are well isolated, but a kernel bug, a runtime flaw or a misconfiguration (Part I: [Container escapes]({{ site.baseurl }}{% link _ctr/05-02-container-escapes.md %})) turns "next to" into "inside".

## Taints, tolerations and selectors

Three scheduling tools, each doing half a job:

| Tool | Where | What it does |
|---|---|---|
| **Taint** | on a node | repels every Pod that does not tolerate it |
| **Toleration** | in a Pod | allows the Pod onto tainted nodes; it does **not** pull it there |
| **nodeSelector** or node affinity | in a Pod | attracts the Pod to nodes with a label |

To reserve a pool for sensitive workloads you need both a taint (keep the others out) and a label with a selector (keep yours in).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 254" role="img" aria-label="Two node pools. The public pool has no taint and runs the web and blog Pods. The sensitive pool is tainted sensitivity equals high and runs only the payments and ledger Pods, which have a matching toleration and node selector. A path from the public pool to the sensitive pool is rejected because web has no toleration.">
    <defs><marker id="ns-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="1" y="24" width="330" height="140" rx="10" />
    <text class="band-label" x="16" y="42">public pool: no taint</text>
    <rect class="band" x="409" y="24" width="330" height="140" rx="10" />
    <text class="band-label" x="424" y="42">sensitive: sensitivity=high</text>
    <g class="node node--proc"><rect x="21" y="76" width="130" height="40" rx="8" /><text x="86" y="96">web</text></g>
    <g class="node node--proc"><rect x="181" y="76" width="130" height="40" rx="8" /><text x="246" y="96">blog</text></g>
    <g class="node node--ok"><rect x="429" y="76" width="130" height="40" rx="8" /><text x="494" y="96">payments</text></g>
    <g class="node node--ok"><rect x="589" y="76" width="130" height="40" rx="8" /><text x="654" y="96">ledger db</text></g>
    <path class="edge" d="M311 150H407" style="stroke-dasharray: 6 5; stroke: var(--amber-500);" />
    <text class="edge-label" x="360" y="184" style="fill: var(--amber-300);">no toleration</text>
    <text class="edge-label" x="574" y="150">toleration + nodeSelector</text>
    <text class="edge-label" x="370" y="226">two kernels: a break-in on the left cannot start on the right</text>
  </svg>
  <figcaption>The taint keeps other Pods out, the selector keeps the sensitive Pods in</figcaption>
</figure>

The node side (normally set in the node pool or node group config, so that new nodes get it automatically):

```
kubectl taint nodes NODE sensitivity=high:NoSchedule
kubectl label nodes NODE node-restriction.kubernetes.io/sensitivity=high
```

The Pod side:

```
spec:
  nodeSelector:
    node-restriction.kubernetes.io/sensitivity: high
  tolerations:
  - key: sensitivity
    operator: Equal
    value: high
    effect: NoSchedule
```

Labels under `node-restriction.kubernetes.io/` are special: with the `NodeRestriction` admission plugin (on by default in common installers), a kubelet cannot set or change them on its own Node object. A compromised node therefore cannot label itself into the sensitive pool and attract those Pods.

## Traps

| Trap | Result | Fix |
|---|---|---|
| Taint without selector | sensitive Pods may land on public nodes | add the selector or node affinity |
| Selector without taint | public Pods can also land on the sensitive pool | add the taint |
| Tenants can write any toleration | an attacker's Pod tolerates the taint and lands next to the target | limit tolerations by namespace with the `PodTolerationRestriction` admission plugin, or with a ValidatingAdmissionPolicy or policy engine that rejects the `sensitivity` toleration outside allowed namespaces |
| Blanket tolerations (`operator: Exists` with no key) in agents and charts | the Pod tolerates every taint | review them; node agents such as the CNI and logging legitimately run everywhere, so give them least privilege and patch them promptly |
| Anti-affinity only | a preference or a spread rule, not a boundary | use taints |
| Autoscaled nodes without the labels and taints in the pool template | new nodes in the pool lack them | define both in the node pool (or Karpenter NodePool) spec |
| `NoSchedule` does not evict Pods already there | old Pods stay | use `NoExecute` when migrating, then check |
| Shared volumes, secrets and service accounts | the node is separate, the data is not | per-workload identities; see the Secrets section |

## Layers of separation

NIST accepts several ways to keep a kernel to one sensitivity level. Ordered by strength:

| Way | Isolation | Cost |
|---|---|---|
| taints and selectors, same cluster | separate kernels, shared control plane | low: extra nodes, some idle capacity |
| plus a sandboxed runtime, even on shared nodes | a second kernel boundary per Pod ([Sandbox runtimes]({{ site.baseurl }}{% link _ctr/05-04-sandbox-runtimes.md %})) | CPU and memory overhead |
| separate cluster per sensitivity level | separate control plane and network | highest: a fleet to operate |
| separate cloud account or VPC for that cluster | separate identity and blast radius | highest |

Separation of nodes does nothing for the network, so pair it with the NetworkPolicy tiers from the earlier modules: the public pool should not be able to open connections to the sensitive pool except through a few defined interfaces, as NIST suggests for the two networks.

Do not make too many levels. Two or three (for example public, internal, restricted) are easier to operate and to audit than one pool per application, and idle capacity is the price you pay for each.

> **Key idea:** keep each node's kernel to one sensitivity level with a taint to repel, a selector to attract, a protected label so that nodes cannot choose their own role, and admission rules so that tenants cannot add tolerations.
