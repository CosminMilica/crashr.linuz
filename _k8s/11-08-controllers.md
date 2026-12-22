---
title: "Controllers"
order: 8
level: workload-api
summary: "Getting gangs from a Job or a Deployment with spec.scheduling, which objects each controller creates, and the workloadbuilder library."
topics: ["Job", "Deployment", "spec.scheduling", "workloadbuilder"]
takeaways:
  - "Set `spec.scheduling` on a Job (beta in v1.38) or Deployment (alpha) and the controller builds the Workload, PodGroup and links."
  - "A gang with no `minCount` takes the Job `parallelism`, and the objects are named from the Job UID and deleted with it."
  - "After creation `spec.scheduling` is frozen, except the gang count, which lets you scale a gang Job."
  - "A gang Deployment must use the `Recreate` strategy; the API server rejects `RollingUpdate`."
  - "If a gate is off, fields like `schedulingConstraints` are dropped without an error, so check the PodGroup."
---

## You rarely create the objects

Writing Workloads and PodGroups by hand is only for people building controllers. Everyone else sets a `scheduling` block on a Job or a Deployment and lets the controller create the objects, in the right order, with unique names.

| Controller | Field | Gate | Stage in v1.38 | Default |
|---|---|---|---|---|
| Job | `spec.scheduling` | `WorkloadWithJob` | beta since v1.38 | off |
| Deployment (with ReplicaSet) | `spec.scheduling` | `WorkloadWithDeployment` | alpha in v1.38 | off |

Both also need `GenericWorkload` and the `scheduling.k8s.io/v1beta1` API group. Without the group, the Job controller cannot create its objects and raises a `FailedWorkloadCreate` warning event.

## A gang Job

The block mirrors what you met in the earlier modules.

| Field | Meaning |
|---|---|
| `schedulingPolicy` | `basic` (the default) or `gang`; a gang with no `minCount` takes the Job's `parallelism` |
| `schedulingConstraints` | topology co-location (needs `TopologyAwareWorkloadScheduling`) |
| `disruptionMode` | `single` or `all`; `all` needs a gang |
| `resourceClaims` | device claims shared by the group (needs `DRAWorkloadResourceClaims`) |

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: trainer
  namespace: ml
spec:
  parallelism: 4
  completions: 4
  completionMode: Indexed
  scheduling:
    schedulingPolicy:
      gang: {}
    schedulingConstraints:
      topology:
      - key: net.example.com/rack
    disruptionMode:
      all: {}
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: worker
        image: busybox:1.37
        command: ["sh", "-c", "sleep 600"]
