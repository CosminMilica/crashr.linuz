---
title: "Restarts"
order: 3
level: pod-lifecycle
summary: "How the kubelet restarts containers: restartPolicy, the backoff behind CrashLoopBackOff, per-container restart rules and the settings that change the delay."
topics: ["restartPolicy", "CrashLoopBackOff", "backoff", "restartPolicyRules"]
takeaways:
  - "The kubelet restarts containers in place per `restartPolicy`: `Always` (default), `OnFailure` or `Never`."
  - "Restart delays are 10s, 20s, 40s and so on, capped at 300s, and reset after 10 minutes of problem-free running."
  - "`CrashLoopBackOff` just means crashed with the backoff timer running; start with `kubectl logs POD --previous`, then `describe`."
  - "`restartPolicyRules` can restart one container on chosen exit codes, so a Pod can tell retryable errors from final ones."
  - "Restarting the kubelet does not stop the Pods; use `kubectl drain` to stop a node on purpose."
---

## Who restarts what

When a container exits, **the kubelet on that node** decides whether to start it again. This is a local, fast repair: a new container in the **same** Pod on the **same** node. Anything bigger (a lost node, an eviction) is not the kubelet's job; a controller creates a replacement Pod.

The decision comes from `spec.restartPolicy`, which covers every app container of the Pod and also its ordinary init containers.

| Value | Restarts after exit 0 | Restarts after a non-zero exit | Used by |
|---|---|---|---|
| `Always` (default) | yes | yes | Deployments, StatefulSets, DaemonSets: they only allow `Always` |
| `OnFailure` | no | yes | Jobs that should retry failures |
| `Never` | no | no | Jobs and one-shot Pods that must not retry in place |

A sidecar container (an init container with its own `restartPolicy: Always`, covered in the Pods section) ignores the Pod-level value and always restarts, whatever its exit code.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: nightly-report
spec:
  restartPolicy: OnFailure
  containers:
    - name: report
      image: busybox:1.37
      command: ["sh", "-c", "echo building report; exit 0"]
```

An exit code 0 ends this Pod in `Succeeded`. A non-zero exit makes the kubelet start the container again, with the delay described next.

> **Note:** the policy is about restarts **inside** one Pod. A Job has its own retry logic on top (a new Pod after the old one failed). Retries by Jobs are in the Jobs section.

## The backoff and CrashLoopBackOff

A container that fails instantly would be restarted thousands of times a minute. To prevent that, the kubelet waits longer after each crash.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 154" role="img" aria-label="Restart delays after repeated crashes grow by doubling: 10 seconds, 20, 40, 80, 160, and then stay at the 300 second cap. If the container then runs for 10 minutes without a problem, the delay resets and the next crash is treated as the first.">
    <defs><marker id="rst-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M92 30H112" marker-end="url(#rst-head)" />
    <path class="edge" d="M204 30H224" marker-end="url(#rst-head)" />
    <path class="edge" d="M316 30H336" marker-end="url(#rst-head)" />
    <path class="edge" d="M428 30H448" marker-end="url(#rst-head)" />
    <path class="edge" d="M540 30H560" marker-end="url(#rst-head)" />
    <path class="edge" d="M652 30H672" marker-end="url(#rst-head)" />
    <g class="node node--call"><rect x="2" y="10" width="90" height="40" rx="8" /><text x="47" y="30">10s</text></g>
    <g class="node node--call"><rect x="114" y="10" width="90" height="40" rx="8" /><text x="159" y="30">20s</text></g>
    <g class="node node--call"><rect x="226" y="10" width="90" height="40" rx="8" /><text x="271" y="30">40s</text></g>
    <g class="node node--call"><rect x="338" y="10" width="90" height="40" rx="8" /><text x="383" y="30">80s</text></g>
    <g class="node node--call"><rect x="450" y="10" width="90" height="40" rx="8" /><text x="495" y="30">160s</text></g>
    <g class="node node--muted"><rect x="562" y="10" width="90" height="40" rx="8" /><text x="607" y="30">300s</text></g>
    <g class="node node--muted"><rect x="674" y="10" width="64" height="40" rx="8" /><text x="706" y="30">300s</text></g>
    <text class="edge-label" x="370" y="100">after 10 minutes of healthy running the delay resets to 10s</text>
  </svg>
  <figcaption>Each failed restart doubles the wait until it reaches the 5 minute cap</figcaption>
</figure>

1. The first crash restarts the container at once.
2. Later crashes wait 10s, 20s, 40s and so on, capped at 300s (5 minutes).
3. While the kubelet is waiting, `kubectl` shows **`CrashLoopBackOff`**. It does not mean a special failure: it means "crashed, and the backoff timer is running".
4. After 10 minutes of problem-free running the timer resets, and the next crash counts as the first.

Common causes of a crash loop:

| Cause | How to see it |
|---|---|
| the app exits on its own: a bug, bad config, a missing file or env var | `kubectl logs POD --previous`, exit code in `describe` |
| the memory limit is too low | reason `OOMKilled`, exit code 137 |
| a liveness or startup probe keeps failing | probe failure events in `describe`; see the probe modules |
| a dependency is unreachable at start | app logs, connection errors |

The order of investigation: `kubectl logs --previous` first, then `kubectl describe pod` for events, then the manifest (env, mounts, resources), and only then the code. Raising a memory limit is a valid fix for `OOMKilled`, but be sure that is the reason first.

## Controlling the delay

Two feature gates change the backoff. Without either one, the defaults below apply.

| Setting | Effect |
|---|---|
| `ReduceDefaultCrashLoopBackOffDecay` (alpha since v1.33, off by default) | restarts begin at 1s and double up to a cap of 60s, cluster-wide |
| `KubeletCrashLoopBackOffMax` (beta since v1.35, on by default) | each node may set its own cap, between 1s and 300s |
| neither in effect | 10s start, 300s cap |

The per-node cap is a kubelet configuration field. This file is not a Kubernetes object you apply with `kubectl`; the node's administrator sets it.

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
crashLoopBackOff:
  maxContainerRestartPeriod: "100s"
```

