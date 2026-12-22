---
title: "Spreading"
order: 5
level: scheduling
summary: "Keeping replicas evenly spread over zones, nodes or any domain: topologySpreadConstraints, skew and maxSkew, DoNotSchedule and ScheduleAnyway, several constraints and when they conflict."
topics: ["topologySpreadConstraints", "maxSkew", "whenUnsatisfiable", "topologyKey"]
takeaways:
  - "Spread constraints say \"as even as possible\" and keep going; required anti-affinity strands replicas beyond the domain count."
  - "Skew is the target domain count after placement minus the smallest domain count; `DoNotSchedule` allows at most `maxSkew`."
  - "`ScheduleAnyway` only scores nodes, so it is a strong hint and never leaves a Pod `Pending`."
  - "The `labelSelector` must match the Pod's own labels, or the new Pod is never counted and the constraint does nothing."
  - "Several constraints are ANDed, so two that cannot both be met leave the Pod `Pending`; loosen `maxSkew` or use `ScheduleAnyway`."
---

## Why spread

Two ideas push replicas apart. One is availability: if all replicas share a node or a zone, one failure takes the workload down. The other is cost and latency: when clients are split over three zones, an even number of replicas per zone keeps traffic inside the zone.

Required anti-affinity (the Pod affinity module) can say "one per node", but it fails when there are more replicas than nodes and it knows nothing about "about the same number in each zone". **Topology spread constraints** express that directly, and they are the preferred tool for it.

## One constraint

A constraint lives in `spec.topologySpreadConstraints` of the Pod, so in the Pod template of a workload.

| Field | Purpose |
|---|---|
| `topologyKey` | node label that defines the domains; nodes with the same value form one domain |
| `maxSkew` | how uneven the spread may be; a whole number above 0 |
| `whenUnsatisfiable` | `DoNotSchedule` (default, a filter) or `ScheduleAnyway` (a score) |
| `labelSelector` | which Pods are counted in each domain |

Other fields (`minDomains`, `matchLabelKeys`, the node policies) are in the Spread rules module.

### What skew means

The scheduler counts, for each domain, the Pods that match `labelSelector`. The **skew** of a placement is the number of matching Pods in the target domain after the new Pod is added, minus the smallest count in any domain (the **global minimum**). With `DoNotSchedule`, a node is feasible only if the skew would be at most `maxSkew`.

Example: three zones hold 3, 2 and 2 `web` Pods, and `maxSkew` is 1. The global minimum is 2.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 270" role="img" aria-label="Three zone columns. Zone-a holds three web Pods, zone-b holds two, zone-c holds two. The smallest count is two. A new Pod placed in zone-a would make four, a skew of two, which is rejected. Placed in zone-b or zone-c it would make three, a skew of one, which is allowed.">
    <text class="edge-label" x="360" y="20">maxSkew 1: where may the next web Pod go?</text>
    <g class="node node--muted"><rect x="20" y="34" width="200" height="130" rx="8" /></g>
    <text class="edge-label" x="120" y="54">zone-a</text>
    <g class="node node--proc"><rect x="85" y="64" width="70" height="24" rx="5" /><text x="120" y="76">web</text></g>
    <g class="node node--proc"><rect x="85" y="94" width="70" height="24" rx="5" /><text x="120" y="106">web</text></g>
    <g class="node node--proc"><rect x="85" y="124" width="70" height="24" rx="5" /><text x="120" y="136">web</text></g>
    <g class="node node--muted"><rect x="260" y="34" width="200" height="130" rx="8" /></g>
    <text class="edge-label" x="360" y="54">zone-b</text>
    <g class="node node--proc"><rect x="325" y="64" width="70" height="24" rx="5" /><text x="360" y="76">web</text></g>
    <g class="node node--proc"><rect x="325" y="94" width="70" height="24" rx="5" /><text x="360" y="106">web</text></g>
    <g class="node node--muted"><rect x="500" y="34" width="200" height="130" rx="8" /></g>
    <text class="edge-label" x="600" y="54">zone-c</text>
    <g class="node node--proc"><rect x="565" y="64" width="70" height="24" rx="5" /><text x="600" y="76">web</text></g>
    <g class="node node--proc"><rect x="565" y="94" width="70" height="24" rx="5" /><text x="600" y="106">web</text></g>
    <g class="node node--call"><rect x="20" y="182" width="200" height="36" rx="6" /><text x="120" y="200">4 - 2: skew 2, no</text></g>
    <g class="node node--ok"><rect x="260" y="182" width="200" height="36" rx="6" /><text x="360" y="200">3 - 2: skew 1, ok</text></g>
    <g class="node node--ok"><rect x="500" y="182" width="200" height="36" rx="6" /><text x="600" y="200">3 - 2: skew 1, ok</text></g>
    <text class="edge-label" x="360" y="250">skew = Pods in the target zone after placing, minus the fewest in any zone</text>
  </svg>
  <figcaption>Only the zones that are not ahead of the others may take the next Pod</figcaption>
