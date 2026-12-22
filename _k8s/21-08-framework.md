---
title: "Framework"
order: 8
level: scheduling
summary: "How the scheduler is built from plugins at extension points, the scheduling and binding cycles, queueing hints, profiles, running several schedulers and hardening the scheduler."
topics: ["scheduling framework", "profiles", "schedulerName", "KubeSchedulerConfiguration"]
takeaways:
  - "The scheduling cycle picks a node one Pod at a time; the binding cycle writes it and may run in parallel."
  - "Filter, score, `Reserve`, `Permit` and `Bind` are plugin extension points, and preemption lives in `PostFilter`."
  - "`Permit` can approve, deny or wait with a timeout, and a timed-out wait becomes a deny."
  - "One scheduler process can hold several profiles chosen by `spec.schedulerName`; empty means `default-scheduler`."
  - "A Pod stuck `Pending` with no `FailedScheduling` event usually names a `schedulerName` that does not exist."
---

## Everything is a plugin

kube-scheduler has a small core and a long list of **plugins**. Resource fit, node affinity, taints, spreading, volume binding and preemption are all plugins, compiled into the scheduler and called at fixed **extension points**. A plugin can implement several points. Most are enabled by default. The design is called the scheduling framework (stable).

The work for one Pod is split in two cycles:

- The **scheduling cycle** chooses a node. Cycles run one at a time, so decisions are made against a consistent picture.
- The **binding cycle** writes the decision to the API server. Binding cycles may run in parallel, because they mostly wait for the network.

If either cycle fails (the Pod is unschedulable, an error occurs, a plugin says no), the Pod goes back to the queue and is retried.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 350" role="img" aria-label="The extension points in order. In the queue: PreEnqueue and QueueSort. In the scheduling cycle: PreFilter, Filter, PostFilter, PreScore and Score, then NormalizeScore, Reserve and Permit. In the binding cycle: PreBind, Bind and PostBind. Elbow arrows join the rows.">
    <defs><marker id="fw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="30" width="128" height="44" rx="6" /><text x="74" y="52">PreEnqueue</text></g>
    <g class="node node--proc"><rect x="153" y="30" width="128" height="44" rx="6" /><text x="217" y="52">QueueSort</text></g>
    <text class="edge-label" x="500" y="56">the queue</text>
    <g class="node node--call"><rect x="10" y="118" width="128" height="44" rx="6" /><text x="74" y="140">PreFilter</text></g>
    <g class="node node--call"><rect x="153" y="118" width="128" height="44" rx="6" /><text x="217" y="140">Filter</text></g>
    <g class="node node--muted"><rect x="296" y="118" width="128" height="44" rx="6" /><text x="360" y="140">PostFilter</text></g>
    <g class="node node--call"><rect x="439" y="118" width="128" height="44" rx="6" /><text x="503" y="140">PreScore</text></g>
    <g class="node node--call"><rect x="582" y="118" width="128" height="44" rx="6" /><text x="646" y="140">Score</text></g>
    <g class="node node--call"><rect x="10" y="206" width="128" height="44" rx="6" /><text x="74" y="220">Normalize</text><text x="74" y="238">Score</text></g>
    <g class="node node--call"><rect x="153" y="206" width="128" height="44" rx="6" /><text x="217" y="228">Reserve</text></g>
    <g class="node node--call"><rect x="296" y="206" width="128" height="44" rx="6" /><text x="360" y="228">Permit</text></g>
    <text class="edge-label" x="575" y="228">end of scheduling cycle</text>
    <g class="node node--ok"><rect x="10" y="294" width="128" height="44" rx="6" /><text x="74" y="316">PreBind</text></g>
    <g class="node node--ok"><rect x="153" y="294" width="128" height="44" rx="6" /><text x="217" y="316">Bind</text></g>
    <g class="node node--ok"><rect x="296" y="294" width="128" height="44" rx="6" /><text x="360" y="316">PostBind</text></g>
    <text class="edge-label" x="575" y="316">binding cycle, in parallel</text>
    <path class="edge" d="M138 52H151" marker-end="url(#fw-head)" />
    <path class="edge" d="M217 74V96H74V116" marker-end="url(#fw-head)" />
    <path class="edge" d="M138 140H151" marker-end="url(#fw-head)" />
    <path class="edge" d="M281 140H294" marker-end="url(#fw-head)" />
    <path class="edge" d="M424 140H437" marker-end="url(#fw-head)" />
    <path class="edge" d="M567 140H580" marker-end="url(#fw-head)" />
    <path class="edge" d="M646 162V184H74V204" marker-end="url(#fw-head)" />
    <path class="edge" d="M138 228H151" marker-end="url(#fw-head)" />
    <path class="edge" d="M281 228H294" marker-end="url(#fw-head)" />
    <path class="edge" d="M360 250V272H74V292" marker-end="url(#fw-head)" />
    <path class="edge" d="M138 316H151" marker-end="url(#fw-head)" />
    <path class="edge" d="M281 316H294" marker-end="url(#fw-head)" />
  </svg>
  <figcaption>The extension points in order; PostFilter (grey) runs only when Filter leaves no node</figcaption>
