---
title: "Shutdown"
order: 6
level: pod-lifecycle
summary: "What happens when a Pod is deleted: the grace period, preStop, SIGTERM and SIGKILL, endpoint removal, forced deletion, sidecar ordering and garbage collection."
topics: ["terminationGracePeriodSeconds", "SIGTERM", "preStop", "force delete"]
takeaways:
  - "Deleting a Pod starts a grace period, 30 seconds by default: `preStop` runs, then `SIGTERM`, and `SIGKILL` only at the deadline."
  - "Removal from Services runs in parallel with shutdown, so traffic can arrive after `SIGTERM`; a short `preStop` sleep bridges it."
  - "An app that always takes the full 30s ignores `SIGTERM`, often since a shell script is process 1; use `exec` in it."
  - "Sidecars get their signal after the last main container stops, in reverse order, all within one grace period."
  - "`--grace-period=0 --force` skips the kubelet confirmation, so a StatefulSet can end up with two Pods of one identity."
---

## Deleting is a request, not a kill

When a Pod is deleted (by you, a Deployment during an update, a drain), Kubernetes does not kill it at once. It writes a **deadline** on the object, the grace period, and lets the processes finish their work. Only if they are still there at the deadline are they killed.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Pod shutdown on two parallel paths that start when the Pod is deleted. The kubelet path: run the preStop hook, send SIGTERM, wait for the app to drain, send SIGKILL if it is still running at the end of the grace period, and the Pod object is removed. The control plane path: mark the Pod terminating and take it out of the Service endpoints. Both paths begin at the same time, so traffic may still arrive for a moment.">
    <defs><marker id="stp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="400" y="14">kubelet (on the node)</text>
    <text class="edge-label" x="400" y="130">control plane</text>
    <path class="edge" d="M126 105L146 55" marker-end="url(#stp-head)" />
    <path class="edge" d="M126 105L146 170" marker-end="url(#stp-head)" />
    <path class="edge" d="M256 55H276" marker-end="url(#stp-head)" />
    <path class="edge" d="M386 55H406" marker-end="url(#stp-head)" />
    <path class="edge" d="M516 55H536" marker-end="url(#stp-head)" />
    <path class="edge" d="M646 55H666" marker-end="url(#stp-head)" />
    <path class="edge" d="M286 170H306" marker-end="url(#stp-head)" />
    <g class="node node--proc"><rect x="2" y="85" width="124" height="40" rx="8" /><text x="64" y="105">delete</text></g>
    <g class="node node--call"><rect x="146" y="30" width="110" height="50" rx="8" /><text x="201" y="44">preStop</text><text x="201" y="66">hook</text></g>
    <g class="node node--call"><rect x="276" y="30" width="110" height="50" rx="8" /><text x="331" y="55">SIGTERM</text></g>
    <g class="node node--proc"><rect x="406" y="30" width="110" height="50" rx="8" /><text x="461" y="44">app</text><text x="461" y="66">drains</text></g>
    <g class="node node--muted"><rect x="536" y="30" width="110" height="50" rx="8" /><text x="591" y="55">SIGKILL</text></g>
    <g class="node node--ok"><rect x="666" y="30" width="94" height="50" rx="8" /><text x="713" y="44">Pod</text><text x="713" y="66">gone</text></g>
    <g class="node node--call"><rect x="146" y="145" width="140" height="50" rx="8" /><text x="216" y="159">marked</text><text x="216" y="181">Terminating</text></g>
    <g class="node node--muted"><rect x="306" y="145" width="214" height="50" rx="8" /><text x="413" y="159">removed from</text><text x="413" y="181">Service endpoints</text></g>
  </svg>
  <figcaption>Both paths start together: the kubelet stops the containers while the control plane stops sending traffic</figcaption>
</figure>

The steps, in order:

1. The API server stamps the Pod with a deletion time and the grace period. `kubectl` now shows it as `Terminating`. The default grace period is **30 seconds**.
2. At the same time:
   - the kubelet starts the local shutdown, and
   - the control plane takes the Pod out of the Services that select it, and controllers such as the ReplicaSet stop counting it as a valid replica. (A terminating endpoint is not deleted at once: it stays listed with `ready: false`, and a `serving` flag shows whether it can still finish requests. The Services section explains it.)
3. If a container has a `preStop` hook, the kubelet runs it first. The time it takes is **part of** the grace period. If it is still running when the period ends, the kubelet grants one extra 2 seconds.
4. The kubelet asks the runtime to send the **stop signal** (`SIGTERM` by default) to process 1 of each container.
5. When the grace period expires, anything still running gets `SIGKILL`.
6. The kubelet moves the Pod to a final phase and the API server removes the object.

