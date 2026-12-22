---
title: "Gates & overhead"
order: 7
level: scheduling
summary: "Three smaller scheduling inputs: scheduling gates that hold a Pod back, Pod overhead that adds the cost of the sandbox to its request, and the features a node declares."
topics: ["schedulingGates", "SchedulingGated", "overhead", "declaredFeatures"]
takeaways:
  - "`spec.schedulingGates` can only be set at creation; while it is non-empty the Pod shows `SchedulingGated` and is not even queued."
  - "Gates can be removed in any order, but a gated Pod's placement fields may only get stricter, never looser."
  - "RuntimeClass `overhead.podFixed` is copied into `spec.overhead` and added to requests for scheduling, quota and cgroups."
  - "A Pod with overhead 250m CPU plus requests of 200m and 300m needs 750m free on the node."
  - "`status.declaredFeatures` keeps Pods needing a new feature off nodes whose kubelet is not upgraded yet."
---

## Scheduling gates

A Pod is normally ready for scheduling the moment it exists. That is wasteful when you know it cannot run yet: the quota is not granted, data is not staged, a license is not available. The scheduler tries the Pod over and over, and so do tools that watch for unschedulable Pods, for instance a node autoscaler that may add a node for it.

**Scheduling gates** (stable) let you create the Pod in a waiting state. `spec.schedulingGates` is a list of names. While the list is not empty, the scheduler does not even queue the Pod.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 135" role="img" aria-label="Four boxes in a row. A Pod is created with scheduling gates. It then sits in the SchedulingGated state and is not queued. A controller removes the gates one by one. When the list is empty the Pod is queued and scheduled as usual: filter, score, bind.">
    <defs><marker id="gt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="20" width="150" height="50" rx="6" /><text x="85" y="38">created with</text><text x="85" y="56">gates</text></g>
    <g class="node node--call"><rect x="193" y="20" width="150" height="50" rx="6" /><text x="268" y="38">SchedulingGated</text><text x="268" y="56">not queued</text></g>
    <g class="node node--proc"><rect x="376" y="20" width="150" height="50" rx="6" /><text x="451" y="38">gates removed</text><text x="451" y="56">one by one</text></g>
    <g class="node node--ok"><rect x="559" y="20" width="150" height="50" rx="6" /><text x="634" y="38">queue, filter,</text><text x="634" y="56">score, bind</text></g>
    <path class="edge" d="M160 45H191" marker-end="url(#gt-head)" />
    <path class="edge" d="M343 45H374" marker-end="url(#gt-head)" />
    <path class="edge" d="M526 45H557" marker-end="url(#gt-head)" />
    <text class="edge-label" x="85" y="100">set at creation</text>
    <text class="edge-label" x="451" y="100">removal only</text>
  </svg>
  <figcaption>A gated Pod is invisible to the scheduler until its last gate is gone</figcaption>
</figure>

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: batch-step
spec:
  schedulingGates:
  - name: example.com/quota-granted
  - name: example.com/data-staged
  containers:
  - name: step
    image: busybox:1.37
    command: ["sleep", "3600"]
```

```
$ kubectl get pod batch-step
NAME         READY   STATUS            RESTARTS   AGE
batch-step   0/1     SchedulingGated   0          7s
```

Who clears the gates? A controller you write or install, once its condition is met. By hand, apply the manifest again without the gates. Gate names are only labels for whoever owns them; Kubernetes gives them no meaning.

| Rule | Detail |
|---|---|
| Adding | only when the Pod is created, by the client or by admission; a new gate on an existing Pod is refused |
| Removing | any gate, in any order, at any time |
| Metric | `scheduler_pending_pods{queue="gated"}` counts Pods held back on purpose, apart from the ones tried and found unschedulable |

### Changing the placement rules of a gated Pod

While gates are present, a controller may still edit the Pod's scheduling fields, but only to make them **stricter**: afterwards the Pod must fit a subset of the nodes it fitted before. That lets a controller steer a gated Pod (say, to the zone where its data is) without breaking what the author asked for.

| Field | Allowed change |
|---|---|
| `nodeSelector` | add labels; set it if it was empty |
| `nodeAffinity` | set it if absent; if terms exist, add expressions to a term, never edit existing ones |
| `preferred...` terms | any change (they are only hints) |

Groups of Pods that must start together are a different problem: see the Workloads & gang scheduling section.

## Pod overhead

A Pod costs more than its containers. A sandboxed runtime, for example, runs a small virtual machine for each Pod, which uses its own memory and CPU. **Pod overhead** (stable) counts that cost.

The overhead comes from the **RuntimeClass** the Pod uses (the Containers section explains RuntimeClass). The class declares a fixed amount:

```yaml
apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: sandboxed
handler: sandbox
overhead:
  podFixed:
    cpu: 250m
    memory: 120Mi
