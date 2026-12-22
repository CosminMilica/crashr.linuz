---
title: "Other scalers"
order: 5
level: autoscaling
summary: "Scalers beyond the HPA and VPA: Cluster Proportional Autoscalers for system add-ons, KEDA for events and schedules, and how to choose."
topics: ["Cluster Proportional Autoscaler", "KEDA", "event-driven", "Cron scaler"]
takeaways:
  - "The HPA does not cover scaling by cluster size, by events or by the clock; separate add-on projects do."
  - "The Cluster Proportional Autoscaler scales replicas with node and core count; the vertical variant scales requests."
  - "KEDA scales a workload by work waiting, such as queue length, with adapters for many event sources."
  - "KEDA `Cron` scaler scales on a timetable with time zones, which cuts consumption off-peak."
  - "Every workload scaler still needs Nodes, so a node autoscaler belongs in the picture."
---

## Gaps the HPA leaves

The HPA scales on Pod metrics. Two common needs do not fit that model: scaling something by the **size of the cluster**, and scaling by **events** or by the **clock**. Kubernetes leaves both to separate projects. None of them ships with the cluster, so you install them like the VPA.

## Scaling by cluster size

Some system workloads need to grow when the cluster grows. A cluster-wide DNS service is the example: ten Nodes can do with a couple of replicas, a thousand cannot. CPU on those Pods may stay low while the number of clients rises, so a CPU-based HPA reacts too late.

| Project | Scales | Based on |
|---|---|---|
| **Cluster Proportional Autoscaler** | the **replica count** of a workload | number of schedulable Nodes and cores |
| **Cluster Proportional Vertical Autoscaler** (beta) | the **resource requests** of a Deployment or DaemonSet | number of Nodes and cores |

Use the vertical variant when the replica count must stay fixed, for example for a DaemonSet that has one Pod per Node anyway.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 130" role="img" aria-label="Three scalers, each with its input and its target. The Cluster Proportional Autoscaler reads the number of Nodes and cores and sets the replicas of a system workload. KEDA reads events such as queue length and sets the replicas of a workload. KEDA with its Cron scaler reads the time of day and sets the replicas of a workload.">
    <defs><marker id="oth-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M192 25H250" marker-end="url(#oth-head)" />
    <path class="edge" d="M492 25H550" marker-end="url(#oth-head)" />
    <path class="edge" d="M192 65H250" marker-end="url(#oth-head)" />
    <path class="edge" d="M492 65H550" marker-end="url(#oth-head)" />
    <path class="edge" d="M192 105H250" marker-end="url(#oth-head)" />
    <path class="edge" d="M492 105H550" marker-end="url(#oth-head)" />
    <g class="node node--muted"><rect x="2" y="8" width="190" height="34" rx="8" /><text x="97" y="25">Nodes and cores</text></g>
    <g class="node node--muted"><rect x="2" y="48" width="190" height="34" rx="8" /><text x="97" y="65">events, queue length</text></g>
    <g class="node node--muted"><rect x="2" y="88" width="190" height="34" rx="8" /><text x="97" y="105">time of day</text></g>
    <g class="node node--call"><rect x="250" y="8" width="242" height="34" rx="8" /><text x="371" y="25">Cluster Proportional</text></g>
    <g class="node node--call"><rect x="250" y="48" width="242" height="34" rx="8" /><text x="371" y="65">KEDA</text></g>
    <g class="node node--call"><rect x="250" y="88" width="242" height="34" rx="8" /><text x="371" y="105">KEDA + Cron scaler</text></g>
    <g class="node node--proc"><rect x="550" y="8" width="190" height="34" rx="8" /><text x="645" y="25">system add-on</text></g>
    <g class="node node--proc"><rect x="550" y="48" width="190" height="34" rx="8" /><text x="645" y="65">workload replicas</text></g>
    <g class="node node--proc"><rect x="550" y="88" width="190" height="34" rx="8" /><text x="645" y="105">workload replicas</text></g>
  </svg>
  <figcaption>Each add-on scaler reads a different signal than the HPA</figcaption>
</figure>

## Scaling by events

**KEDA** (Kubernetes Event Driven Autoscaler) is a CNCF graduated project. It scales a workload by the amount of work waiting, such as the number of messages in a queue. It has a large set of adapters ("scalers") for different event sources. This is the usual answer when a queue consumer should grow with the backlog.

## Scaling by schedule

Sometimes the load is predictable: busy on weekdays, idle at night. Instead of waiting for a metric, you can scale on a **timetable**. KEDA's `Cron` scaler takes schedules with time zones and scales the workload out and in at the times you set. It is a way to cut consumption in off-peak hours.

## Choosing

| Need | Use |
|---|---|
| keep CPU or memory per Pod near a target | HPA on a `Resource` metric |
| scale on a metric of your own app | HPA on a `Pods`, `Object` or `External` metric, with an adapter |
| scale on a queue or event backlog | KEDA (or an HPA on an external metric) |
| scale at fixed times | KEDA `Cron` scaler |
| scale a system add-on with the cluster size | Cluster Proportional Autoscaler |
| get the right requests | VPA |
| get the right number of Nodes | a node autoscaler (next module) |

> **Note:** Every scaler in this table works on the **workload**. Whatever it asks for still needs Nodes, so a node autoscaler is part of the picture whichever workload scaler you pick.

> **Key idea:** When Pod metrics are the wrong signal, separate projects scale by cluster size (Cluster Proportional Autoscalers) or by events and schedules (KEDA). They install as add-ons and still depend on node capacity.
