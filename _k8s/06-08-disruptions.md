---
title: "Disruptions"
order: 8
level: pod-lifecycle
summary: "Voluntary and involuntary disruptions, how a PodDisruptionBudget limits drains and evictions, and how to size one without blocking maintenance."
topics: ["PodDisruptionBudget", "kubectl drain", "eviction", "voluntary disruption"]
takeaways:
  - "Involuntary disruptions (hardware, node loss) cannot be prevented; voluntary ones (drain, updates, deletes) can be limited."
  - "A PodDisruptionBudget sets `minAvailable` or `maxUnavailable` and only blocks voluntary evictions through the Eviction API."
  - "A PDB does not stop `kubectl delete pod` or Deployment rolling updates; the update strategy limits those."
  - "`minAvailable` equal to replicas, `maxUnavailable: 0`, or one replica with `minAvailable: 1` blocks every drain forever."
  - "`unhealthyPodEvictionPolicy: AlwaysAllow` lets a drain evict running but not-ready Pods, so a crash-looping app cannot block it."
---

## Two kinds of interruption

Pods do not vanish by themselves. They go away because someone or something removes them, or because of a failure. Kubernetes separates the two on purpose, because you can only **negotiate** with one of them.

| | Involuntary | Voluntary |
|---|---|---|
| Cause | a hardware failure, a kernel panic, a VM deleted or lost by the cloud, a network partition, node-pressure eviction | you or an administrator on purpose: draining a node, updating a Deployment, node autoscaler consolidation, deleting a Pod |
| Can you prevent it? | no | you can limit how many Pods go at once |
| Counts against a PDB? | yes | yes |
| Blocked by a PDB? | no | only if it goes through the **Eviction API** |

On a plain cluster there are no automatic voluntary disruptions, only the ones people trigger. Your platform team or cloud provider may add more: rolling node upgrades, or autoscalers that compact nodes. Ask them what to expect.

Protecting against **involuntary** disruptions is ordinary good design:

- run more than one replica,
- request the resources your Pod needs,
- spread replicas across nodes (anti-affinity or topology spread, see the Scheduling section) and across zones if the cluster has them.

## PodDisruptionBudget

A **PodDisruptionBudget** (PDB, stable API `policy/v1`) tells the cluster how many Pods of an application may be down at the same time because of voluntary disruptions. It selects the Pods with a label selector, the same labels the owning Deployment or StatefulSet uses.

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: shop-api
spec:
  maxUnavailable: 1
  selector:
    matchLabels:
      app: shop-api
