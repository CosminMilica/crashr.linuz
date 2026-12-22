---
title: "Parallel Jobs"
order: 2
level: jobs
summary: "completions and parallelism, the three kinds of Job, Indexed mode and the completion index, the common work-splitting patterns, and scaling an Indexed Job while it runs."
topics: ["completions", "parallelism", "Indexed", "JOB_COMPLETION_INDEX"]
takeaways:
  - "`completions` is how many Pods must succeed; `parallelism` is how many run at once, and it is only a ceiling."
  - "Leave `completions` unset for a work queue: once one Pod succeeds and the rest exit, the Job is done."
  - "`completionMode: Indexed` gives each Pod an index from 0 to `completions - 1` in `JOB_COMPLETION_INDEX`."
  - "Prefer one Indexed Job or a queue over many Job objects when the item count is large."
  - "When you shrink an Indexed Job by patching `parallelism` and `completions` together, the highest indexes go first."
---

## Two numbers

Two fields decide the shape of a Job:

| Field | Meaning | Default |
|---|---|---|
| `spec.completions` | how many Pods must succeed for the Job to be complete | 1 (when both fields are unset) |
| `spec.parallelism` | how many Pods may run at the same time | 1 |

Together they give three kinds of Job.

| Kind | `completions` | `parallelism` | Done when |
|---|---|---|---|
| Single | unset | unset | its one Pod succeeds |
| Fixed count | a number, such as 6 | any, such as 3 | that many Pods have succeeded |
| Work queue | **unset** | a number, such as 3 | one Pod has succeeded and all the others have exited |

A work queue Job has no count at all. The Pods share a queue (or a database table) outside Kubernetes, pull items from it until it is empty, and exit. As soon as one Pod exits with success, no new Pods are started, and the Pods that are still running are left to finish. So every Pod must be able to tell on its own that the queue is empty, and nobody should still be working on an item after a peer has declared success.

Setting `parallelism: 0` pauses a Job: no Pods run until you raise it again.

### Why you may see fewer Pods than parallelism

`parallelism` is a ceiling, not a promise. The number of Pods running at one moment can be lower because:

- a fixed-count Job never runs more Pods than it has completions left to collect;
- the controller has not caught up yet, or could not create Pods (a `ResourceQuota` is exhausted, a permission is missing);
- many earlier failures made the controller slow down the creation of new Pods;
- Pods that were shut down gracefully are still stopping.

## Indexed Jobs

In the default mode, `NonIndexed`, all Pods are interchangeable: each success counts one. That is fine for a queue, but not when every Pod must handle **its own slice** of a known set of work, such as shard 0 to shard 5 of a table.

Set `completionMode: Indexed` (it needs `completions`) and every Pod gets an index from 0 to `completions - 1`. The Job is complete when each index has one successful Pod.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: shop-thumbs
  namespace: shop
spec:
  completions: 6
  parallelism: 3
  completionMode: Indexed
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: resize
        image: busybox:1.37
        command: ["sh", "-c", "echo resizing shard $JOB_COMPLETION_INDEX of 6; sleep 10"]
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="An Indexed Job with six completions and parallelism three. Three Pods run now, with indexes 0, 1 and 2. Indexes 3, 4 and 5 wait. When a Pod finishes, the controller starts a Pod for the next index that has no success yet. The Job is complete when every index from 0 to 5 has one successful Pod.">
    <defs><marker id="pj-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 80H291" marker-end="url(#pj-head)" />
    <path class="edge" d="M241 80H266V30H291" marker-end="url(#pj-head)" />
    <path class="edge" d="M241 80H266V130H291" marker-end="url(#pj-head)" />
    <path class="edge" d="M481 80H531" marker-end="url(#pj-head)" />
    <text class="edge-label" x="506" y="68">next</text>
    <g class="node node--call"><rect x="1" y="50" width="240" height="60" rx="8" /><text x="121" y="70">Job</text><text x="121" y="92">6 completions, 3 at once</text></g>
    <g class="node node--proc"><rect x="293" y="10" width="188" height="40" rx="8" /><text x="387" y="30">Pod index 0</text></g>
    <g class="node node--proc"><rect x="293" y="60" width="188" height="40" rx="8" /><text x="387" y="80">Pod index 1</text></g>
    <g class="node node--proc"><rect x="293" y="110" width="188" height="40" rx="8" /><text x="387" y="130">Pod index 2</text></g>
    <g class="node node--muted"><rect x="533" y="50" width="206" height="60" rx="8" /><text x="636" y="70">waiting</text><text x="636" y="92">indexes 3, 4, 5</text></g>
    <g class="node node--ok"><rect x="1" y="182" width="738" height="40" rx="8" /><text x="370" y="202">complete when every index 0 to 5 has one successful Pod</text></g>
  </svg>
  <figcaption>The index, not the Pod, is what must succeed: a retry of index 2 is a new Pod with the same index</figcaption>
</figure>

A Pod can read its index in four ways:

| Where | Name |
|---|---|
| annotation | `batch.kubernetes.io/job-completion-index` |
| label | `batch.kubernetes.io/job-completion-index` |
| hostname | `<job-name>-<index>` |
| environment variable | `JOB_COMPLETION_INDEX` |

The Pod name is `<job-name>-<index>-<random>`. The hostname pattern lets the Pods of an Indexed Job find each other by DNS when the Job is paired with a headless Service (the Services section covers those), which is how some distributed training frameworks start.

In rare cases (a node failure, a kubelet restart, an eviction) two Pods can be started for the same index. Only the first one to succeed counts, and the controller deletes the other as soon as it notices it.

## Which pattern fits?

All Pods of a Job come from one template, so they run the same command. A pattern is a way to give each Pod different work.

| Pattern | Jobs | `completions` | `parallelism` | Use it when |
|---|---|---|---|---|
| Queue, one Pod per item | 1 | the number of items | any | each item is a heavy task and the program can read from a queue |
| Queue, Pods drain it | 1 | unset | any | many small items, so fewer Pods than items is cheaper |
| Indexed, static split | 1 | the number of slices | any | the program is unchanged and can pick its slice from the index |
| Pod-to-Pod talk | 1 | N | N | the Pods compute together (needs a headless Service) |
| One Job per item | one per item | 1 | 1 | few items, or each needs its own settings; templated by a tool |

Many Job objects cost the API server and you: each is an object to create, watch and clean up. For a large number of items, prefer a single Indexed Job or a queue.

## Scaling an Indexed Job

An Indexed Job can be resized while it runs, by changing `parallelism` and `completions` together so they stay equal:

```
kubectl patch job/shop-thumbs --type=strategic --patch '{"spec":{"parallelism":8,"completions":8}}' -n shop
```

When the Job shrinks, the Pods with the **highest** indexes are removed first. This is meant for work such as MPI or PyTorch training, where the number of workers changes. A Job that uses gang scheduling follows its gang size instead (the Workloads & gang scheduling section).

> **Key idea:** `completions` is how many successes you need and `parallelism` how many Pods run at once; leave `completions` unset for a queue, or use `Indexed` mode so each Pod receives an index in `JOB_COMPLETION_INDEX` and can take its own slice.