```

When a Pod with `runtimeClassName: sandboxed` is created, the RuntimeClass admission controller copies the numbers into `spec.overhead` of the Pod. If the Pod already has a `spec.overhead`, it is rejected.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-sandboxed
spec:
  runtimeClassName: sandboxed
  containers:
  - name: web
    image: nginx:1.29
    resources:
      requests:
        cpu: 200m
        memory: 128Mi
  - name: log-shipper
    image: busybox:1.37
    command: ["sleep", "3600"]
    resources:
      requests:
        cpu: 300m
        memory: 128Mi
```

```
$ kubectl get pod web-sandboxed -o jsonpath='{.spec.overhead}'
map[cpu:250m memory:120Mi]
```

Where the number is used:

| Consumer | What it does with `overhead` |
|---|---|
| Scheduler | adds it to the Pod's requests before the fit check: this Pod needs 200m + 300m + 250m = 750m CPU and 128Mi + 128Mi + 120Mi = 376Mi memory free on the node |
| ResourceQuota | counts it together with the requests |
| Kubelet, cgroup | sizes the Pod's cgroup: the limit is the Pod's limits plus the overhead, and the CPU weight comes from the request plus the overhead |
| Kubelet, eviction | includes it when ranking Pods for node-pressure eviction |

The metrics `kube_pod_overhead_*` of kube-state-metrics show where overhead is in use. The way requests of a Pod are added up, and how quotas count them, is in the Requests, limits & quotas section.

## Node declared features

Stable (since v1.37). A node can report which of the newest, still maturing features it supports. The kubelet lists them in `status.declaredFeatures` of the Node:

```yaml
apiVersion: v1
kind: Node
metadata:
  name: worker-3
status:
  declaredFeatures:
  - RestartAllContainersOnContainerExits
```

During an upgrade, a cluster has nodes at different versions, and a Pod that needs a new node-level feature could land on a kubelet that silently ignores it. The declared features close that gap in four places:

1. **Kubelet** reports at startup the features it has enabled. Only features still going through the alpha, beta and stable stages are listed.
2. **Scheduler:** the `NodeDeclaredFeatures` plugin works out from the Pod spec which features are needed (a `PreFilter` step) and rejects nodes that do not list them (a `Filter` step). Custom schedulers can read the same field.
3. **Admission:** the `NodeDeclaredFeatureValidator` admission controller refuses updates to a running Pod that need a feature its node does not declare, for example resizing an init container in place on a node without that feature.
4. **Kubelet, last check:** before running a Pod it checks the needs again and rejects the Pod if a feature is missing.

Once a feature is stable everywhere, and the version skew allows no older kubelet, nodes stop declaring it and the scheduler and admission treat it as always present. This is plumbing for people who add features to Kubernetes. As an application author you never write these names; you only see them as the reason a Pod with a new field avoids a node that is not upgraded yet.

> **Key idea:** a scheduling gate keeps a Pod out of the queue until a controller removes it (gates can only be removed, and placement fields tightened), Pod overhead adds a RuntimeClass's fixed cost to the Pod's requests for scheduling, quota and cgroups, and declared features keep Pods away from nodes that lack the feature they need.