With this the delays double from 10s up to 100s. If you set a cap below 10s, the first delay is the cap itself. With both gates turned on, the defaults become 1s and 60s, and a per-node value still wins, even if it is longer.

## Per-container rules

By default one policy covers the whole Pod. With the `ContainerRestartRules` feature (beta since v1.35, on by default) you can give a **single container** its own `restartPolicy` and a list of `restartPolicyRules`. A rule matches on the exit code and its action is `Restart`. The first matching rule wins; with no match, the container's own policy applies. If you set rules, you must also set that container's `restartPolicy` explicitly.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: importer
spec:
  restartPolicy: Never
  containers:
    - name: import
      image: busybox:1.37
      command: ["sh", "-c", "sleep 60; exit 42"]
      restartPolicy: Never
      restartPolicyRules:
        - action: Restart
          exitCodes:
            operator: In
            values: [42]
```

This container is not restarted for most failures, but exit code 42 (a "temporary problem, try again" signal that your own code chooses) restarts it. It lets one Pod tell **retryable** errors from **final** ones.

Other uses of per-container policy:

- `restartPolicy: Never` on an init container, with a Pod-level `Always`: if initialization fails the Pod fails instead of retrying forever, but once it succeeds the main container is restarted as usual.
- `restartPolicy: Never` on one container and `OnFailure` on its neighbour: only the neighbour is retried.

Restarts are best effort. A kubelet restart, runtime garbage collection or a lost connection to the control plane can lose state, so a container you expect never to run again may run once more. Design for that.

### Restart the whole Pod in place

With the `RestartAllContainersOnContainerExits` feature (beta since v1.36, on by default), a rule can use the action `RestartAllContainers`. When a container exits with a matching code, the kubelet restarts **every** container in the Pod, and runs the init containers again, without deleting the Pod.

| Kept | Lost |
|---|---|
| Pod UID, IP address, network namespace | container filesystems and processes |
| sandbox and attached devices | the grace period and `preStop` hooks (the shutdown is fast and skips them) |
| all volumes, including `emptyDir` | |

The Pod shows a `PodRestartInPlace` condition while it happens. This helps when rescheduling is expensive, as in long batch or training jobs, or when a watcher sidecar should be able to reset the whole Pod to a clean state. The action overrides any `restartPolicy`, and the scheduler only places such a Pod on nodes that declare support for the feature.

## When the kubelet itself restarts

Restarting the kubelet does **not** stop the Pods on the node. Containers keep running, and by default the kubelet does not change their `ready` values afterwards. To stop the Pods of a node on purpose, use `kubectl drain`. A feature gate, `ChangeContainerStatusOnKubeletRestart`, can bring back the older behaviour where `ready` becomes `false` after a kubelet restart; it is temporary and will be removed.

> **Key idea:** the kubelet restarts failed containers in place according to `restartPolicy` (`Always`, `OnFailure`, `Never`), waiting 10s, 20s, 40s and so on up to 5 minutes between attempts; `CrashLoopBackOff` is that waiting period, and the cause is almost always in `kubectl logs --previous` and `describe`.
