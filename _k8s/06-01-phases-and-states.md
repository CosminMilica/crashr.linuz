---
title: "Phases & states"
order: 1
level: pod-lifecycle
summary: "The life of a Pod from creation to its last container: the five phases, the three container states, and why kubectl shows words that are neither."
topics: ["phase", "container state", "CrashLoopBackOff", "kubectl get pods"]
takeaways:
  - "A Pod is bound to one node once and never moved or repaired; a replacement is a new Pod with a new UID."
  - "Phase has five values (`Pending`, `Running`, `Succeeded`, `Failed`, `Unknown`) and says little about health."
  - "A container that crashes every ten seconds is still `Running`, because the kubelet keeps restarting it."
  - "The kubectl `STATUS` column is display text: `CrashLoopBackOff`, `Terminating` and `ImagePullBackOff` are never phases."
  - "Container states are `Waiting`, `Running`, `Terminated`; exit `137` is `SIGKILL`; `kubectl logs --previous` shows the last run."
---

## A Pod is born, runs, and is replaced

A Pod is not repaired, moved or restarted as a whole. It is **created**, given a unique ID (`metadata.uid`), **bound** to one node once, and then it lives there until its containers finish or someone deletes it. If the node dies, or the Pod is evicted, the Pod is gone. A controller such as a Deployment creates a **new** Pod, which may even reuse the name but always has a new UID, and which may land on another node.

This has a practical meaning for anything that "lives as long as the Pod", such as an `emptyDir` volume: it is destroyed with that exact Pod, not with its name. The new Pod starts with a fresh one.

Two things describe a Pod while it runs, and both live in `status`:

| Where | What it says | Granularity |
|---|---|---|
| `status.phase` | one word: where the Pod is in its life | the whole Pod, very coarse |
| `status.containerStatuses[].state` | what each container is doing | per container |

Conditions, the third part of `status`, get their own module ([Conditions]({{ site.baseurl }}{% link _k8s/06-02-conditions.md %})).

## The five phases

The phase is a short summary, not a state machine. The set of values is fixed, and you should assume nothing beyond what each one means.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 214" role="img" aria-label="Pod phases. A new Pod starts in Pending. When it is bound to a node and its containers are created it moves to Running. From Running it ends in Succeeded if every container exited with success, or in Failed if at least one container failed and will not be restarted. Unknown is shown apart: it appears when the node cannot be reached.">
    <defs><marker id="phase-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 60H260" marker-end="url(#phase-head)" />
    <path class="edge" d="M410 48L520 28" marker-end="url(#phase-head)" />
    <path class="edge" d="M410 72L520 118" marker-end="url(#phase-head)" />
    <text class="edge-label" x="215" y="46">bound</text>
    <text class="edge-label" x="452" y="18">all exit 0</text>
    <text class="edge-label" x="452" y="124">a failure</text>
    <g class="node node--call"><rect x="20" y="40" width="150" height="40" rx="8" /><text x="95" y="60">Pending</text></g>
    <g class="node node--proc"><rect x="260" y="40" width="150" height="40" rx="8" /><text x="335" y="60">Running</text></g>
    <g class="node node--ok"><rect x="520" y="8" width="150" height="40" rx="8" /><text x="595" y="28">Succeeded</text></g>
    <g class="node node--muted"><rect x="520" y="98" width="150" height="40" rx="8" /><text x="595" y="118">Failed</text></g>
    <g class="node node--muted"><rect x="260" y="160" width="150" height="40" rx="8" /><text x="335" y="180">Unknown</text></g>
  </svg>
  <figcaption>Succeeded and Failed are final: a Pod never goes back to Running</figcaption>
</figure>

