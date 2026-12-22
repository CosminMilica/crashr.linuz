---
title: "Failure policies"
order: 4
level: jobs
summary: "Pod failure policy rules by exit code or Pod condition (FailJob, Ignore, Count, FailIndex), a retry limit per index with maxFailedIndexes, a success policy for partial success, and naming rules in v1.38."
topics: ["podFailurePolicy", "backoffLimitPerIndex", "successPolicy", "FailIndex"]
takeaways:
  - "`podFailurePolicy` rules match exit codes or Pod conditions and pick `FailJob`, `Ignore`, `Count` or `FailIndex`; first wins."
  - "It needs `restartPolicy: Never`, and a disrupted Pod (`DisruptionTarget`) can be ignored so it uses no retry."
  - "`backoffLimitPerIndex` gives each shard its own retries; `maxFailedIndexes` stops the Job early."
  - "If any index fails, the finished Job is marked `Failed`, even when nearly all indexes succeeded."
  - "`successPolicy` lets an Indexed Job succeed early with `succeededIndexes` or `succeededCount`, unless a failure triggers first."
---

## Not every failure deserves a retry

`backoffLimit` treats all failures alike. That wastes effort in two cases:

- the program exited with a code that means "bad configuration" or "bug": ten more attempts will fail the same way;
- the Pod died because of something that is not its fault (a node drain, preemption): that should not use up a retry.

A **Pod failure policy** (`spec.podFailurePolicy`) lets you decide per failure. It is a list of rules checked against each failed Pod.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: shop-import
  namespace: shop
spec:
  backoffLimit: 6
  podFailurePolicy:
    rules:
    - action: FailJob
      onExitCodes:
        containerName: import
        operator: In
        values: [42]
    - action: Ignore
      onPodConditions:
      - type: DisruptionTarget
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: import
        image: busybox:1.37
        command: ["sh", "-c", "echo importing; sleep 20"]
```

Here exit code 42 from the `import` container means "the input file is invalid": fail the Job at once and stop the other Pods. A Pod that was disrupted (preempted, evicted by the API, or removed because of a taint) is replaced without using a retry.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A failed Pod is checked against the rules of the Pod failure policy in order. The first rule that matches decides the action. FailJob fails the whole Job now. Ignore creates a replacement Pod without using a retry. Count uses one retry, which is also what happens when no rule matches. FailIndex fails only that index of an Indexed Job.">
    <defs><marker id="fp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 105H171" marker-end="url(#fp-head)" />
    <path class="edge" d="M341 105H371V30H401" marker-end="url(#fp-head)" />
    <path class="edge" d="M371 105V80H401" marker-end="url(#fp-head)" />
    <path class="edge" d="M371 105V130H401" marker-end="url(#fp-head)" />
    <path class="edge" d="M371 105V180H401" marker-end="url(#fp-head)" />
    <g class="node node--muted"><rect x="1" y="85" width="130" height="40" rx="8" /><text x="66" y="105">Pod failed</text></g>
    <g class="node node--proc"><rect x="173" y="75" width="168" height="60" rx="8" /><text x="257" y="95">rules in order</text><text x="257" y="117">first match wins</text></g>
    <g class="node node--call"><rect x="403" y="10" width="336" height="40" rx="8" /><text x="571" y="30">FailJob: fail the Job now</text></g>
    <g class="node node--ok"><rect x="403" y="60" width="336" height="40" rx="8" /><text x="571" y="80">Ignore: replace, no retry used</text></g>
    <g class="node node--muted"><rect x="403" y="110" width="336" height="40" rx="8" /><text x="571" y="130">Count: one retry used (default)</text></g>
    <g class="node node--call"><rect x="403" y="160" width="336" height="40" rx="8" /><text x="571" y="180">FailIndex: fail that index only</text></g>
  </svg>
  <figcaption>A failure that matches no rule is handled like any other: it counts against <code>backoffLimit</code></figcaption>
</figure>

### Rules in detail

| Part | Meaning |
|---|---|
| `action` | `FailJob`, `Ignore`, `Count` or `FailIndex` (needs a per-index limit, see below) |
| `onExitCodes` | match the container's exit code: `operator` is `In` or `NotIn`, `values` the codes; `containerName` restricts it to one container (the name of a container or init container in the template), otherwise every container is checked |
| `onPodConditions` | match a Pod condition, such as `type: DisruptionTarget` |

Facts to keep in mind:

- the rules are checked from top to bottom and the first match decides;
- the Pod template must use `restartPolicy: Never`, or the kubelet would restart the container before the Job could look at the failure;
- the policy matches only Pods that have reached phase `Failed`; with a policy set, a Pod that is still terminating is replaced only when it is `Failed`;
- `podFailurePolicy` cannot be changed after the Job is created.

When a `FailJob` rule matches, the Job controller first adds the condition `FailureTarget` to start stopping the Pods, and when they are gone, the terminal condition `Failed`.

### Naming the rules

A rule can carry an optional `name` (a DNS label, unique in the list), such as `name: exit-code-42`. When a rule with `FailJob` fails the Job, its name is added to the failure message, so you do not have to count rule positions. This is **alpha in v1.38 and off by default**, behind the `PodFailurePolicyName` feature gate, which you must turn on in both `kube-apiserver` and `kube-controller-manager`. Without it the name is dropped from new Jobs.

## One retry budget per index

In an Indexed Job, a single stubborn shard can use up the whole `backoffLimit` and fail the Job while the other shards were fine. `spec.backoffLimitPerIndex` gives **each index its own retries**:

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: shop-reindex
  namespace: shop
spec:
  completions: 8
  parallelism: 4
  completionMode: Indexed
  backoffLimitPerIndex: 1
  maxFailedIndexes: 2
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: reindex
        image: busybox:1.37
        command: ["sh", "-c", "test $((JOB_COMPLETION_INDEX % 4)) -ne 3"]
```

