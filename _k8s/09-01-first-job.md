---
title: "First Job"
order: 1
level: jobs
summary: "What a Job is for, a minimal manifest, why only Never and OnFailure are allowed as restart policy, how to run it, read its logs and find its Pods, and why the work must be safe to run twice."
topics: ["Job", "restartPolicy", "kubectl create job", "job-name label"]
takeaways:
  - "A Job counts Pods that exit with code 0 and leaves them in place, so you can still read their logs."
  - "`restartPolicy` must be `Never` or `OnFailure`: `Never` makes a new Pod per failure, `OnFailure` reruns the container in place."
  - "Use `Never` while debugging, because every failed Pod and its logs stay."
  - "`kubectl delete job` deletes its Pods and their logs too, so read the logs first."
  - "A Job runs at least once, not exactly once, so make the work idempotent."
---

## Work that ends

A Deployment keeps Pods running forever. If one exits, even with success, it is started again. That is wrong for work that has an end: a database migration, a nightly report, a batch of image thumbnails. For those you want "run this until it succeeds once, then stop".

That is a **Job**. It creates one or more Pods, retries them when they fail, counts the successful ones, and is done when it has enough. The Pods are not removed when they finish, so you can still read their logs.

| | Deployment | Job |
|---|---|---|
| Pod expected to | run forever | exit with code 0 |
| Pod exits with success | replaced | counted, then left alone |
| Pod exits with an error | restarted or replaced | retried, up to a limit |
| Finished when | never | enough Pods succeeded |
| Allowed `restartPolicy` | `Always` only | `Never` or `OnFailure` |

A Job is also better than a bare Pod for one-off work. A bare Pod that sat on a node that was rebooted is gone for good. A Job notices the Pod is missing and starts another one.

## A minimal Job

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: shop-migrate
  namespace: shop
spec:
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: migrate
        image: busybox:1.37
        command: ["sh", "-c", "echo running migration; sleep 5; echo done"]
```

Only `spec.template` is required. It is a Pod template, the same schema as a Pod's `spec`, nested one level down and without `apiVersion` or `kind`. Everything else has a default: one Pod, one completion, six retries.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="The Job controller creates Pod 1. Pod 1 exits with code 1 and is marked Failed, so the controller creates Pod 2. Pod 2 exits with code 0, the Job reaches its one required completion, and the Job gets the Complete condition. Both Pods stay in the API so their logs can be read.">
    <defs><marker id="fj-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 38H201" marker-end="url(#fj-head)" />
    <path class="edge" d="M341 38H401" marker-end="url(#fj-head)" />
    <path class="edge" d="M472 58V110" marker-end="url(#fj-head)" />
    <path class="edge" d="M541 130H591" marker-end="url(#fj-head)" />
    <text class="edge-label" x="171" y="26">creates</text>
    <text class="edge-label" x="371" y="26">exit 1</text>
    <text class="edge-label" x="515" y="88">new Pod</text>
    <text class="edge-label" x="566" y="118">exit 0</text>
    <g class="node node--call"><rect x="1" y="18" width="140" height="40" rx="8" /><text x="71" y="38">Job</text></g>
    <g class="node node--proc"><rect x="203" y="18" width="138" height="40" rx="8" /><text x="272" y="38">Pod 1</text></g>
    <g class="node node--muted"><rect x="403" y="18" width="138" height="40" rx="8" /><text x="472" y="38">Pod 1 Failed</text></g>
    <g class="node node--proc"><rect x="403" y="110" width="138" height="40" rx="8" /><text x="472" y="130">Pod 2</text></g>
    <g class="node node--ok"><rect x="593" y="110" width="146" height="40" rx="8" /><text x="666" y="130">Complete</text></g>
  </svg>
  <figcaption>The Job counts Pods that succeed; with <code>Never</code> a failed Pod is not restarted in place but replaced by a new one</figcaption>
</figure>

## Restart policy: Never or OnFailure

A Pod template inside a Job must set `restartPolicy` to one of two values. The default of `Always` is rejected, because a container that restarts after success would never let the Job finish.

| Value | A container exits with an error | Good for |
|---|---|---|
| `Never` | the Pod is marked `Failed`; the Job creates a **new Pod** | debugging: every failed Pod and its logs stay |
| `OnFailure` | the kubelet re-runs the container **in the same Pod** | cheap retries, no new Pod and no new scheduling |

Both count towards the retry limit (see the Retries module). With `OnFailure` the Pod is deleted when the Job gives up, and with it the logs of the last attempt. Prefer `Never` while you are getting a Job to work, or ship the logs somewhere else.

## Run it and look at it

```
kubectl apply -f shop-migrate.yaml
kubectl get jobs -n shop
kubectl get pods -n shop -l batch.kubernetes.io/job-name=shop-migrate
kubectl logs job/shop-migrate -n shop
kubectl wait --for=condition=complete job/shop-migrate --timeout=120s -n shop
kubectl delete job shop-migrate -n shop
```

You can also make a quick Job without a file. Everything after `--` is the command:

```
kubectl create job shop-migrate --image=busybox:1.37 -n shop -- sh -c "echo running migration"
```

The Job controller labels its Pods so you can find them. The Pod name is the Job name plus a random suffix.

| Label | Value |
|---|---|
| `batch.kubernetes.io/job-name` | the Job's name |
| `batch.kubernetes.io/controller-uid` | the Job's UID |

You never write a `selector` for a Job. The system picks one based on the UID so that two Jobs never claim each other's Pods. The Job name must be a valid DNS subdomain of at most 63 characters, but a plain DNS label is safer, because the name ends up in Pod hostnames.

`kubectl delete job` also deletes the Pods it created, and their logs go with them. That is why you read the logs first, and why a cleanup rule is better than deleting by hand (the Finishing module).

## Plan for a second run

> **Note:** Kubernetes promises that a Job runs **at least once**, not exactly once. Even with `parallelism: 1`, `completions: 1` and `restartPolicy: Never`, the same program can occasionally be started twice (node failures, kubelet restarts and evictions are the usual causes).

So the program inside must cope with:

- leftovers of a previous attempt: half-written files, a lock that was never released, rows already inserted;
- a second copy running at the same moment, when parallelism is above one.

Write results to a temporary name and rename at the end, use `INSERT ... ON CONFLICT DO NOTHING`, take a lock with a timeout. The pattern is the same as for any retried job in a pipeline: make the work **idempotent**.

> **Key idea:** a Job runs Pods until enough of them exit with code 0, replacing failed ones; it needs `restartPolicy` `Never` or `OnFailure`, and because a run can be repeated, the work itself must be safe to run twice.
