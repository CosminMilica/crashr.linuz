---
title: "Spread rules"
order: 6
level: scheduling
summary: "The finer points of topology spread: minDomains, which nodes count (affinity and taint policies), matchLabelKeys per revision, cluster-wide defaults and the known limits."
topics: ["minDomains", "nodeTaintsPolicy", "matchLabelKeys", "defaultConstraints"]
takeaways:
  - "Nodes missing a `topologyKey` label are skipped, and only Pods in the Pod's own namespace are counted."
  - "`nodeAffinityPolicy` defaults to `Honor` and `nodeTaintsPolicy` to `Ignore`; tainted nodes count unless you set `Honor`."
  - "`minDomains` above the domain count treats the minimum as 0, so a workload waits until enough failure domains exist."
  - "`matchLabelKeys: [pod-template-hash]` spreads each revision on its own during a rolling update."
  - "With no config the scheduler still spreads softly: `maxSkew` 3 per hostname and 5 per zone, both `ScheduleAnyway`."
---

## Which nodes take part

Before the scheduler computes a skew, it decides which nodes and domains are in the calculation. A wrong guess here is the usual reason why a spread constraint "does the wrong thing".

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="Five boxes in a row show which nodes are counted for a spread constraint. All nodes first pass the check that they have every topologyKey label. Then the node affinity policy decides whether the Pod's selector and affinity must match; its default is Honor. Then the node taints policy decides whether tolerated taints matter; its default is Ignore. The last box counts matching Pods per domain.">
    <defs><marker id="sr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="20" width="120" height="50" rx="6" /><text x="70" y="45">all nodes</text></g>
    <g class="node node--call"><rect x="155" y="20" width="120" height="50" rx="6" /><text x="215" y="38">has every</text><text x="215" y="56">topologyKey</text></g>
    <g class="node node--call"><rect x="300" y="20" width="120" height="50" rx="6" /><text x="360" y="38">affinity</text><text x="360" y="56">must match</text></g>
    <g class="node node--call"><rect x="445" y="20" width="120" height="50" rx="6" /><text x="505" y="38">taints</text><text x="505" y="56">tolerated</text></g>
    <g class="node node--ok"><rect x="590" y="20" width="120" height="50" rx="6" /><text x="650" y="38">count Pods</text><text x="650" y="56">per domain</text></g>
    <path class="edge" d="M130 45H153" marker-end="url(#sr-head)" />
    <path class="edge" d="M275 45H298" marker-end="url(#sr-head)" />
    <path class="edge" d="M420 45H443" marker-end="url(#sr-head)" />
    <path class="edge" d="M565 45H588" marker-end="url(#sr-head)" />
    <text class="edge-label" x="215" y="104">always</text>
    <text class="edge-label" x="360" y="104">default: Honor</text>
    <text class="edge-label" x="505" y="104">default: Ignore</text>
  </svg>
  <figcaption>Nodes drop out of the count at each step; two of the steps are policies you can set</figcaption>
</figure>

| Field | Values | Default | Meaning |
|---|---|---|---|
| `nodeAffinityPolicy` | `Honor`, `Ignore` | `Honor` | `Honor`: only nodes that match the Pod's `nodeSelector` and node affinity are counted; `Ignore`: all nodes are |
| `nodeTaintsPolicy` | `Honor`, `Ignore` | `Ignore` | `Honor`: untainted nodes, and tainted nodes the Pod tolerates, are counted; `Ignore`: all nodes are |

Both fields are stable since v1.33. Typical use: a Pod restricted by node affinity to zones a and b, in a cluster that also has zone-c. With the default `Honor`, zone-c is outside the calculation. Without that, zone-c with no matching nodes would hold zero Pods, the global minimum would stay at 0, and the other zones would be stuck at `maxSkew` Pods.

Two more rules shape the count:

- **Nodes without the label are skipped.** A node needs all the `topologyKey` labels of all the constraints. A node that lacks one (or has a typo such as `zone-typo`) is not a candidate, and the Pods on it do not count.
- **Only the Pod's own namespace** is looked at.

## minDomains

`minDomains` says how many domains must exist for the constraint to be happy. It needs `whenUnsatisfiable: DoNotSchedule`, must be above 0, and is stable (since v1.30).

