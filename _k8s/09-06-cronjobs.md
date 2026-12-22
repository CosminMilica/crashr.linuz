---
title: "CronJobs"
order: 6
level: jobs
summary: "A CronJob as a crontab line that creates Jobs: schedule syntax and macros, time zones, concurrencyPolicy, startingDeadlineSeconds, suspend, history limits, missed runs, and why the work must be idempotent."
topics: ["CronJob", "schedule", "concurrencyPolicy", "startingDeadlineSeconds"]
takeaways:
  - "A CronJob only creates a Job at each tick; the Job creates the Pods."
  - "Set `timeZone` explicitly, or the schedule is read in the local time of `kube-controller-manager`."
  - "`concurrencyPolicy` is `Allow` (default), `Forbid` (skip the new run) or `Replace`; use `Forbid` for backups."
  - "If more than 100 ticks are missed, only one Job starts, so set `startingDeadlineSeconds` (not under 10)."
  - "A tick can be late, skipped or doubled, so the work must be idempotent; test with `kubectl create job --from=cronjob/NAME`."
---

## A Job on a timer

A **CronJob** creates a new Job on a repeating schedule. It is one line of a Unix `crontab` turned into an API object. The CronJob itself runs nothing: at each tick its controller creates a Job from a template, and that Job creates the Pods.

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: shop-nightly-report
  namespace: shop
spec:
  schedule: "30 2 * * *"
  timeZone: "Europe/Berlin"
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 600
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      backoffLimit: 2
      ttlSecondsAfterFinished: 86400
      template:
        spec:
          restartPolicy: OnFailure
          containers:
          - name: report
            image: busybox:1.37
            command: ["sh", "-c", "echo building the report"]
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="At every scheduled time the CronJob creates a Job from its jobTemplate. Each Job creates its own Pods. The CronJob keeps a limited number of finished Jobs, three successful and one failed by default, and deletes older ones.">
    <defs><marker id="cj-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H271" marker-end="url(#cj-head)" />
    <path class="edge" d="M471 40H531" marker-end="url(#cj-head)" />
    <text class="edge-label" x="221" y="28">each tick</text>
    <text class="edge-label" x="501" y="28">runs</text>
    <g class="node node--call"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">CronJob</text></g>
    <g class="node node--proc"><rect x="273" y="20" width="198" height="40" rx="8" /><text x="372" y="40">Job (one per run)</text></g>
    <g class="node node--proc"><rect x="533" y="20" width="206" height="40" rx="8" /><text x="636" y="40">Pods</text></g>
    <g class="node node--muted"><rect x="1" y="104" width="738" height="40" rx="8" /><text x="370" y="124">history limits: by default 3 successful and 1 failed Job are kept</text></g>
  </svg>
  <figcaption>The CronJob only creates Jobs on time; each Job manages its own Pods</figcaption>
</figure>

The `jobTemplate` has the schema of a Job's `spec` (with its own `metadata` for labels and annotations), so everything from the earlier modules applies to it. The CronJob name must be a valid DNS subdomain, but a DNS label is safer, and it can be at most **52** characters: the controller adds 11 characters to build the Job name, and a Job name may not exceed 63.

## The schedule

`spec.schedule` is required and has five fields:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>30</code><small>minute 0-59</small></span>
    <span class="part part--2"><code>2</code><small>hour 0-23</small></span>
    <span class="part part--3"><code>*</code><small>day of month 1-31</small></span>
    <span class="part part--4"><code>*</code><small>month 1-12</small></span>
    <span class="part part--plain"><code>*</code><small>day of week 0-6</small></span>
  </div>
  <figcaption><code>30 2 * * *</code> means every day at 02:30; the week starts on Sunday (0), or write <code>sun</code> to <code>sat</code></figcaption>
</figure>

| Syntax | Meaning | Example |
|---|---|---|
| `*` | every value (`?` means the same here) | `* * * * *` every minute |
| `a,b` | a list | `0 8,20 * * *` at 08:00 and 20:00 |
| `a-b` | a range | `0 9 * * mon-fri` weekdays at 09:00 |
| `*/n` or `a-b/n` | a step | `*/15 * * * *` every 15 minutes |