```

Here `gang: {}` means `minCount: 4`, copied from `parallelism`. Before it creates any Pod the controller makes a Workload with one group template, then a PodGroup from it, then the Pods with `schedulingGroup` set. Names include the Job's UID, so a Job deleted and recreated under the same name gets fresh objects. The objects are owned by the Job and disappear with it.

> **Note:** If a gate such as `TopologyAwareWorkloadScheduling` is off, the Job API still accepts `schedulingConstraints`, but the API server drops it from the compiled objects without an error. The Job then runs with no constraint. After creating one, check the PodGroup for the field.

After creation you cannot add or remove `spec.scheduling`, and all its fields are frozen except `gang.minCount` (or `parallelism` when `minCount` is unset), which lets you scale a gang Job.

### Which objects appear

The Job controller picks one outcome by working down this list:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 294" role="img" aria-label="Decision list for a Job. If the Pod template sets schedulingGroup, the controller creates nothing. Otherwise, if both scheduling annotations are set, it creates only the PodGroup. Otherwise, if spec.scheduling is set, it creates the Workload and the PodGroup. Otherwise a standalone Job gets a basic Workload and PodGroup, and a Job owned by another controller gets nothing.">
    <defs><marker id="co-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M301 30H339" marker-end="url(#co-head)" />
    <path class="edge" d="M301 110H339" marker-end="url(#co-head)" />
    <path class="edge" d="M301 190H339" marker-end="url(#co-head)" />
    <path class="edge" d="M301 270H339" marker-end="url(#co-head)" />
    <path class="edge" d="M150 50V90" marker-end="url(#co-head)" />
    <path class="edge" d="M150 130V170" marker-end="url(#co-head)" />
    <path class="edge" d="M150 210V250" marker-end="url(#co-head)" />
    <text class="edge-label" x="170" y="74">no</text>
    <text class="edge-label" x="170" y="154">no</text>
    <text class="edge-label" x="170" y="234">no</text>
    <g class="node node--proc"><rect x="1" y="10" width="300" height="40" rx="8" /><text x="151" y="30">template sets schedulingGroup</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="300" height="40" rx="8" /><text x="151" y="110">both annotations set</text></g>
    <g class="node node--proc"><rect x="1" y="170" width="300" height="40" rx="8" /><text x="151" y="190">spec.scheduling set</text></g>
    <g class="node node--proc"><rect x="1" y="250" width="300" height="40" rx="8" /><text x="151" y="270">none of the above</text></g>
    <g class="node node--muted"><rect x="340" y="10" width="358" height="40" rx="8" /><text x="519" y="30">nothing: you manage the group</text></g>
    <g class="node node--ok"><rect x="340" y="90" width="358" height="40" rx="8" /><text x="519" y="110">only the PodGroup, from that Workload</text></g>
    <g class="node node--ok"><rect x="340" y="170" width="358" height="40" rx="8" /><text x="519" y="190">Workload and PodGroup</text></g>
    <g class="node node--call"><rect x="340" y="250" width="358" height="40" rx="8" /><text x="519" y="270">basic pair; nothing if owned</text></g>
  </svg>
  <figcaption>The first matching rule wins; "owned" means the Job has a controller owner such as a CronJob</figcaption>
</figure>

The annotations are `scheduling.k8s.io/workload-name` and `scheduling.k8s.io/group-template-name`, set together at creation and immutable. A parent controller (JobSet is the usual example) uses them to hand a Job a template from a Workload it compiled. A third one, `scheduling.k8s.io/parent-compositepodgroup`, attaches the Job's PodGroup under a CompositePodGroup. You cannot combine `spec.scheduling` with `schedulingGroup` in the Pod template or with the annotations.

A standalone Job that sets nothing still gets a `basic` Workload and PodGroup, which changes no behavior but keeps the objects uniform. A CronJob creates no Workload itself; each Job it spawns gets one only if the `jobTemplate` sets `spec.scheduling`.

Suspending a Job deletes its PodGroup and active Pods and keeps the Workload; resuming builds a new PodGroup, so the Job is scheduled afresh as a new gang. If the controller cannot safely use the objects it finds, it creates no Pods and sets a `SchedulingBlocked` condition on the Job, with the reason `SchedulingDependencyNotFound` or `InvalidSchedulingObjects`.

## A gang Deployment

A Deployment can also set `spec.scheduling`. The Deployment controller creates one Workload; the ReplicaSet controller makes a PodGroup for every ReplicaSet revision that is active, ahead of the Pods.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shard-pool
  namespace: ml
spec:
  replicas: 3
  strategy:
    type: Recreate
  scheduling:
    schedulingPolicy:
      gang: {}
  selector:
    matchLabels:
      app: shard-pool
  template:
    metadata:
      labels:
        app: shard-pool
    spec:
      containers:
      - name: shard
        image: busybox:1.37
        command: ["sh", "-c", "sleep 3600"]
```

Alpha limits to know:

- A gang Deployment must use the `Recreate` strategy; the API server rejects `RollingUpdate`.
- Each ReplicaSet maps to one PodGroup, so a `minCount` below `replicas` does not split the replicas into several groups.
- Omitting `spec.scheduling` creates no scheduling objects; `scheduling: {}` creates them with the `basic` policy.
- A replacement Pod can stay Pending if the topology domain chosen for the group is full, even when another domain has room.

## For controller authors

If you write your own controller, you do not need to hand-build these objects. Kubernetes defines reusable scheduling building blocks in `scheduling.k8s.io/v1` (a scheduling policy, constraints, a disruption mode and resource claims, with composite variants), which you embed as fields in your own API. The `workloadbuilder` Go library, shipped in `k8s.io/component-helpers`, validates the intent and compiles it into Workload, PodGroup and CompositePodGroup objects with deterministic, UID-based names. It rejects unsafe combinations (`all` with `basic`, a non-gang child under a gang parent) and only allows the policies and modes your controller lists. Which fields stay mutable after creation is your controller's decision; the sensible rule is to freeze everything except the gang counts.

> **Key idea:** Set `spec.scheduling` on a Job (beta since v1.38) or a Deployment (alpha in v1.38) and the controllers create the Workload, PodGroup and Pod links for you; gang defaults come from `parallelism` or `replicas`, almost every field is immutable, and a missing gate can drop fields silently.