</figure>

## The extension points

| Point | Used for | Typical plugin or example |
|---|---|---|
| `PreEnqueue` | decide if the Pod may enter the active queue at all | scheduling gates |
| `QueueSort` | order the queue (exactly one plugin) | priority order |
| `PreFilter` | prepare data about the Pod, or check a condition of the Pod or cluster; an error aborts the cycle | |
| `Filter` | drop nodes that cannot run the Pod; nodes may be checked in parallel, and the first plugin that rejects a node ends its check | resource fit, node affinity, taints |
| `PostFilter` | called only if no node is feasible | preemption |
| `PreScore` | build shared state for scoring | |
| `Score` | give each feasible node a number | spread, bin packing, preferred affinity |
| `NormalizeScore` | rescale a plugin's own scores to the common range before the weighted sum | |
| `Reserve` | claim the resources on the chosen node in the scheduler's memory; `Unreserve` undoes it if anything later fails | volume binding |
| `Permit` | last step of the scheduling cycle: approve, deny, or wait with a timeout | a plugin that must delay or hold binding |
| `PreBind` | work before binding, e.g. make a volume available | |
| `Bind` | write the binding; the first plugin that handles the Pod ends the step | |
| `PostBind` | information only, cleanup after a successful bind | |

Details that matter:

- **Reserve and Unreserve.** Reserve exists to avoid races while the scheduler waits for the bind to succeed. If Reserve or any later step fails, `Unreserve` runs on all Reserve plugins in reverse order; it must be safe to repeat and must not fail.
- **Permit** has three outcomes. *Approve*: go on to binding. *Deny*: back to the queue, and Unreserve runs. *Wait*: the Pod is parked while its binding cycle blocks, until approved; when the timeout expires, wait turns into deny.
- **PostFilter** is where preemption happens: it tries to make room by evicting Pods of lower priority (the Priority & eviction section).
- **Storage capacity scoring** (beta since v1.37, on by default, feature gate `StorageCapacityScoring`): the volume plugin also scores nodes by the free capacity of their storage, for CSI volumes that report capacity, including local storage run by a CSI driver. It replaces the older `VolumeCapacityPriority` gate.

### Queueing hints

A Pod that was rejected waits. When should it be retried? Retrying all of them on every cluster event is expensive. Each plugin therefore registers the events that might help it, and a **QueueingHint** callback looks at an event and answers whether this Pod is now worth trying (stable since v1.34, feature gate `SchedulerQueueingHints`). A **PreQueueingHint** goes one step earlier: once per event it narrows down which waiting Pods the hint needs to check at all (beta since v1.38 and on by default, alpha in v1.37, feature gate `SchedulerPreQueueingHints`). A plugin without one keeps checking every Pod it rejected.