Macros replace the common cases:

| Macro | Same as |
|---|---|
| `@hourly` | `0 * * * *` |
| `@daily` or `@midnight` | `0 0 * * *` |
| `@weekly` | `0 0 * * 0` |
| `@monthly` | `0 0 1 * *` |
| `@yearly` or `@annually` | `0 0 1 1 *` |

### Time zones

Without a zone, the schedule is read in the local time of `kube-controller-manager`, which you should not have to guess. Set `spec.timeZone` to an IANA name such as `Etc/UTC` or `Europe/Berlin` to be explicit. Writing `CRON_TZ=...` or `TZ=...` inside `schedule` is not supported and the API rejects it.

## Overlap, lateness and pausing

### Concurrency policy

What if the previous run is still going when the next tick arrives? `spec.concurrencyPolicy` decides:

| Value | At the next tick, with the old Job still running |
|---|---|
| `Allow` (default) | a second Job starts; both run |
| `Forbid` | the new run is skipped |
| `Replace` | the old Job is replaced by the new one |

The policy applies to the Jobs of **one** CronJob. Different CronJobs never block each other. Use `Forbid` for work that must not overlap, such as a backup or a report that rewrites the same table.

### Starting deadline

`spec.startingDeadlineSeconds` is how late a run may start. If the controller could not create the Job in that window (it was down, the previous run blocked it under `Forbid`), the run is skipped, counted as failed, and the next tick is unaffected. Left unset, a late run has no deadline.

> **Note:** do not set it under 10 seconds: the controller looks at its CronJobs only every 10 seconds, so a run may then never start.

### Suspend

`spec.suspend: true` stops new Jobs from being created. It does not touch Jobs already running. The ticks that pass while it is suspended count as missed.

> **Note:** when you set `suspend` back to false on a CronJob with no starting deadline, the Job for the **most recent** missed tick starts immediately. Earlier missed ticks are not run.

## History

A CronJob keeps its finished Jobs, so you can see what happened, and deletes the oldest ones beyond a limit:

| Field | Default | `0` means |
|---|---|---|
| `successfulJobsHistoryLimit` | 3 | keep no successful Jobs |
| `failedJobsHistoryLimit` | 1 | keep no failed Jobs |

Keep at least one failed Job while you are learning what goes wrong: it holds the Pods and their logs. The `ttlSecondsAfterFinished` of the `jobTemplate` is a second, time-based way to clean up.

## Missed and doubled runs

The controller counts the ticks it missed since the last scheduled time (or, if you set a starting deadline, within the last `startingDeadlineSeconds`). If more than 100 are missed, it records a warning event and starts **one** Job for the most recent missed tick. The earlier ones are never started.

```
too many missed start times. Set or decrease .spec.startingDeadlineSeconds or check clock skew
```

Suppose a CronJob runs every minute and the controller is down for almost two hours. Without a deadline, it starts a single Job on its return. With `startingDeadlineSeconds: 200`, it only looks at the last 200 seconds (three ticks), so it counts only three missed ticks, stays far below the limit and starts a Job.

The reverse can happen as well: in unusual situations a tick produces **two** Jobs, or none. Kubernetes tries to avoid both but cannot rule them out, so the Jobs must be idempotent, just as the First Job module said of any Job. Each Job gets the annotation `batch.kubernetes.io/cronjob-scheduled-timestamp` with the time it was meant to run (RFC 3339), which lets a program tell a late run from a duplicate.

### Changing and testing

Editing a CronJob changes only the Jobs created afterwards. Running Jobs and their Pods are not touched. To test the template without waiting for the clock, create a Job from it:

```
kubectl create job shop-report-manual --from=cronjob/shop-nightly-report -n shop
```

> **Key idea:** a CronJob is a crontab line that creates a Job per tick: set `timeZone`, choose `Forbid` for work that must not overlap, set a `startingDeadlineSeconds` and history limits, and write the work to be idempotent, because a tick can be late, skipped or doubled.
