---
title: "Workload"
order: 2
level: workload-api
summary: "The Workload template: group templates, the controller reference and what you can change after creation."
topics: ["Workload", "podGroupTemplates", "controllerRef", "immutability"]
takeaways:
  - "A `Workload` is a template with no runtime state; a controller creates one `PodGroup` per running instance from it."
  - "Each template has a `schedulingPolicy`, exactly one of `basic` or `gang`, and a Workload holds at most 8 templates."
  - "It lists `podGroupTemplates` or `compositePodGroupTemplates`, never both."
  - "Almost everything is frozen after creation; only the gang `minCount` can change, so a running application can scale."
  - "A change affects only PodGroups created afterwards, and you rarely write a Workload by hand."
---

## A template, not a running thing

A `Workload` describes the shape of an application that needs group scheduling: which parts it has and how each part is placed. It carries no runtime state. A controller reads it and creates `PodGroup` objects from it, one per running instance.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>scheduling.k8s.io/v1beta1</code><small>apiVersion</small></span>
    <span class="part part--1"><code>Workload</code><small>kind</small></span>
    <span class="part part--2"><code>controllerRef</code><small>who owns the app</small></span>
    <span class="part part--3"><code>podGroupTemplates</code><small>the parts</small></span>
  </div>
  <figcaption>A Workload has no status: only a pointer to the controlling object and the list of group templates</figcaption>
</figure>

A training application with one coordinator and four workers looks like this:

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: Workload
metadata:
  name: trainer
  namespace: ml
spec:
  controllerRef:
    apiGroup: batch
    kind: Job
    name: trainer
  podGroupTemplates:
  - name: coordinator
    schedulingPolicy:
      basic: {}
  - name: workers
    schedulingPolicy:
      gang:
        minCount: 4
```

## The fields

| Field | Purpose | Notes |
|---|---|---|
| `spec.podGroupTemplates[].name` | the template's name; a `PodGroup` refers to it in `workloadRef.templateName` | unique inside the Workload |
| `spec.podGroupTemplates[].schedulingPolicy` | `basic` or `gang` for this part | exactly one of the two |
| `spec.podGroupTemplates[].priorityClassName`, `disruptionMode` | priority and preemption behavior | covered in the Priority module |
| `spec.podGroupTemplates[].schedulingConstraints` | topology rules such as "one rack" | covered in the Topology module |
| `spec.compositePodGroupTemplates` | nested templates for multi-level workloads | needs the `CompositePodGroup` gate; see Hierarchies |
| `spec.controllerRef` | names the Job or custom resource that defines the application | only for tools and observability; the scheduler ignores it |

A Workload lists either `podGroupTemplates` (a flat application) or `compositePodGroupTemplates` (a tree), never both. A list holds at most 8 templates.

## What you can change later

Almost nothing. Once the Workload exists you cannot add or remove templates, and most fields are frozen. The one exception is the gang size: `minCount` on a template's `gang` policy (and `minGroupCount` on a composite template) can change, so a running application can scale.

Changing a Workload affects only the `PodGroup` objects created afterwards. A group that already exists keeps the policy it was created with, because the controller copied the policy into it.

> **Note:** You rarely write a `Workload` by hand. The Job controller builds one from `spec.scheduling` on a Job, and the Deployment controller does the same; both are covered in the Controllers module. Writing one yourself makes sense when you run your own controller or manage PodGroups directly.

> **Key idea:** A `Workload` is a nearly immutable template that lists up to 8 group templates, each with a `basic` or `gang` policy; only the gang counts can change, and only new PodGroups see the change.
