---
title: "Why gangs"
order: 1
level: workload-api
summary: "Why one-Pod-at-a-time scheduling deadlocks batch and training jobs, and the four objects that fix it."
topics: ["gang scheduling", "Workload", "PodGroup", "feature gates"]
takeaways:
  - "Placing Pods one by one can leave two jobs each holding half their slots, so neither starts and capacity is wasted."
  - "Gang scheduling places a group of Pods all together or not at all; it suits batch and training, not stateless services."
  - "`Workload` is the template, `PodGroup` the running instance, and a Pod joins it through `spec.schedulingGroup`."
  - "Everything is off by default behind gates like `GenericWorkload`, and the API server must serve `scheduling.k8s.io/v1beta1`."
  - "If `kubectl get podgroups` says the resource type is unknown, the API group is not served."
---

## The partial-start problem

The scheduler normally places Pods one at a time. For a web app that is fine: each replica is useful on its own. For a distributed training job it is a trap. The workers talk to each other, so a job with four workers does no work until all four run.

Picture a cluster with six free slots and two jobs, each needing four slots. Pod by Pod, the scheduler may give three slots to each job. Both jobs now hold capacity, neither can start, and neither will ever let go. The cluster is full of Pods that do nothing.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="Two rows. Row one, Pod by Pod: job A gets 3 of 4 Pods placed, job B gets 3 of 4 Pods placed, and both are stuck. Row two, Gang: job A gets all 4 Pods placed, job B waits with none placed, and job B runs after job A.">
    <defs><marker id="wg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M300 35H338" marker-end="url(#wg-head)" />
    <path class="edge" d="M510 35H548" marker-end="url(#wg-head)" />
    <path class="edge" d="M300 105H338" marker-end="url(#wg-head)" />
    <path class="edge" d="M510 105H548" marker-end="url(#wg-head)" />
    <g class="node node--muted"><rect x="1" y="15" width="108" height="40" rx="8" /><text x="55" y="35">Pod by Pod</text></g>
    <g class="node node--call"><rect x="130" y="15" width="170" height="40" rx="8" /><text x="215" y="35">A: 3 of 4 placed</text></g>
    <g class="node node--call"><rect x="340" y="15" width="170" height="40" rx="8" /><text x="425" y="35">B: 3 of 4 placed</text></g>
    <g class="node node--muted"><rect x="550" y="15" width="148" height="40" rx="8" /><text x="624" y="35">both stuck</text></g>
    <g class="node node--muted"><rect x="1" y="85" width="108" height="40" rx="8" /><text x="55" y="105">Gang</text></g>
    <g class="node node--ok"><rect x="130" y="85" width="170" height="40" rx="8" /><text x="215" y="105">A: 4 of 4 placed</text></g>
    <g class="node node--proc"><rect x="340" y="85" width="170" height="40" rx="8" /><text x="425" y="105">B: waits whole</text></g>
    <g class="node node--ok"><rect x="550" y="85" width="148" height="40" rx="8" /><text x="624" y="105">B runs later</text></g>
  </svg>
  <figcaption>With six free slots and two jobs of four Pods, partial placement deadlocks both jobs; a gang places one job whole and keeps the other out</figcaption>
</figure>

**Gang scheduling** is the fix: a group of Pods is placed all together, or not at all. Either enough Pods fit at the same moment and they all start, or none is bound to a node and the capacity stays free for someone else.

> **Note:** These APIs target batch and AI training workloads, where Pods depend on each other. An ordinary stateless service gains nothing from a gang. Use the plain Deployment from the Deployments section.

## Four objects

Gang scheduling needs a way to say "these Pods belong together". Kubernetes adds three API kinds in the `scheduling.k8s.io/v1beta1` group and one Pod field.

| Object | Role | Lives |
|---|---|---|
| `Workload` | static template: which groups exist and how each is scheduled | as long as the application |
| `PodGroup` | one runtime group of Pods, with its policy and its scheduling status | one per running instance |
| `CompositePodGroup` | a group of groups, for multi-level workloads | one per instance, optional |
| `Pod.spec.schedulingGroup` | the Pod's link to its `PodGroup` | set when the Pod is created, immutable |

The split is deliberate. The `Workload` is written once and read often. The `PodGroup` takes the frequent status writes, so many running instances do not fight over one shared object.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Workload</span><span class="stack-mode">template</span></div>
    <ul><li>Names the groups (for example <code>workers</code>) and gives each a policy. Never holds runtime state.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">PodGroup</span><span class="stack-mode">one instance</span></div>
    <ul><li>A copy of the policy plus the status the scheduler writes back. Optionally nested under a <code>CompositePodGroup</code>.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Pods</span><span class="stack-mode">the real work</span></div>
    <ul><li>Each Pod points at its group with <code>spec.schedulingGroup.podGroupName</code>.</li></ul>
  </div>
  <figcaption>The template, the instance and the Pods, from the most static to the most dynamic</figcaption>
</figure>

## Maturity and switches

Everything here is new and off by default. Check the stage of each piece before you rely on it.

| Feature | Gate | Stage in v1.38 | Default |
|---|---|---|---|
| Workload, PodGroup, `schedulingGroup`, gang scheduling, workload-aware preemption | `GenericWorkload` | beta since v1.37 | off |
| Topology-aware scheduling | `TopologyAwareWorkloadScheduling` | beta since v1.38 | off |
| CompositePodGroup | `CompositePodGroup` | beta since v1.38 | off |
| Job integration | `WorkloadWithJob` | beta since v1.38 | off |
| Deployment integration | `WorkloadWithDeployment` | alpha in v1.38 | off |
| Shared device claims for a group | `DRAWorkloadResourceClaims` | beta since v1.37 | off |

To use any of it you also have to serve the API group: start the API server with `--runtime-config=scheduling.k8s.io/v1beta1=true`. Two older gates, `GangScheduling` and `WorkloadAwarePreemption`, no longer exist: both were folded into `GenericWorkload` in v1.37.

> **Note:** On a managed cluster you usually cannot flip these gates yourself. If `kubectl get podgroups` says the resource type is unknown, the API group is not served and nothing else in this section will work.

> **Key idea:** A gang is a set of Pods the scheduler places all together or not at all; a `Workload` is the template, a `PodGroup` the running instance, and each Pod joins its group through `spec.schedulingGroup`.
