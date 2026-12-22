---
title: "Scoring & tuning"
order: 9
level: scheduling
summary: "Cluster-level scheduler settings: how many nodes to score, spreading or packing by resource use, bin packing of extended resources, batching of equal Pods and the retry timers."
topics: ["percentageOfNodesToScore", "MostAllocated", "RequestedToCapacityRatio", "OpportunisticBatching"]
takeaways:
  - "`percentageOfNodesToScore` stops the search early, trading placement quality for speed; leave it alone below a few hundred nodes."
  - "`LeastAllocated` (default) spreads load, while `MostAllocated` packs Pods so a node autoscaler can empty and remove nodes."
  - "`RequestedToCapacityRatio` scores resources by a shape curve; rising scores pack, swapped scores spread."
  - "Packing puts more Pods in one failure domain, so pair it with spread constraints for workloads that must not share nodes."
  - "Opportunistic batching reuses scoring for identical back-to-back Pods, but not with affinity or spread constraints."
---

These settings belong to whoever runs the scheduler. They go in the scheduler's `KubeSchedulerConfiguration` file (see the Framework module) and change how all Pods are placed. On a managed cluster you may not be able to set them.

## How many nodes to score

On a large cluster, checking every node for every Pod costs time. The scheduler can stop searching as soon as it has found *enough* feasible nodes and score only those. The limit is `percentageOfNodesToScore`, a whole number from 0 to 100, set globally or per profile (the profile value wins).

| Value | Meaning |
|---|---|
| not set or `0` | use the built-in formula |
| `1` to `99` | stop after that percentage of all nodes proved feasible |
| `100` (or higher) | score every feasible node |

The built-in formula falls in a straight line: 50% for a cluster of 100 nodes down to 10% for 5000 nodes, and never below 5%. There is also a floor of 100 nodes: with fewer feasible nodes the scheduler looks at all of them, whatever you set.

```yaml
apiVersion: kubescheduler.config.k8s.io/v1
kind: KubeSchedulerConfiguration
percentageOfNodesToScore: 20
profiles:
- schedulerName: default-scheduler
```

With 2000 nodes this stops the search at 400 feasible nodes. Changing the file needs a scheduler restart.

The trade is speed against quality. A node that would have scored best may never be offered to the scoring step. So:

- up to a few hundred nodes, leave the default: changing it will not help;
- do not go below 10% unless placement speed matters more than quality and "any feasible node" is fine for you.

### Fair coverage

To avoid always starting with the same nodes, the scheduler walks the node list round-robin: the next Pod starts where the last search ended. When nodes are in several zones it alternates between zones. With zone 1 = nodes 1 to 4 and zone 2 = nodes 5 and 6, the order of examination is 1, 5, 2, 6, 3, 4, and then it starts over.

## Spread or pack: the resource strategy

Besides the rules in the Pod, the `NodeResourcesFit` plugin scores every node by how full it would be. The strategy is a setting:

| Strategy | Prefers | Use it for |
|---|---|---|
| `LeastAllocated` (default, CPU and memory with equal weight) | emptier nodes | spreading load, leaving headroom on every node |
| `MostAllocated` | fuller nodes | packing, so that some nodes become empty and a node autoscaler can remove them (the Autoscaling section) |
| `RequestedToCapacityRatio` | whatever curve you draw | packing or spreading scarce extended resources, such as accelerators |

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 240" role="img" aria-label="Two panels for the same two nodes. Node-a would be 30 percent used and node-b 70 percent used. With LeastAllocated, node-a ranks higher, which spreads load. With MostAllocated, node-b ranks higher, which packs the nodes.">
    <text class="edge-label" x="180" y="22">LeastAllocated</text>
    <g class="node node--muted"><rect x="20" y="44" width="200" height="30" rx="5" /></g>
    <g class="node node--proc"><rect x="20" y="44" width="60" height="30" rx="5" /></g>
    <text class="edge-label" x="275" y="63">node-a 30%</text>
    <g class="node node--muted"><rect x="20" y="90" width="200" height="30" rx="5" /></g>
    <g class="node node--proc"><rect x="20" y="90" width="140" height="30" rx="5" /></g>
    <text class="edge-label" x="275" y="109">node-b 70%</text>
    <g class="node node--ok"><rect x="20" y="140" width="320" height="40" rx="6" /><text x="180" y="160">node-a ranks higher</text></g>
    <text class="edge-label" x="180" y="215">spreads load, keeps headroom</text>
    <text class="edge-label" x="540" y="22">MostAllocated</text>
    <g class="node node--muted"><rect x="380" y="44" width="200" height="30" rx="5" /></g>
    <g class="node node--proc"><rect x="380" y="44" width="60" height="30" rx="5" /></g>
    <text class="edge-label" x="635" y="63">node-a 30%</text>
    <g class="node node--muted"><rect x="380" y="90" width="200" height="30" rx="5" /></g>
    <g class="node node--proc"><rect x="380" y="90" width="140" height="30" rx="5" /></g>
    <text class="edge-label" x="635" y="109">node-b 70%</text>
    <g class="node node--ok"><rect x="380" y="140" width="320" height="40" rx="6" /><text x="540" y="160">node-b ranks higher</text></g>
    <text class="edge-label" x="540" y="215">packs nodes, frees the others</text>
  </svg>
  <figcaption>The same two nodes, ranked in opposite ways by the two strategies</figcaption>