| Phase | Means | Typical reasons you see it |
|---|---|---|
| `Pending` | accepted by the API, but not all containers are up yet | waiting for the scheduler, pulling an image, running init containers, waiting for a volume |
| `Running` | bound to a node, all containers created, at least one still running or starting or restarting | normal operation, **including** a container that keeps crashing and restarting |
| `Succeeded` | every container ended successfully and none will restart | a finished Job Pod |
| `Failed` | every container has ended, at least one with an error (or killed by the system), and none will restart | a crashed one-shot Pod, an evicted Pod |
| `Unknown` | the state could not be read, usually a lost connection to the node | node trouble |

`Running` is the surprise. A Pod whose container crashes every ten seconds is `Running`, because the kubelet keeps restarting it. Phase says almost nothing about whether the app works. To know that, you need conditions and probes (later modules).

Since Kubernetes 1.27, the kubelet moves a Pod that is being deleted into a final phase (`Succeeded` or `Failed`, by the exit codes of its containers) before the object disappears. Static Pods and force-deleted Pods without a finalizer skip this step. If a node is lost, the control plane applies a policy that sets all its Pods to `Failed`.

## What kubectl shows is not the phase

`kubectl get pods` has a `STATUS` column. It is a convenience text built by kubectl, partly from the phase and partly from container states and reasons. It can show words that are not phases at all.

```
NAME        READY   STATUS             RESTARTS   AGE
shop-api    0/1     CrashLoopBackOff   200        2d9h
```

| STATUS word | What is really going on |
|---|---|
| `ContainerCreating` | phase `Pending`: sandbox, volumes or image are being set up |
| `ImagePullBackOff`, `ErrImagePull` | phase `Pending`: the image cannot be pulled; the kubelet retries with a growing delay |
| `Init:0/2` | phase `Pending`: 0 of 2 init containers finished |
| `CrashLoopBackOff` | phase `Running`: a container keeps exiting and the kubelet is waiting before the next restart |
| `Completed` | phase `Succeeded` |
| `Error` | a container ended with an error |
| `OOMKilled` | a container was killed for exceeding its memory limit (this is a reason in the container state) |
| `Terminating` | the Pod has a deletion timestamp and is shutting down |

`CrashLoopBackOff` and `Terminating` are only display words. They never appear in `status.phase`.

## Container states

Each container, in addition, is in exactly one of three states once the scheduler has placed the Pod and the kubelet starts working with the container runtime:

| State | Means | What `kubectl describe pod` adds |
|---|---|---|
| `Waiting` | not running and not finished: it is still doing start-up work such as pulling an image or applying Secret data | a `Reason` for the wait |
| `Running` | executing; if there is a `postStart` hook it has already finished | when it started |
| `Terminated` | it ran and then ended, with success or failure | reason, exit code, start and finish time |

A container with a `preStop` hook runs the hook **before** it enters `Terminated`.

The exit code is the first clue in a crash. By the usual Unix convention, `137` means the process was killed by `SIGKILL` (128 + 9) and `143` means it ended on `SIGTERM` (128 + 15). `137` with the reason `OOMKilled` is the memory limit at work.

A container that was added to a running Pod through the dynamic containers feature (Pods section) is `Waiting` with the reason `Unallocated` until the kubelet allocates it.

## Where it all comes from

The kubelet reconciles in a loop: it compares the Pod's spec with what the runtime reports and acts on the difference. That is the same pattern as in the rest of Kubernetes (see the What Kubernetes is section), applied on one node.

A few commands read the facts directly:

```
kubectl get pod shop-api -o jsonpath='{.status.phase}'
kubectl describe pod shop-api
kubectl logs shop-api --previous
kubectl get events --field-selector involvedObject.name=shop-api
```

`--previous` shows the logs of the last terminated container instance, which is what you want when the current one just restarted.

> **Note:** a Pod can be created but not **scheduled** yet. A scheduling gate can hold it back on purpose until some other process removes the gate: the Pod stays `Pending` with no node. The Scheduling section covers gates.

> **Key idea:** the phase is a five-value summary (Pending, Running, Succeeded, Failed, Unknown) and says little about health; real detail is in each container's state (Waiting, Running, Terminated), and the STATUS column of kubectl is a display text, not the phase.