Each index may be retried once. Indexes 3 and 7 always exit with an error, so each is tried twice and then marked failed. A failed index does not stop the others.

| Status field | Content |
|---|---|
| `status.completedIndexes` | indexes that succeeded, as ranges such as `0-2,4-6` |
| `status.failedIndexes` | indexes that ran out of retries |

Rules for the fields:

- `backoffLimitPerIndex` needs `completionMode: Indexed` and `restartPolicy: Never`;
- once it is set, `backoffLimit` defaults to a huge number, so only the per-index limit applies;
- when every index has finished and at least one failed, the Job is marked `Failed`, even if nearly all indexes succeeded;
- `maxFailedIndexes` stops the Job early: when more indexes than this have failed, the remaining Pods are terminated and the Job fails. In the example only two indexes fail, which does not exceed 2, so the other indexes finish and the Job is then marked `Failed`; a third failing index would stop it early.

The action `FailIndex` in a Pod failure policy marks an index failed at once, without spending its remaining retries.

## Success before the last index

Normally an Indexed Job succeeds when all indexes did. `spec.successPolicy` lets it succeed earlier, which is useful in two cases: a **leader and workers** layout where only the leader's result matters, and **simulations** where a few results are enough.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: shop-simulation
  namespace: shop
spec:
  completions: 10
  parallelism: 10
  completionMode: Indexed
  successPolicy:
    rules:
    - succeededIndexes: "0"
    - succeededCount: 6
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: sim
        image: busybox:1.37
        command: ["sh", "-c", "echo simulating run $JOB_COMPLETION_INDEX; sleep 60"]
```

| Rule has | The Job succeeds when |
|---|---|
| `succeededIndexes` only | all of the listed indexes (a range string such as `"0,2-3"`) have succeeded |
| `succeededCount` only | that many indexes, any ones, have succeeded |
| both | that many of the **listed** indexes have succeeded |

The rules are checked in order and the first one met wins. When a rule is met, the Job gets the condition `SuccessCriteriaMet` (reason `SuccessPolicy`), the remaining Pods are stopped, and then the Job gets `Complete`.

> **Note:** a terminating rule beats the success policy. If the Job also has `backoffLimit` or a `podFailurePolicy` and one of those triggers first, the Job fails and the success policy is ignored.

> **Key idea:** the default policy counts every failure as one retry; a `podFailurePolicy` sorts failures by exit code or Pod condition into `FailJob`, `Ignore`, `Count` and `FailIndex`, `backoffLimitPerIndex` gives each shard its own retries, and `successPolicy` lets an Indexed Job succeed before the last index.