The two paths in step 2 are not synchronized. A load balancer or a proxy may keep sending a request to the Pod for a short time after it has received `SIGTERM`. A well-behaved app therefore keeps serving normally for a moment, finishes in-flight requests and closes idle connections, and only then exits. A short `sleep` in `preStop` is a common way to bridge the gap.

## The levers

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-web
spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: web
      image: nginx:1.29
      ports:
        - containerPort: 80
      lifecycle:
        preStop:
          exec:
            command: ["sh", "-c", "sleep 5"]
```

| Lever | What it does |
|---|---|
| `terminationGracePeriodSeconds` | total time from deletion to `SIGKILL`, default 30; **raise it** if the app needs longer to drain or `preStop` is slow |
| `lifecycle.preStop` | a command or HTTP call that runs before the signal (the hooks themselves are in the Containers section) |
| stop signal | the image's `STOPSIGNAL`, if any, else `SIGTERM` for containerd and CRI-O |
| `kubectl delete pod X --grace-period=N` | overrides the period for this one delete |
| `kubectl delete pod X --now` | same as `--grace-period=1` |

The stop signal deserves a look. Many runtimes use the `STOPSIGNAL` baked into the image, so the signal your app receives may not be `SIGTERM`: the official nginx image, for example, declares `SIGQUIT`, which nginx treats as a graceful stop. You can set a signal per container with `lifecycle.stopSignal` (the `ContainerStopSignals` feature is beta since v1.38 and on by default); the Pod must set `spec.os.name`, and on Windows nodes only `SIGTERM` and `SIGKILL` are valid.

```yaml
spec:
  os:
    name: linux
  containers:
    - name: worker
      image: busybox:1.37
      lifecycle:
        stopSignal: SIGUSR1
```

Signal handling is where most shutdown problems are:

| Problem | Why |
|---|---|
| the app takes the full 30s to stop, every time | it ignores `SIGTERM`, usually because a shell script is process 1 and does not forward the signal; use `exec` in the script or run the binary directly |
| requests fail during a rollout | the app exits at once on `SIGTERM` while traffic is still arriving; add a `preStop` sleep and handle drain |
| data lost at shutdown | the grace period is shorter than the flush or checkpoint; raise it |
| `terminationGracePeriodSeconds: 0` | the Pod is killed at once, with no chance to stop; avoid it |

Containers get their signal at different times and in no guaranteed order. If order matters, use a `preStop` hook to coordinate, or use a sidecar.

## Sidecars shut down last

For Pods with sidecar containers (init containers with `restartPolicy: Always`) the kubelet changes the order. It waits until the last main container has fully stopped, and only then sends the signal to the sidecars, in the **reverse** order of their definition. A log shipper or proxy therefore stays available while the main container drains.

The catch: a slow main container delays the sidecars, and all of it must fit inside the one grace period. If the period ends first, everything still running is stopped at once with a very short extra period. If you used `preStop` tricks only to order shutdowns, a sidecar usually replaces them.

## Force deletion

By default, a delete waits until the kubelet confirms that the Pod is gone. `--grace-period=0` together with `--force` removes the object from the API immediately **without waiting for that confirmation**.

```
kubectl delete pod shop-web --grace-period=0 --force
```

| What happens | Consequence |
|---|---|
| the API object disappears now, so a new Pod can use the same name at once | for a StatefulSet that can mean two Pods with the same identity if the old one is still running |
| the kubelet still cleans up, and gives a very short grace period | the process may keep running for a moment, or indefinitely if the node is unreachable |

Use it for a Pod stuck on a dead node, not as a habit. StatefulSet Pods need extra care (StatefulSets section).

## Garbage collection of finished Pods

A `Failed` or `Succeeded` Pod stays in the API until someone deletes it, so that you can read its logs and status. The **PodGC** controller removes terminated Pods when their number goes above the threshold of the controller manager's `terminated-pod-gc-threshold` flag. It also removes:

- orphan Pods, bound to a node that no longer exists,
- terminating Pods that were never scheduled,
- terminating Pods on a not-ready node tainted `node.kubernetes.io/out-of-service`.

When PodGC removes such a Pod it first marks it failed if it is not in a final phase, and for orphans it adds a `DisruptionTarget` condition with the reason `DeletionByPodGC`.

> **Key idea:** deletion gives a Pod a grace period (default 30s) in which `preStop` and then `SIGTERM` run before `SIGKILL`, while traffic removal happens in parallel; make the app handle its stop signal, drain, and size `terminationGracePeriodSeconds` to fit.
