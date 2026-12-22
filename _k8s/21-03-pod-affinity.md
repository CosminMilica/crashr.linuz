---
title: "Pod affinity"
order: 3
level: scheduling
summary: "Placing a Pod relative to other Pods: podAffinity and podAntiAffinity, topology keys, required and preferred terms, namespaces, matchLabelKeys, and what the rules cost."
topics: ["podAffinity", "podAntiAffinity", "topologyKey", "matchLabelKeys"]
takeaways:
  - "Pod affinity matches Pods already running in a domain, and `topologyKey` names the node label that defines the domain."
  - "Required terms are written directly; preferred terms wrap the term in `podAffinityTerm` next to a `weight`."
  - "Add `matchLabelKeys: [pod-template-hash]` to anti-affinity, or a rolling update cannot place the new Pod and stalls."
  - "`mismatchLabelKeys` with an `Exists` selector gives one tenant per node, and `Exists` keeps unlabeled agent Pods out of the match."
  - "Required anti-affinity strands replicas beyond the number of domains, and pod affinity is costly beyond a few hundred nodes."
---

## Near, or away from, other Pods

Node affinity looks at the labels of nodes. **Pod affinity** looks at the Pods that already run on a node. A rule has the form:

> this Pod should (or should not) run in a domain X if X already runs a Pod that matches Y

- **Y** is a label selector (`labelSelector`) over Pods, plus the namespaces to look in.
- **X** is a **topology domain**, named by a `topologyKey`. The key is a node label. All nodes that have the same value for that key form one domain. With `kubernetes.io/hostname` each node is its own domain; with `topology.kubernetes.io/zone` every zone is one.

You write the rules under `spec.affinity.podAffinity` (be near) and `spec.affinity.podAntiAffinity` (be away). Both come in the same two kinds as node affinity: `requiredDuringSchedulingIgnoredDuringExecution` (a filter) and `preferredDuringSchedulingIgnoredDuringExecution` (a score, with a `weight` from 1 to 100). Again, the rules are evaluated only when the Pod is scheduled; a later change of labels moves nothing.

## A worked example

An `api` that talks to a `db` all day, and must survive the loss of one node:

- prefer the zone where a `db` Pod already runs (low latency);
- never put two `api` Pods on the same node.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      affinity:
        podAffinity:
          preferredDuringSchedulingIgnoredDuringExecution:
          - weight: 100
            podAffinityTerm:
              labelSelector:
                matchLabels:
                  app: db
              topologyKey: topology.kubernetes.io/zone
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
          - labelSelector:
              matchLabels:
                app: api
            topologyKey: kubernetes.io/hostname
            matchLabelKeys:
            - pod-template-hash
      containers:
      - name: api
        image: nginx:1.29
