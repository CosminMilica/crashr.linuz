---
title: "Finishing"
order: 5
level: jobs
summary: "The terminal conditions Complete and Failed, the earlier FailureTarget and SuccessCriteriaMet conditions, why finished Jobs pile up, and automatic cleanup with ttlSecondsAfterFinished."
topics: ["Complete", "Failed", "FailureTarget", "ttlSecondsAfterFinished"]
takeaways:
  - "A Job ends as `Complete` or `Failed` only after its Pods are gone; `FailureTarget` and `SuccessCriteriaMet` announce it earlier."
  - "Finished Jobs and their Pods stay behind forever unless something deletes them."
  - "Set `ttlSecondsAfterFinished` on every Job you create yourself; the TTL delete cascades to the Pods."
  - "Keep the TTL long enough for your logs to reach a store, because deleted Pods take their `kubectl logs` with them."
  - "The finalizer `batch.kubernetes.io/job-tracking` is how the controller counts Pods; check it on Pods stuck in `Terminating`."
---

## How a Job ends

A Job ends in one of two **terminal conditions**, which appear in `status.conditions`:

| Condition | Why it appears |
|---|---|
| `Complete` | the number of successful Pods reached `completions`, or a `successPolicy` was met |
| `Failed` | `backoffLimit` was exceeded, `activeDeadlineSeconds` passed, an index failed (or too many did), or a `FailJob` rule matched |

The terminal condition is added **after** all the Job's Pods are gone. Between the decision and that moment there is a short phase with a different condition:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="A Job decides it is finished, for example when a retry limit is reached. The controller first adds the condition FailureTarget, or SuccessCriteriaMet if the Job succeeded. Then the running Pods are terminated, which can take as long as their grace period. When all Pods are gone, the controller adds the terminal condition Failed or Complete.">
    <defs><marker id="fn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H231" marker-end="url(#fn-head)" />
    <path class="edge" d="M441 40H541" marker-end="url(#fn-head)" />
    <text class="edge-label" x="201" y="28">adds</text>
    <text class="edge-label" x="491" y="28">all gone</text>
    <g class="node node--muted"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">Job decides</text></g>
    <g class="node node--call"><rect x="233" y="10" width="208" height="60" rx="8" /><text x="337" y="30">FailureTarget or</text><text x="337" y="52">SuccessCriteriaMet</text></g>
    <g class="node node--ok"><rect x="543" y="10" width="196" height="60" rx="8" /><text x="641" y="30">Failed or Complete</text><text x="641" y="52">terminal, final</text></g>
    <g class="node node--proc"><rect x="233" y="100" width="208" height="40" rx="8" /><text x="337" y="120">Pods shut down</text></g>
    <path class="edge" d="M337 70V100" marker-end="url(#fn-head)" />
  </svg>
  <figcaption>The grace period of the Pods sits between "decided" and "terminal"</figcaption>
</figure>

`FailureTarget` and `SuccessCriteriaMet` tell you the outcome without waiting for the Pods to stop. That matters when another system reacts to a failed Job. If it starts a replacement Job on `FailureTarget`, it gets going sooner but the old and the new Pods can run together and use extra capacity. If it waits for `Failed`, it saves resources and starts later.

## Finished Jobs stay behind

When a Job finishes, nothing is deleted: the Job object and its Pods remain, so you can read the status and the logs. That is useful, but it adds up. Every old Job and Pod is an object the API server has to hold, list and watch.

You have three ways to clean up:

| Way | How | Fits |
|---|---|---|
| by hand | `kubectl delete job NAME` (removes its Pods too) | one-off Jobs while you test |
| a time limit | `spec.ttlSecondsAfterFinished` | Jobs you create yourself |
| a count limit | history limits of a CronJob | Jobs a CronJob creates (the CronJobs module) |

> **Note:** a Job you create yourself and delete through the API without choosing how to treat dependents leaves its Pods behind (the default for such Jobs is to orphan them). A TTL deletes in cascade, so Pods go with the Job. This is one more reason to set a TTL on every Job you create directly.

## TTL after finished

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: shop-report
  namespace: shop
spec:
  ttlSecondsAfterFinished: 3600
  activeDeadlineSeconds: 900
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: report
        image: busybox:1.37
        command: ["sh", "-c", "echo building the daily report"]
```

The TTL controller starts a timer when the Job gets `Complete` or `Failed`. When the time is up, the Job becomes eligible for deletion with all its dependents, so the Job and its Pods go together. Finalizers are respected, so deletion waits for them.

| Value | Effect |
|---|---|
| unset | the Job is never cleaned up by the TTL controller |
| `0` | eligible for deletion as soon as it finishes |
| `3600` | kept for an hour, enough to read logs and status |

Details that matter:

- you can set or change the TTL at any time, including on Jobs that already finished, which is how you clean up an old pile;
- if you **extend** a TTL after it has already expired, the Job may be deleted anyway, even if the update succeeded;
- the timer uses timestamps stored in the Job, so clock differences inside the cluster can make deletions early or late;
- a mutating admission webhook can set the field on every new Job, so that all Jobs in the cluster follow one policy.

Keep the TTL long enough for your logs to reach whatever stores them. Once the Pods are deleted, `kubectl logs` can no longer show anything.

## How the Job tracks its Pods

To count results, the controller must notice every Pod that disappears. It puts the finalizer `batch.kubernetes.io/job-tracking` on every Pod it creates and removes it only after the Pod has been recorded in the Job status. If you ever see Pods stuck in `Terminating` that belong to a Job, check whether this finalizer is still on them. External controllers that take over a Job must not use this finalizer: it is reserved for the built-in controller.

> **Key idea:** a Job ends as `Complete` or `Failed` once its Pods are gone, with `FailureTarget` and `SuccessCriteriaMet` announcing the outcome earlier, and it stays in the API until something deletes it, so set `ttlSecondsAfterFinished` on every Job you create yourself.