</figure>

With `ScheduleAnyway` the same rule is not a barrier. The scheduler still places the Pod, but gives higher scores to the domains that reduce the skew. That score is combined with the other scoring rules (such as the resource strategy), so it is a strong hint and not a guarantee.

## In a Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 6
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      topologySpreadConstraints:
      - maxSkew: 1
        topologyKey: topology.kubernetes.io/zone
        whenUnsatisfiable: DoNotSchedule
        labelSelector:
          matchLabels:
            app: web
      - maxSkew: 1
        topologyKey: kubernetes.io/hostname
        whenUnsatisfiable: ScheduleAnyway
        labelSelector:
          matchLabels:
            app: web
      containers:
      - name: web
        image: nginx:1.29
```

Zones are a hard rule here: the replicas never get more than one apart between zones. Nodes are a soft rule: inside a zone, the scheduler prefers emptier nodes but does not leave a Pod pending for it.

Points to remember:

- Put the same constraints on every Pod of the group. In a workload the Pod template does that for you; mixed constraints make the result hard to reason about.
- **The `labelSelector` should match the Pod's own labels.** The new Pod is counted only if it matches. If it does not, placing it never changes the counts, so many such Pods may pile up on one node and the constraint seems to do nothing.
- Use the standard label keys (`topology.kubernetes.io/zone`, `kubernetes.io/hostname`), not private ones like `zone`. Something must label all the nodes of a domain consistently; clouds do this for the standard labels.
- Only Pods in the same namespace as the new Pod are counted.

## Several constraints

When a Pod has more than one constraint they are ANDed: a node must satisfy every `DoNotSchedule` constraint. There may be only one constraint for each pair of `topologyKey` and `whenUnsatisfiable`: you cannot have two `DoNotSchedule` constraints on the same key, but one of each kind on the same key is allowed.

Constraints can leave no node at all. Take two zones and three nodes: node-1 and node-2 in zone-a, node-3 in zone-b, holding 2, 1 and 2 `web` Pods. A new Pod with `maxSkew: 1` on both the zone and the hostname:

| Constraint | Allowed targets |
|---|---|
| zone: counts are 3 (zone-a) and 2 (zone-b) | zone-b only (zone-a would make 4 against a minimum of 2) |
| hostname: counts are 2, 1 and 2 | node-2 only (any other node would make 3 against a minimum of 1) |

Node-2 is in zone-a and the zone rule needs zone-b, so the intersection is empty and the Pod stays `Pending`. Raise `maxSkew` on one of them, or change one constraint to `ScheduleAnyway`. While debugging a stuck rollout you may also delete an existing Pod to rebalance by hand.

## Spreading, anti-affinity or something else

| You want | Use |
|---|---|
| even spread, any number of replicas | topology spread constraints |
| strictly one per domain, nothing else | required anti-affinity |
| stay near another service | pod affinity |
| keep a class of Pods off certain nodes | taints |

> **Key idea:** a topology spread constraint keeps the count of matching Pods in each domain within `maxSkew` of the emptiest domain; `DoNotSchedule` filters nodes and `ScheduleAnyway` only scores them, and several constraints are ANDed, so make sure they can be satisfied together.
