---
title: "Retries"
order: 3
level: jobs
summary: "How a Job retries: backoffLimit and the growing delay, how failures are counted for Never and OnFailure, activeDeadlineSeconds as a time limit, why a failed Job stays failed, and when replacement Pods are created."
topics: ["backoffLimit", "activeDeadlineSeconds", "podReplacementPolicy", "Failed"]
takeaways:
  - "`backoffLimit` (default 6) is the number of retries, with delays that double from 10 seconds up to ten minutes."
  - "A hanging Pod never fails and never counts, so set `activeDeadlineSeconds` to cap the Job total run time."
  - "On the Job spec `activeDeadlineSeconds` limits the whole Job; inside `template.spec` it limits only one Pod."
  - "A Job that is `Failed` is never restarted by Kubernetes: fix the cause, then delete and recreate it."
  - "`podReplacementPolicy: Failed` waits for the old Pod to be fully gone, which helps when Pods hold a GPU or licence."
---

## Retry with a limit

When a Pod of a Job fails, the Job starts another one. It does not do so forever: `spec.backoffLimit` is the number of **retries** allowed before the Job is declared failed. The default is 6.

The controller waits longer after each failure. The delay starts at 10 seconds and doubles (10 s, 20 s, 40 s and so on) up to a maximum of ten minutes. A broken image or a wrong password therefore does not create a Pod every second.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="A timeline of a Job whose Pods keep failing. The first Pod fails, and after 10 seconds a second Pod is created. It fails, and after 20 seconds a third Pod is created. It fails, and after 40 seconds a fourth Pod is created, and so on, with the delay doubling up to ten minutes. When the number of retries reaches backoffLimit, the Job gets the Failed condition and creates no more Pods.">
    <defs><marker id="rt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H181" marker-end="url(#rt-head)" />
    <path class="edge" d="M301 40H351" marker-end="url(#rt-head)" />
    <path class="edge" d="M471 40H521" marker-end="url(#rt-head)" />
    <path class="edge" d="M641 40H661" marker-end="url(#rt-head)" />
    <text class="edge-label" x="156" y="28">10 s</text>
    <text class="edge-label" x="326" y="28">20 s</text>
    <text class="edge-label" x="496" y="28">40 s</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">Pod 1 fails</text></g>
    <g class="node node--muted"><rect x="183" y="20" width="118" height="40" rx="8" /><text x="242" y="40">Pod 2 fails</text></g>
    <g class="node node--muted"><rect x="353" y="20" width="118" height="40" rx="8" /><text x="412" y="40">Pod 3 fails</text></g>
    <g class="node node--muted"><rect x="523" y="20" width="118" height="40" rx="8" /><text x="582" y="40">Pod 4 fails</text></g>
    <text class="edge-label" x="690" y="46">...</text>
    <g class="node node--call"><rect x="1" y="104" width="738" height="40" rx="8" /><text x="370" y="124">retries reach backoffLimit: the Job gets Failed and no new Pod is created</text></g>
  </svg>
  <figcaption>Each new Pod waits twice as long as the last, capped at ten minutes</figcaption>
</figure>

### What counts as a retry

| `restartPolicy` | Counted |
|---|---|
| `Never` | each Pod that ends in phase `Failed` |
| `OnFailure` | each container restart inside Pods that are `Pending` or `Running`, plus each Pod that ended `Failed` |

If either count reaches `backoffLimit`, the Job fails and any Pods still `Pending` or `Running` are terminated.

## A time limit

`backoffLimit` bounds the number of attempts, not the time they take. A Pod that hangs never fails and never counts. For that, set `spec.activeDeadlineSeconds`: the maximum time the Job may run, counted from its start, no matter how many Pods it used.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: shop-export
  namespace: shop
spec:
  backoffLimit: 4
  activeDeadlineSeconds: 600
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: export
        image: busybox:1.37
        command: ["sh", "-c", "echo exporting orders; sleep 30"]
```

When the deadline passes, every running Pod is terminated and the Job gets the condition `Failed` with the reason `DeadlineExceeded`. The deadline wins over `backoffLimit`: a Job that is still retrying creates no more Pods once the time is up.

> **Note:** `activeDeadlineSeconds` exists in two places. On the **Job** spec it limits the whole Job. On the **Pod** spec (inside `template.spec`) it limits one Pod. The API accepts the field in either place, so a line in the wrong block quietly limits the wrong thing.

## A failed Job stays failed

`restartPolicy` belongs to the Pod, not to the Job. Once a Job has the condition `Failed`, whether from `backoffLimit` or from the deadline, Kubernetes does not start it again. Someone has to look at the cause, fix it and delete and recreate the Job.

Unlike a Deployment that keeps trying, a Job gives up, so a failed Job is a signal worth an alert.

## Replacement Pods: now or later

When a Pod is deleted or evicted it spends some time in `Terminating` before it reaches the `Failed` phase. By default the controller does not wait: it creates the replacement as soon as it sees the deletion timestamp. For a short while there can then be more Pods than `parallelism`, or two Pods for one index.

`spec.podReplacementPolicy` changes that.

| Value | Replacement is created | Default when |
|---|---|---|
| `TerminatingOrFailed` | as soon as the old Pod is terminating or failed | the Job has no `podFailurePolicy` |
| `Failed` | only when the old Pod is fully `Failed` | the Job has a `podFailurePolicy` (and no other value is allowed) |

Use `Failed` when overlapping Pods are costly, for example when each Pod holds a GPU or a licence. The cost is that the replacement starts later. The Job status field `status.terminating` tells you how many Pods are on their way out.

> **Key idea:** `backoffLimit` (default 6, with doubling delays) bounds how often a Job retries and `activeDeadlineSeconds` bounds how long it runs; when either is hit the Job is `Failed` for good, and replacement Pods can be delayed until the old ones are really gone.
