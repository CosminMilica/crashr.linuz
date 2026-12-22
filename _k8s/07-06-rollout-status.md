---
title: "Rollout health"
order: 6
level: deployments
summary: "Reading a Deployment's status and conditions, the three rollout states (progressing, complete, failed), the progress deadline, and what to check when a rollout stalls."
topics: ["conditions", "progressDeadlineSeconds", "rollout status", "ProgressDeadlineExceeded"]
takeaways:
  - "A rollout is progressing, complete or failed, read from the `Progressing` condition; `Available` is a separate condition."
  - "`kubectl rollout status` exits 0 when complete and 1 on a missed progress deadline, which makes it the pipeline gate."
  - "`progressDeadlineSeconds` defaults to 600 and must exceed `minReadySeconds`."
  - "A failed rollout is only a report: Kubernetes keeps retrying and never rolls back by itself."
  - "Stalls come from pull errors, failing readiness, quota (`FailedCreate`), no node room or crashes; read the events down the chain."
---

## Three states of a rollout

A Deployment is always in one of three states, and each one is a **condition** in its `status.conditions`.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Three states of a rollout. After a template change the Deployment is Progressing. When all Pods are updated and available and no old Pods remain, it is Complete. If there is no progress within the progress deadline, it is Failed. A failed rollout that later makes progress again becomes Complete.">
    <defs><marker id="st-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 40H341" marker-end="url(#st-head)" />
    <path class="edge" d="M121 60V120H341" marker-end="url(#st-head)" />
    <path class="edge" d="M441 100V60" marker-end="url(#st-head)" />
    <text class="edge-label" x="291" y="28">available</text>
    <text class="edge-label" x="235" y="108">deadline passed</text>
    <text class="edge-label" x="530" y="84">progress resumes</text>
    <g class="node node--proc"><rect x="1" y="20" width="240" height="40" rx="8" /><text x="121" y="40">Progressing</text></g>
    <g class="node node--ok"><rect x="343" y="20" width="196" height="40" rx="8" /><text x="441" y="40">Complete</text></g>
    <g class="node node--call"><rect x="343" y="100" width="196" height="40" rx="8" /><text x="441" y="120">Failed</text></g>
  </svg>
  <figcaption>"Failed" only means the deadline passed: the controller keeps trying and nothing is rolled back</figcaption>
</figure>

| State | `Progressing` condition | Meaning |
|---|---|---|
| progressing | `status: "True"`, reason `NewReplicaSetCreated`, `FoundNewReplicaSet` or `ReplicaSetUpdated` | a new ReplicaSet was created, a ReplicaSet is scaling up or down, or new Pods just became ready or available |
| complete | `status: "True"`, reason `NewReplicaSetAvailable` | every replica is updated and available, and no old replica is left |
| failed | `status: "False"`, reason `ProgressDeadlineExceeded` | no progress within `spec.progressDeadlineSeconds` (it can also fail early, for example with `ReplicaSetCreateError`) |

A second condition, `Available`, reports minimum availability under your strategy limits. It can stay `True` while `Progressing` is `False`: the old Pods still serve, the new ones are stuck. `Progressing` keeps the value `True` after completion until the next rollout starts; later changes in replica availability affect `Available`, not `Progressing`.

## Waiting in scripts

```
kubectl rollout status deployment/web -n shop
```

It prints progress lines such as `Waiting for rollout to finish: 2 out of 3 new replicas have been updated...` and then `deployment "web" successfully rolled out`. It matters in a pipeline because of the **exit code**.

| Result | Exit code |
|---|---|
| rollout complete | 0 |
| progress deadline exceeded | 1 (`error: deployment "web" exceeded its progress deadline`) |

`--timeout=5m` caps how long the command waits, and `--watch=false` prints the current state and returns at once. Without a deadline, a stuck rollout would never report failure to anything but a person.

## The progress deadline

`spec.progressDeadlineSeconds` is how many seconds the controller waits for progress before it records `ProgressDeadlineExceeded`. The default is 600. It has to be greater than `minReadySeconds`. Set it to match how long your app really needs to become ready, with a margin.

```
kubectl patch deployment/web -n shop -p '{"spec":{"progressDeadlineSeconds":300}}'
```

> **Note:** a failed state is only a report. Kubernetes does not roll back by itself; it keeps retrying. A pipeline, or a tool such as a progressive-delivery controller, has to read the condition and run `kubectl rollout undo`. While a Deployment is paused, the deadline is not checked.

## Why rollouts stall

When `kubectl rollout status` does not finish, find the new ReplicaSet's Pods and ask why they do not start.

| Cause | What you see |
|---|---|
| image cannot be pulled (typo, no access) | new Pods in `ErrImagePull` or `ImagePullBackOff` |
| readiness probe fails | new Pods `Running` but `0/1` ready |
| not enough quota | condition `ReplicaFailure` with reason `FailedCreate` and a message about exceeded quota |
| not enough permissions or a limit range rejects the Pod | `FailedCreate` with the rejection message |
| not enough room on the nodes | new Pods `Pending`; the Pod's events say why |
| the app crashes on start | `CrashLoopBackOff` |

```
kubectl describe deployment web -n shop
kubectl get rs -n shop
kubectl get pods -n shop
kubectl describe pod web-5b8d6c9f4-x2k4q -n shop
```

The Deployment's `Conditions:` and `Events:` show the controller's view. Then the ReplicaSet and the Pod's own events show why a Pod was refused or never became ready. Quota errors are the typical `FailedCreate` case: the Deployment's conditions list `ReplicaFailure True FailedCreate` next to `Progressing`, and once the deadline passes, `Progressing False ProgressDeadlineExceeded`. Free quota (scale something down, or raise the quota) and the rollout continues by itself, ending with `Progressing True NewReplicaSetAvailable`.

Everything that works on a healthy Deployment works on a failed one too: you can scale it, roll it back, or pause it to batch more fixes.

## The status block

`kubectl get deployment web -n shop -o yaml` shows the raw `status`. The counters are `replicas` (Pods of any version), `updatedReplicas` (current template), `readyReplicas`, `availableReplicas` and `unavailableReplicas`. `observedGeneration` is the last `metadata.generation` the controller has handled. If it is lower than the generation, the controller has not looked at your latest change yet, so do not trust the other numbers.

> **Key idea:** a rollout is progressing, complete or failed, and the `Progressing` condition says which. `kubectl rollout status` turns it into an exit code for pipelines, and `progressDeadlineSeconds` decides when a stall becomes a failure, but only you or your pipeline can roll back.