```

Set **one** of the two limits. They are mutually exclusive.

| Field | Meaning | Example for 5 replicas |
|---|---|---|
| `minAvailable` | at least this many must stay available after the eviction (number or percentage) | `4` allows 1 voluntary eviction at a time |
| `maxUnavailable` | at most this many may be unavailable after the eviction (number or percentage) | `1` allows 1 at a time |

`maxUnavailable` follows the replica count when you scale, so it is usually the easier choice. The "intended" number of Pods comes from the owning workload's `replicas` (found through the Pod's `ownerReferences`), not from how many Pods exist right now.

The shortcut for the command line:

```
kubectl create poddisruptionbudget shop-api --selector=app=shop-api --min-available=2
kubectl get poddisruptionbudget shop-api
```

(`pdb` also works as the short name.) The status of the object shows how many disruptions are allowed right now (`disruptionsAllowed`), based on how many Pods are healthy (`currentHealthy`) against what is needed (`desiredHealthy`).

## How a drain meets the budget

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="Two ways a Pod can be removed. Top path: kubectl drain asks the Eviction API to evict a Pod, the PodDisruptionBudget is checked; if allowed, the Pod is terminated gracefully, if refused, the drain waits and retries. Bottom path: deleting the Pod or its Deployment directly does not go through the Eviction API, so the budget is not consulted.">
    <defs><marker id="dis-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 60H202" marker-end="url(#dis-head)" />
    <path class="edge" d="M382 60H422" marker-end="url(#dis-head)" />
    <path class="edge" d="M562 42L602 28" marker-end="url(#dis-head)" />
    <path class="edge" d="M562 78L602 92" marker-end="url(#dis-head)" />
    <path class="edge" d="M162 190H202" marker-end="url(#dis-head)" />
    <path class="edge" d="M382 190H602" marker-end="url(#dis-head)" />
    <text class="edge-label" x="540" y="30">allowed</text>
    <text class="edge-label" x="540" y="104">refused</text>
    <text class="edge-label" x="492" y="176">no budget check</text>
    <g class="node node--proc"><rect x="2" y="40" width="160" height="40" rx="8" /><text x="82" y="60">kubectl drain</text></g>
    <g class="node node--call"><rect x="202" y="40" width="180" height="40" rx="8" /><text x="292" y="60">Eviction API</text></g>
    <g class="node node--call"><rect x="422" y="40" width="140" height="40" rx="8" /><text x="492" y="60">PDB check</text></g>
    <g class="node node--ok"><rect x="604" y="10" width="136" height="40" rx="8" /><text x="672" y="30">graceful stop</text></g>
    <g class="node node--muted"><rect x="604" y="74" width="136" height="40" rx="8" /><text x="672" y="94">retry later</text></g>
    <g class="node node--muted"><rect x="2" y="170" width="160" height="40" rx="8" /><text x="82" y="190">kubectl delete</text></g>
    <g class="node node--muted"><rect x="202" y="170" width="180" height="40" rx="8" /><text x="292" y="190">API delete</text></g>
    <g class="node node--ok"><rect x="604" y="170" width="136" height="40" rx="8" /><text x="672" y="190">graceful stop</text></g>
  </svg>
  <figcaption>The budget only guards the eviction path; plain deletes go around it</figcaption>
</figure>

Take a Deployment with 3 replicas and a PDB that needs at least 2 available. You drain node A, which holds one of them. The drain evicts it at once, and the Deployment starts a replacement elsewhere. Now you drain node B straight away: its Pod would leave only 1 available (the replacement is still starting), so the eviction is **refused**, and `kubectl drain` keeps retrying until the replacement is ready or its `--timeout` ends. As soon as the replacement is ready, the next eviction goes through.

That is the whole design: the budget turns a risky simultaneous drain into a safe, slower one. It also shows what slows maintenance: how long a Pod takes to stop, how long a new one takes to become ready, and free capacity for the replacement.

Useful drain options (all exist in the kubectl reference):

| Flag | Use |
|---|---|
| `--ignore-daemonsets` | needed when the node runs DaemonSet Pods; they are left alone |
| `--delete-emptydir-data` | continue even if Pods use `emptyDir` data that will be lost |
| `--timeout=10m` | give up after this long (the default is to wait forever) |
| `--disable-eviction` | delete instead of evict, which **skips the PDB**; avoid |

## What a PDB does not do

| Situation | Result |
|---|---|
| `kubectl delete pod`, or deleting the Deployment | the budget is not consulted |
| a rolling update of a Deployment or StatefulSet | Pods taken down by the update count against the budget, but the update itself is **not** limited by it; the update strategy (`maxUnavailable`, `maxSurge`) controls that |
| an involuntary disruption | cannot be stopped, but is counted: after a node crash, a drain elsewhere may be refused |
| two PDBs select the same Pod | evictions of that Pod are rejected; never overlap selectors |
| `minAvailable` equal to the replica count, or `maxUnavailable: 0` | **no** eviction is ever allowed, so node drains hang forever |
| a Deployment with one replica and `minAvailable: 1` | same: the node can never be drained |

Both of the last two rows are the most common PDB mistake: a budget so strict that it blocks every upgrade. Leave room for at least one Pod to be down.

### Unhealthy Pods

With the default policy, `IfHealthyBudget`, a Pod that runs but is **not healthy** may leave only while the application is still inside its budget. A crash-looping app can then block its own node's drain: its Pods are unhealthy, so the budget is already violated, and the drain waits for them to recover. Setting `unhealthyPodEvictionPolicy: AlwaysAllow` lets the drain evict running, not-ready Pods whatever the budget says, while healthy Pods still obey it. The docs recommend it for most PDBs.

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: shop-worker
spec:
  minAvailable: 2
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels:
      app: shop-worker
```

Healthiness here means a `Ready` condition set to `True`, which ties this module together: a readiness probe that works makes the PDB meaningful.

## Evicted Pods stop gracefully

An evicted Pod is not killed. It goes through the normal shutdown of the previous module, honouring `terminationGracePeriodSeconds`, and receives a `DisruptionTarget` condition with the reason `EvictionByEvictionAPI` (Conditions module).

## Beyond the budget

A budget is a number, and it suits replicated apps. A single-replica or stateful application may need more than "wait until it is allowed": make a replacement first, move data, or checkpoint a long job. The **EvictionRequest API** (alpha in v1.38, off by default, behind the `EvictionRequestAPI` feature gate) lets the party removing a Pod (a requester) and the application's own controller (a responder) coordinate the move, with PDBs as the fallback. It is covered in the Priority & eviction section.

To handle a disruptive action across a whole cluster, such as a node upgrade, the options are: accept downtime, fail over to a second cluster (costly), or write disruption-tolerant applications with PDBs (no downtime, little extra resource, easy to automate).

> **Key idea:** a PodDisruptionBudget limits how many Pods an application loses at once to voluntary disruptions that use the Eviction API, such as `kubectl drain`; pick a budget that always allows at least one Pod to go, and remember that plain deletes and involuntary failures are not stopped by it.