When the number of eligible domains is **below** `minDomains`, the scheduler treats the global minimum as 0. When there are at least that many domains, the field has no effect. Without it the behavior is as if `minDomains` were 1.

Example: `maxSkew: 1`, `minDomains: 3`, and a cluster that has only two zones. After one Pod in each zone, a third Pod would make a zone's count 2 against a minimum of 0, a skew of 2. It stays `Pending` until a third zone appears. That is the point: you refuse to run a workload with fewer failure domains than you need, and a node autoscaler that understands the rule can add the missing domain.

## matchLabelKeys: one revision at a time

`matchLabelKeys` is a list of label keys. The values of these labels are copied from the new Pod and added to the `labelSelector`, so only Pods with the same values are counted. With a Deployment the key is `pod-template-hash`, which differs for each revision. During a rolling update every revision is then spread on its own, and the old Pods do not distort the new count.

```yaml
topologySpreadConstraints:
- maxSkew: 1
  topologyKey: kubernetes.io/hostname
  whenUnsatisfiable: DoNotSchedule
  labelSelector:
    matchLabels:
      app: web
  matchLabelKeys:
  - pod-template-hash
```

Rules: `labelSelector` must be set (the field does nothing without it), the same key may not appear in both, and keys that the Pod does not have are ignored. The field is beta since v1.27 and on by default (feature gate `MatchLabelKeysInPodTopologySpread`). Since v1.34 the API server merges the labels into the selector when the Pod is created; this is beta and on by default (feature gate `MatchLabelKeysInPodTopologySpreadSelectorMerge`).

> **Note:** do not use it with labels you edit directly on running Pods. The merged selector is built at creation, so a later edit is not reflected in it.

## Cluster-wide defaults

A constraint list can also be set for the whole cluster, in the `PodTopologySpread` plugin of the scheduler configuration. These defaults apply to a Pod only if both are true: it defines no `topologySpreadConstraints` of its own, and it belongs to a Service, ReplicaSet, StatefulSet or ReplicationController (the selector is derived from that owner, so `labelSelector` must stay empty in the defaults).

Even if you configure nothing, the scheduler behaves as if it had this list (stable):

| `topologyKey` | `maxSkew` | `whenUnsatisfiable` |
|---|---|---|
| `kubernetes.io/hostname` | 3 | `ScheduleAnyway` |
| `topology.kubernetes.io/zone` | 5 | `ScheduleAnyway` |

That is why replicas already spread out a little with no configuration. Both are soft rules. The old `SelectorSpread` plugin that did something similar is off by default. Nodes that lack these labels are not scored by the plugin, so if your nodes do not all carry both, define your own constraints.

To set your own defaults (a scheduler configuration file, not a normal Kubernetes object):

```yaml
apiVersion: kubescheduler.config.k8s.io/v1
kind: KubeSchedulerConfiguration
profiles:
- schedulerName: default-scheduler
  pluginConfig:
  - name: PodTopologySpread
    args:
      defaultingType: List
      defaultConstraints:
      - maxSkew: 1
        topologyKey: topology.kubernetes.io/zone
        whenUnsatisfiable: ScheduleAnyway
```

`defaultingType: List` means "use my list"; the other value, `System`, is the built-in table above. An empty list with `List` switches defaults off.

## Limits to know

- **Removals are not checked.** The scheduler only decides at placement time. Scaling a Deployment down can leave the Pods uneven. A rebalancing tool such as the Descheduler (a separate project) can move Pods again.
- **It only knows domains that have nodes.** If a node pool is scaled to zero, its zone does not exist for the scheduler, so it will not be counted until a node appears there. Use a node autoscaler that knows about spread constraints and the full set of domains (see the Autoscaling section).
- **Pods that do not match their own selector** do not count themselves, as described in the Spreading module.
- **Tainted nodes** with the default `Ignore` policy are counted even if the Pod cannot run there. That can hold the minimum low; set `nodeTaintsPolicy: Honor` if it hurts.

> **Key idea:** the skew is computed only over nodes that have all the topology labels and, by the two policies, match the Pod's affinity (default `Honor`) and tolerate their taints (default `Ignore`); add `minDomains` to demand enough domains, `matchLabelKeys: [pod-template-hash]` to spread each revision on its own, and remember the built-in soft defaults.
