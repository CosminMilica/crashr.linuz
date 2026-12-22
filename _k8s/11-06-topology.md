---
title: "Topology"
order: 6
level: workload-api
summary: "Keeping a whole group in one rack or zone: scheduling constraints, the placement algorithm and its scoring plugins."
topics: ["schedulingConstraints", "placement", "TopologyPlacementGenerator", "percentageOfPlacementsToScore"]
takeaways:
  - "Topology-aware scheduling puts every Pod of a group on nodes sharing one value of a node label, such as a rack."
  - "In v1.38 a group may carry one topology constraint, it is immutable, and nodes without the label are never used."
  - "If the gate is off on the API server, the field is silently dropped, so check that it is on the PodGroup."
  - "The scheduler generates one placement per label value, scores them and prefers tight packing and the most Pods."
  - "Pair topology with `gang`; late replacements are forced into the domain where the group already runs, even if it is full."
---

## Together, and also close

A gang guarantees that the Pods start together. It does not say where. For training jobs that exchange large amounts of data the location matters as much: Pods in one rack talk faster than Pods spread over a zone. **Topology-aware scheduling** (TAS) adds the second rule: all Pods of a group must land in one topology domain, such as a rack or a zone.

TAS is beta since v1.38, behind the `TopologyAwareWorkloadScheduling` feature gate, which is off by default. It depends on `GenericWorkload` and must be enabled on both `kube-apiserver` and `kube-scheduler`.

## Declaring a constraint

A PodGroup (or a Workload template) can carry `spec.schedulingConstraints`. A topology constraint names a node label. The scheduler puts every Pod of the group on nodes that share the same value of that label.

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata:
  name: trainer-workers-1
  namespace: ml
spec:
  schedulingPolicy:
    gang:
      minCount: 4
  schedulingConstraints:
    topology:
    - key: net.example.com/rack
```

| Rule | Detail |
|---|---|
| The key is any node label | Kubernetes does not require a hierarchy of labels; `topology.kubernetes.io/zone` or your own rack label both work |
| One constraint per group | in v1.38 the `topology` list may hold a single entry |
| Unlabeled nodes are outside every domain | a node without the label (or with an empty value) is never used; if no labeled node can host the group, the Pods stay Pending |
| Immutable | to change it, recreate the PodGroup; a template's constraints are copied into each new group |

> **Note:** The constraint takes effect only with the placement algorithm below. If the gate is off on the API server, the field is silently dropped when a controller creates the object, so check that it is really present on the PodGroup.

## How the scheduler chooses a domain

When a group has constraints, the scheduler does not walk the Pods straight over all nodes. It uses the **placement** algorithm, a three-phase loop built from plugins.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="Three phases. Generate: nodes are grouped by the value of the topology key into candidate placements such as rack-1 and rack-2. Check: for each candidate, the normal group algorithm tests whether the Pods fit. Score: the feasible candidates are scored and the best one is chosen.">
    <defs><marker id="tp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 35H248" marker-end="url(#tp-head)" />
    <path class="edge" d="M460 35H488" marker-end="url(#tp-head)" />
    <g class="node node--proc"><rect x="1" y="15" width="218" height="40" rx="8" /><text x="110" y="35">1 generate</text></g>
    <g class="node node--proc"><rect x="250" y="15" width="208" height="40" rx="8" /><text x="354" y="35">2 check</text></g>
    <g class="node node--ok"><rect x="490" y="15" width="208" height="40" rx="8" /><text x="594" y="35">3 score and pick</text></g>
    <text class="edge-label" x="110" y="85">one per label value</text>
    <text class="edge-label" x="354" y="85">do the Pods fit in it?</text>
    <text class="edge-label" x="594" y="85">best feasible one wins</text>
    <text class="edge-label" x="110" y="125">TopologyPlacementGenerator</text>
    <text class="edge-label" x="354" y="125">PlacementFeasible</text>
    <text class="edge-label" x="594" y="125">PlacementScorePlugin</text>
  </svg>
  <figcaption>A candidate placement is a subset of nodes: all the nodes that share one value of the topology key</figcaption>
</figure>

Three built-in plugins do the work:

| Plugin | Phase | What it does |
|---|---|---|
| `TopologyPlacementGenerator` | generate | groups nodes by the distinct values of the key |
| `NodeResourcesFit` | score | prefers the placement that packs resources tightest (`MostAllocated`), using the resource weights of the normal per-Pod plugin |
| `PodGroupPodsCount` | score | prefers the placement that can seat the most Pods of the group |

If no placement is feasible, the group is unschedulable and workload-aware preemption may run. Preemption respects the constraint: it removes only victims whose removal lets the whole group fit inside one domain.

### Gang or basic

With a `gang` policy the scheduler proves that at least `minCount` Pods fit into the domain before committing anything. That is the recommended pairing.

With `basic` the result can be uneven. The scheduler may see only the Pods that exist when the cycle starts, so it checks feasibility for those alone. If you must use `basic`, hold the Pods back with scheduling gates until all of them are queued.

In both policies, Pods that arrive after others are placed (for example, replacements) are forced into the domain where the group already runs. If that domain is full they stay Pending, even if another rack has room and even if that leaves fewer than `minCount` running.

## Tuning the scoring

Two knobs live in `KubeSchedulerConfiguration`. The weights decide how much packing and Pod count matter; they default to 1 each. The percentage limits how many feasible placements the scheduler scores when a key has many values.

```yaml
apiVersion: kubescheduler.config.k8s.io/v1
kind: KubeSchedulerConfiguration
percentageOfPlacementsToScore: 40
profiles:
- schedulerName: default-scheduler
  plugins:
    placementScore:
      enabled:
      - name: PodGroupPodsCount
        weight: 3
      - name: NodeResourcesFit
        weight: 1
```

`percentageOfPlacementsToScore` is a whole number from 0 to 100 and the placement counterpart of `percentageOfNodesToScore`. If the scheduler generates 500 placements and the value is 30, it stops after 150 feasible ones, and it always looks for at least one. A profile may override the global value. At 0 or unset, the scheduler picks a percentage itself: 100% for tiny searches, falling to 10% around a sum of 5000 nodes across placements, and never below 5%.

> **Key idea:** A topology constraint names one node label and forces the whole group into one value of it; the scheduler generates a candidate placement per value, checks that the group fits, scores the feasible ones, and keeps late replacements in the same domain.