## Profiles

One scheduler process can act as several schedulers. A **profile** is a name plus a plugin set; a Pod picks one by `spec.schedulerName`, and a Pod with no name uses `default-scheduler`. Profiles are set in the scheduler's configuration file, a `KubeSchedulerConfiguration`:

```yaml
apiVersion: kubescheduler.config.k8s.io/v1
kind: KubeSchedulerConfiguration
profiles:
- schedulerName: default-scheduler
- schedulerName: batch-scheduler
  pluginConfig:
  - name: NodeAffinity
    args:
      addedAffinity:
        requiredDuringSchedulingIgnoredDuringExecution:
          nodeSelectorTerms:
          - matchExpressions:
            - key: pool
              operator: In
              values: ["batch"]
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: nightly-report
spec:
  schedulerName: batch-scheduler
  containers:
  - name: report
    image: busybox:1.37
    command: ["sleep", "3600"]
```

`addedAffinity` (beta since v1.20) adds a hard node affinity to every Pod of that profile, on top of what the Pod says itself. It is invisible in the Pod, so name the labels after the profile to avoid surprises. A profile can also enable and disable plugins per extension point under `plugins` (with a `multiPoint` shortcut for all the points a plugin supports), and pass settings to a plugin under `pluginConfig`. If you set a QueueSort plugin, it must be the same in every profile, because they share one queue.

> **Note:** profiles in the same process share one queue and one cache of the cluster, so they never take the same room twice.

## More than one scheduler

| Situation | How to do it |
|---|---|
| Survive the loss of the scheduler | run several replicas of the same scheduler with **leader election** on (`leaderElection.leaderElect: true` in the configuration): one is active, the others wait and take over |
| Different rules for different workloads | one process with several profiles (best); or several separate processes |
| Separate processes, or a third-party scheduler next to kube-scheduler | they do not coordinate and could overcommit a node, so give each one its own **disjoint set of nodes**, for example with node affinity |

Check the documentation of a custom scheduler: some run active-active, some bring their own leader election.

## Hardening the scheduler

A misconfigured scheduler can aim Pods at chosen nodes, evict the neighbours or starve the cluster, which also helps an attacker who wants to abuse an autoscaler. The main settings:

| Setting | Recommendation |
|---|---|
| authentication kubeconfig | provide a proper one, with strict file permissions, so that authentication stays consistent with the API server |
| `authentication-tolerate-lookup-failure`, `authentication-skip-lookup` | `false`: always read the authentication config from the API server |
| profiling (`enableProfiling` in the debugging configuration) | `false` on production clusters: it can leak information or allow denial of service |
| `bind-address` | `localhost`, since the scheduler needs no outside access |
| `permit-address-sharing` | `false`; `permit-port-sharing` stays at its default `false` |
| `tls-cipher-suites` | always list the suites you accept |
| `requestheader-client-ca-file` | do not pass it |

Custom plugins deserve review at the points that can stop all scheduling: only one `QueueSort` plugin can be active, `PreFilter` and `Filter` plugins can mark every node unschedulable, and `Permit` plugins can delay or block binding. You can switch those points off in a profile with `disabled: [{name: "*"}]`.

Two related traps:

- A Pod whose `schedulerName` names a scheduler that does not exist simply waits, and **no events** are produced for it. If a Pod stays Pending with no `FailedScheduling` event, check `schedulerName` first.
- Users who may label nodes can attract Pods to places they should not be, through `nodeSelector`. Do not let them (see the labels for isolation in the Node affinity module).

> **Key idea:** the scheduler is a pipeline of plugins at extension points, a scheduling cycle (serial) that picks the node and a binding cycle (parallel) that records it; profiles let one process behave as several schedulers chosen by `schedulerName`, and separate scheduler processes must work on separate nodes.