</figure>

### MostAllocated

The plugin scores each node by the utilization it would have with the new Pod, as a weighted average over the listed resources. Weights go from 1 to 100 (a missing weight is 1):

```yaml
apiVersion: kubescheduler.config.k8s.io/v1
kind: KubeSchedulerConfiguration
profiles:
- schedulerName: default-scheduler
  pluginConfig:
  - name: NodeResourcesFit
    args:
      scoringStrategy:
        type: MostAllocated
        resources:
        - name: cpu
          weight: 1
        - name: memory
          weight: 1
        - name: example.com/gpu
          weight: 3
```

Here GPU use counts three times as much as CPU or memory. The scheduler picks the node with the highest average, which fills nodes one after another.

### RequestedToCapacityRatio

This strategy applies a **shape**: a list of points `utilization` (0 to 100) and `score` (0 to 10), joined by straight lines. The score of a resource is read from the curve at the utilization the node would reach.

```yaml
apiVersion: kubescheduler.config.k8s.io/v1
kind: KubeSchedulerConfiguration
profiles:
- schedulerName: default-scheduler
  pluginConfig:
  - name: NodeResourcesFit
    args:
      scoringStrategy:
        type: RequestedToCapacityRatio
        resources:
        - name: example.com/gpu
          weight: 5
        - name: cpu
          weight: 3
        - name: memory
          weight: 1
        requestedToCapacityRatio:
          shape:
          - utilization: 0
            score: 0
          - utilization: 100
            score: 10
```

The shape above rises with use, which packs. Swap the two scores (0 gets 10, 100 gets 0) and it spreads instead. Every resource in the list shares the one shape. If you list only the extended resources, CPU and memory do not count in this plugin at all; add them to the list to include them.

A worked example. A Pod needs 1 GPU, 2 CPU and 256Mi. On a node, after adding the Pod, the GPUs would be 75% used, the CPUs 37.5% and the memory 50%. Reading the shape and rounding down gives scores 7, 3 and 5. The node's score is the weighted average: (7 x 5 + 3 x 3 + 5 x 1) / (5 + 3 + 1) = 49 / 9, about 5. A node on which the GPUs would be 25% used scores 2 for them and ranks lower on that part.

> **Note:** packing and spreading pull in opposite directions. Packing saves nodes but puts more Pods in the same failure domain; combine it with spread constraints or anti-affinity for the workloads that must not share a node. Packing whole groups of Pods in one topology domain is a different feature, in the Workloads & gang scheduling section.

## Opportunistic batching

When thousands of identical Pods arrive (a large Job, a big scale-up), the scheduler repeats the same filter and score work for each. **Opportunistic batching** reuses it: it caches the result of one Pod and serves the next Pods of the same kind from it, putting the chosen node's updated score back into the candidate list when the next Pod still fits there. If that fails, the cache is thrown away. The cache also expires after half a second. It is beta since v1.35 and on by default (feature gate `OpportunisticBatching`).

It applies only to Pods that arrive back to back and have equal scheduling needs, and only if they have:

- no inter-Pod affinity or anti-affinity;
- no topology spread constraints;
- no DRA resource claims, and no extended resources backed by DRA.

The configuration must also not get in the way: switch the default topology spread off (an empty defaults list, see the Spread rules module) and set `ignorePreferredTermsOfExistingPods: true` in the `InterPodAffinity` plugin arguments. Custom plugins have to implement the `Signature` extension point. If running Pods have affinity rules that match the new Pods' labels, batching may bring little. The conditions are expected to change over time.

## Retry timers and parallelism

A Pod that could not be placed is retried with a backoff. These top-level settings control it:

| Setting | Default | Meaning |
|---|---|---|
| `podInitialBackoffSeconds` | 1 | first wait for an unschedulable Pod |
| `podMaxBackoffSeconds` | 10 | the longest wait, must be above the initial one |
| `parallelism` | 16 | how many parallel workers the scheduling algorithms use |

> **Key idea:** `percentageOfNodesToScore` trades placement quality for speed on large clusters (leave it alone below a few hundred nodes), the `NodeResourcesFit` strategy decides whether the scheduler spreads (`LeastAllocated`, default) or packs (`MostAllocated`, `RequestedToCapacityRatio`), and batching speeds up bursts of identical Pods.
