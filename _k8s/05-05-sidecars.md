---
title: "Sidecars"
order: 5
level: pods
summary: "Native sidecar containers: an init container with restartPolicy Always that starts before the app, keeps running beside it and stops after it, and how that differs from init and app containers."
topics: ["sidecar", "restartPolicy: Always", "initContainers"]
takeaways:
  - "A native sidecar is an init container with `restartPolicy: Always`: it starts in order and then keeps running beside the app."
  - "A sidecar only has to be started, not finished, before the next container begins; a `startupProbe` defines started."
  - "On shutdown the app containers stop first, then sidecars stop in reverse order of the spec."
  - "Sidecars support all probes and `lifecycle`, and their readiness counts towards Pod readiness."
  - "Sidecar requests are added to the app, so list regular init containers before sidecars to keep their requests from stacking."
---

## A helper that lives as long as the app

A **sidecar** is a helper container that runs next to the app container for the whole life of the Pod: a log shipper, a proxy, a certificate refresher, a metrics agent. It shares the Pod's network and can share volumes, so it can extend the app without changing the app's code.

Before native support, a sidecar was just a second entry in `containers`, which gave you no control over who started first or stopped last. Kubernetes now builds sidecars from init containers. You write the helper under `initContainers` and give it `restartPolicy: Always`. Sidecar containers are stable (since v1.33), so no feature gate is needed.

```yaml
initContainers:
  - name: log-tail
    image: busybox:1.37
    restartPolicy: Always
```

That one field turns "run to completion" into "start, then keep running". The kubelet treats such a container as a sidecar.

## An example

A Deployment whose app writes a log file and a sidecar that follows it. Both mount the same `emptyDir`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: writer
  labels:
    app: writer
spec:
  replicas: 2
  selector:
    matchLabels:
      app: writer
  template:
    metadata:
      labels:
        app: writer
    spec:
      volumes:
        - name: logs
          emptyDir: {}
      initContainers:
        - name: log-tail
          image: busybox:1.37
          restartPolicy: Always
          command:
            - sh
            - -c
            - 'tail -F /logs/app.log'
          volumeMounts:
            - name: logs
              mountPath: /logs
      containers:
        - name: app
          image: busybox:1.37
          command:
            - sh
            - -c
            - 'while true; do date >> /logs/app.log; sleep 5; done'
          volumeMounts:
            - name: logs
              mountPath: /logs
```

Everything in the Deployment is covered in the Deployments section. What matters here is the Pod template: `log-tail` sits under `initContainers` and has `restartPolicy: Always`.

## Start and stop order

Because a sidecar is an init container, it takes part in the same ordered startup.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 236" role="img" aria-label="A timeline with three bars. The regular init container setup runs first and exits. When it has exited, the sidecar log-tail starts and keeps running to the end of the Pod. Once the sidecar has started, the app container starts. At shutdown the app container stops first, and only then does the sidecar stop.">
    <defs><marker id="side-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="20" width="150" height="40" rx="8" /><text x="85" y="40">setup</text></g>
    <g class="node node--call"><rect x="170" y="84" width="530" height="40" rx="8" /><text x="435" y="104">log-tail (sidecar)</text></g>
    <g class="node node--proc"><rect x="250" y="176" width="330" height="40" rx="8" /><text x="415" y="196">app</text></g>
    <path class="edge" d="M85 60V104H170" marker-end="url(#side-head)" />
    <text class="edge-label" x="40" y="84">exit 0</text>
    <path class="edge" d="M250 124V176" marker-end="url(#side-head)" />
    <text class="edge-label" x="302" y="155">started</text>
    <path class="edge" d="M580 196H610V124" marker-end="url(#side-head)" />
    <text class="edge-label" x="660" y="160">stops last</text>
  </svg>
  <figcaption>Time runs left to right: the sidecar starts before the app and is shut down after it</figcaption>
</figure>

1. Init containers and sidecars start **in the order listed** under `initContainers`.
2. A regular init container must finish before the next entry starts. A sidecar only has to be **started** (a process is running, or its `startupProbe` has succeeded). Then the next entry begins.
3. When all of them are started or done, the app containers start.
4. On shutdown, the kubelet waits until the app containers have fully stopped. Then it stops the sidecars in **reverse** order of the spec.

So the app can count on the sidecar being up when it starts and while it stops. That is the main thing the old second-container trick could not promise.

## Probes, readiness and exit codes

Unlike regular init containers, a sidecar supports all the probes (`startupProbe`, `readinessProbe`, `livenessProbe`) and `lifecycle`. A `readinessProbe` on a sidecar counts towards whether the **Pod** is ready. A `startupProbe` decides when the sidecar counts as started and so when the next container may begin.

A sidecar's own graceful shutdown matters less. If the other containers use up the grace period, the sidecar gets `SIGTERM` and `SIGKILL` right after, with no time to finish cleanly. A non-zero exit code from a sidecar at Pod shutdown is therefore normal, and tools that watch exit codes should ignore it.

## Sidecars in Jobs

A Job's Pod is done when its app containers finish. A native sidecar does not stop that: when the main container exits, the Pod can complete even though the sidecar was still running. (A sidecar written as a second app container does keep the Pod, and so the Job, from finishing, which is why people used to hack around it.)

## Resources and image changes

Sidecars keep running, so their requests are **added** to the app containers' requests. Order matters for init containers: when an init container starts, the sidecars listed before it are already running, so its effective request is its own plus theirs. The Pod request is the larger of that peak and the steady-state sum.

| Phase | Running then | Request counted |
|---|---|---|
| init `setup`, if listed after `log-tail` | `log-tail` + `setup` | 50m + 200m = 250m |
| steady state | `log-tail` + `app` | 50m + 100m = 150m |
| **Pod** | | **250m** |

(That assumes `log-tail` requests 50m, `setup` 200m and `app` 100m. If `setup` were listed before `log-tail`, the peak would be 200m and the Pod would need only 200m.) Put regular init containers **before** the sidecars when you can, so their requests do not stack on top of a sidecar.

Changing a sidecar's image restarts that container, not the Pod.

## Which kind of container?

| | Init container | Sidecar | App container |
|---|---|---|---|
| Where | `initContainers` | `initContainers` + `restartPolicy: Always` | `containers` |
| Runs | to completion, before the app | alongside the app, all Pod life | all Pod life |
| Probes | none | all | all |
| Stops | on its own | after the app containers | with the Pod |
| Typical use | setup, waiting | proxy, log shipper, agent | the application |

> **Note:** a sidecar that is slow to become ready delays the rest of Pod startup, because later containers wait for it. A broken sidecar can keep an otherwise healthy app from starting at all. Give it a startup probe, and keep it small.

> **Key idea:** a native sidecar is an init container with `restartPolicy: Always`: it starts in order, keeps running next to the app, can be probed, and is stopped only after the app has exited.