```

Notice the shape: the required forms take the term directly; the preferred forms wrap it in `podAffinityTerm` next to a `weight`.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 215" role="img" aria-label="Two zones. Zone-a holds node-1 with the Pods db and api-1, and node-2 with api-2. Zone-b holds node-3 with api-3. A fourth Pod, api-4, is outside every node and is marked Pending, because every node already runs an api Pod and the anti-affinity rule on the hostname forbids a second one.">
    <g class="node node--muted"><rect x="10" y="8" width="350" height="199" rx="10" /></g>
    <text class="edge-label" x="185" y="30">zone-a</text>
    <g class="node node--muted"><rect x="25" y="42" width="155" height="150" rx="8" /></g>
    <text class="edge-label" x="102" y="62">node-1</text>
    <g class="node node--call"><rect x="40" y="76" width="125" height="40" rx="6" /><text x="102" y="96">db</text></g>
    <g class="node node--proc"><rect x="40" y="130" width="125" height="40" rx="6" /><text x="102" y="150">api-1</text></g>
    <g class="node node--muted"><rect x="190" y="42" width="155" height="150" rx="8" /></g>
    <text class="edge-label" x="267" y="62">node-2</text>
    <g class="node node--proc"><rect x="205" y="76" width="125" height="40" rx="6" /><text x="267" y="96">api-2</text></g>
    <g class="node node--muted"><rect x="375" y="8" width="170" height="199" rx="10" /></g>
    <text class="edge-label" x="460" y="30">zone-b</text>
    <g class="node node--muted"><rect x="390" y="42" width="140" height="150" rx="8" /></g>
    <text class="edge-label" x="460" y="62">node-3</text>
    <g class="node node--proc"><rect x="402" y="76" width="116" height="40" rx="6" /><text x="460" y="96">api-3</text></g>
    <g class="node node--call"><rect x="565" y="76" width="145" height="56" rx="6" /><text x="637" y="94">api-4</text><text x="637" y="114">Pending</text></g>
    <text class="edge-label" x="637" y="160">one api per node</text>
  </svg>
  <figcaption>Anti-affinity on the hostname leaves the fourth replica Pending when there are three nodes</figcaption>
</figure>

## Fields of a term

| Field | Meaning |
|---|---|
| `labelSelector` | which existing Pods count (`matchLabels` and `matchExpressions`) |
| `topologyKey` | the node label that defines the domain; must not be empty |
| `namespaces` | namespaces whose Pods are looked at; empty means the Pod's own namespace |
| `namespaceSelector` | pick namespaces by their labels; `{}` selects all namespaces |
| `matchLabelKeys` | label keys whose values are taken from the incoming Pod and ANDed into the selector |
| `mismatchLabelKeys` | the same, but the selector requires the value to be different |

Operators in the selector are `In`, `NotIn`, `Exists` and `DoesNotExist`; `Gt` and `Lt` do not exist here. `namespaceSelector` is stable. `matchLabelKeys` and `mismatchLabelKeys` are stable since v1.33 (feature gate `MatchLabelKeysInPodAffinity`, on by default).

### matchLabelKeys and rollouts

Take the example above without `matchLabelKeys` and three nodes. During a rolling update the Deployment starts a new Pod before it stops an old one, but every node already holds an `api` Pod, so the new one can never be placed and the rollout stalls. Adding `matchLabelKeys: [pod-template-hash]` makes the selector also require the incoming Pod's own `pod-template-hash` label (the Deployment sets a different value for every revision). Old Pods are then of another revision, they are not counted, and the new Pod may share a node with them while they drain.

> **Note:** use these two fields with labels that a controller sets in the Pod template. If you edit such a label directly on a running Pod, the API server does not rebuild the merged selector.

### mismatchLabelKeys: one tenant per node

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: job-a1
  labels:
    tenant: team-a
spec:
  affinity:
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector:
          matchExpressions:
          - key: tenant
            operator: Exists
        mismatchLabelKeys:
        - tenant
        topologyKey: kubernetes.io/hostname
  containers:
  - name: job
    image: busybox:1.37
    command: ["sleep", "3600"]
```

The selector matches every Pod that has a `tenant` label, and `mismatchLabelKeys` narrows it to the ones whose `tenant` differs from `team-a`. The Pod therefore avoids nodes that run any other tenant's Pods, and may share a node with its own team. The `Exists` expression is needed: without it the rule would also match Pods that carry no tenant label, such as DaemonSet agents.

## Rules and limits

- **First Pod of a group.** If the Pod has affinity to Pods like itself and none exists yet, it is still allowed to schedule, provided every other check passes. Otherwise a group of mutually-attracted Pods would deadlock.
- **Only the incoming Pod's rules count.** The scheduler ignores the `preferred` terms of Pods that are already running; the `required` anti-affinity of running Pods is still enforced.
- **Domains need labels.** Anti-affinity relies on every node having the `topologyKey` label. A node without it gives unintended results.
- **Hard anti-affinity and `topologyKey`.** The admission controller `LimitPodHardAntiAffinityTopology` limits `requiredDuringScheduling...` anti-affinity to the key `kubernetes.io/hostname`. You can change or disable it if you want zones.
- **It is expensive.** Pod affinity needs a lot of computation and can slow down scheduling noticeably. The recommendation is to avoid it in clusters with more than a few hundred nodes.

## Affinity, anti-affinity or spread?

| Goal | Tool |
|---|---|
| Co-locate two services for latency | `podAffinity` with a `preferred` term |
| At most one replica per node or zone | required `podAntiAffinity` (with `preferred` you lose the guarantee) |
| Replicas evenly spread, any number per domain | topology spread constraints (Spreading module) |
| Keep tenants apart | `mismatchLabelKeys` anti-affinity, or taints on dedicated nodes |

Anti-affinity can only say "one per domain" or "none". Once there are more replicas than domains, "one per node" strands the extra Pods, as the diagram shows. Spreading says "as even as possible" and keeps going.

> **Key idea:** pod affinity and anti-affinity place a Pod by the Pods already in a topology domain (the nodes sharing a value of `topologyKey`); use `preferred` for wishes, add `matchLabelKeys: [pod-template-hash]` so that rollouts do not block themselves, and remember the cost on large clusters.
