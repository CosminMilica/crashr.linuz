---
title: "Suspend & control"
order: 7
level: jobs
summary: "Suspending and resuming a Job, editing scheduling directives and resources while it is suspended, handing a Job to another controller with managedBy, the manual selector, and the gang scheduling integration in v1.38."
topics: ["suspend", "managedBy", "manualSelector", "WorkloadWithJob"]
takeaways:
  - "`suspend: true` creates no Pods, or deletes the active ones of a running Job with SIGTERM; `false` continues it."
  - "Resuming resets `status.startTime`, so the `activeDeadlineSeconds` clock starts over."
  - "A suspended Job lets a queue controller edit node affinity, tolerations, labels and resources before it runs."
  - "`spec.managedBy` set to another controller makes the built-in one skip the Job; if nothing runs it, the Job does nothing."
  - "Gang scheduling through `spec.scheduling` is off by default in v1.38, behind the `WorkloadWithJob` feature gate."
---

## Suspend a Job

Sometimes a Job should not start yet, or should pause: a queue system wants to decide when it runs, or you need to free the cluster for a while. `spec.suspend` does that.

- Create a Job with `suspend: true` and the controller creates **no Pods** until you set it to `false`.
- Set `suspend: true` on a running Job and its active Pods are deleted. They get SIGTERM and their normal grace period, so the program must stop cleanly or save its progress. Pods stopped this way do not count as completions.
- Set it back to `false` and the Job creates new Pods and continues.

```
kubectl patch job/shop-thumbs --type=strategic --patch '{"spec":{"suspend":true}}' -n shop
kubectl patch job/shop-thumbs --type=strategic --patch '{"spec":{"suspend":false}}' -n shop
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A Job created with suspend true starts in the Suspended state and has no Pods. Setting suspend to false moves it to Running, where Pods are created and the start time is reset. Setting suspend to true again moves it back to Suspended, deleting the active Pods with SIGTERM.">
    <defs><marker id="sc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M106 50V80" marker-end="url(#sc-head)" />
    <path class="edge" d="M211 97H531" marker-end="url(#sc-head)" />
    <path class="edge" d="M531 117H211" marker-end="url(#sc-head)" />
    <text class="edge-label" x="371" y="84">suspend: false, new Pods</text>
    <text class="edge-label" x="371" y="136">suspend: true, SIGTERM to Pods</text>
    <text class="edge-label" x="156" y="66">created</text>
    <g class="node node--muted"><rect x="1" y="10" width="210" height="40" rx="8" /><text x="106" y="30">new Job</text></g>
    <g class="node node--call"><rect x="1" y="80" width="210" height="50" rx="8" /><text x="106" y="105">Suspended</text></g>
    <g class="node node--proc"><rect x="533" y="80" width="206" height="50" rx="8" /><text x="636" y="105">Running</text></g>
  </svg>
  <figcaption>While suspended, the Job keeps its object and its status but holds no Pods</figcaption>
</figure>

Facts about the suspended state:

- the condition `Suspended` with status `True` shows it, and its `lastTransitionTime` tells you for how long; the events `Suspended` and `Resumed` are recorded;
- on resume, `status.startTime` is reset, so the clock of `activeDeadlineSeconds` starts over;
- since v1.35, `status.startTime` is also cleared when you suspend, which depends on the feature gate `MutableSchedulingDirectivesForSuspendedJobs` (beta since v1.36, on by default).

## Edit a Job while it is suspended

Most of a Job's Pod template cannot be changed after creation. A suspended Job is the exception for a few fields, because a queue controller can create the Job suspended, decide where and when it should run, edit it, and only then resume it.

| What you can change | Since | Notes |
|---|---|---|
| node affinity, `nodeSelector`, tolerations, labels, annotations, scheduling gates of the Pod template | stable (since v1.27) | the controller steers placement and kube-scheduler still picks the node |
| the same directives, on any suspended Job (also one that ran before) | beta since v1.36, on by default (`MutableSchedulingDirectivesForSuspendedJobs`) | before that, only a Job that was never resumed |
| resource requests and limits in the Pod template | beta since v1.36, on by default (`MutablePodResourcesForSuspendedJobs`) | not limited to cluster admins; different from resizing a running Pod in place |

## Give a Job to another controller

By default the built-in Job controller reconciles every Job. Set `spec.managedBy` to any value **other than** `kubernetes.io/job-controller` (a domain-prefixed name such as `example.com/batch-runner`) and the built-in controller skips that Job entirely. Another controller must then do the work. This field is stable, and it cannot be changed after creation.

> **Note:** if nothing runs the named controller, the Job is never reconciled: no Pods, no status. And an external controller must not use the finalizer `batch.kubernetes.io/job-tracking`, which is reserved for the built-in one.

## The manual selector

A Job normally gets a selector based on its UID and you never write one. In the rare case where you must replace a Job but keep its running Pods, you can delete it with `kubectl delete job old --cascade=orphan` and create a new Job that reuses the old selector, with `spec.manualSelector: true`.

> **Note:** Kubernetes does not check that your selector is unique. A selector that also matches other Pods can delete unrelated Pods or make two Jobs count each other's work. Prefer a new Job with its own Pods.

## Gang scheduling from a Job

Distributed training needs all its Pods at once: if only some can be placed, they hold resources and wait. A Job can ask for that through `spec.scheduling`, which the Job controller turns into a Workload and a PodGroup object before it creates Pods.

| Detail | In v1.38 |
|---|---|
| Stage | beta since v1.38 (alpha in v1.36 and v1.37), behind the `WorkloadWithJob` feature gate, **off by default** |
| Needs | the `GenericWorkload` gate (beta since v1.37, also off by default) and the API group `scheduling.k8s.io/v1beta1`, enabled on the API server with `--runtime-config=scheduling.k8s.io/v1beta1=true` |
| `schedulingPolicy` | exactly one of `basic` (the default, pod by pod) or `gang` (all Pods together) |
| Other fields | `schedulingConstraints` (topology, needs the `TopologyAwareWorkloadScheduling` gate, beta since v1.38, off by default), `disruptionMode` and `resourceClaims` |
| Mutability | immutable after creation, except `gang.minCount` |

Without the gate and the API group, the controller cannot create the objects and reports a `FailedWorkloadCreate` warning. The Workloads & gang scheduling section explains the objects, policies and topology rules.

## Other ways to run Pods to an end

A bare Pod is not retried when its node fails. A ReplicationController, the predecessor of ReplicaSets, is for Pods that should never end, while a Job is for Pods that do. For maximum control, a Job can start one Pod that itself creates other Pods and acts as a custom controller, keeping the completion guarantee of the Job at the cost of less integration.

> **Key idea:** `suspend` turns a Job into something a queue or a person can hold and release, a suspended Job can have its placement and resources edited before it runs, and `managedBy` or the gang `scheduling` field hand it to other controllers.
