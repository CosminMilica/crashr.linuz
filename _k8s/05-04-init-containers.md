---
title: "Init containers"
order: 4
level: pods
summary: "Containers that run one after another to completion before the app starts: what they are for, the rules for retries and restarts, how their resources count and how to read their status."
topics: ["initContainers", "Init:0/2", "idempotent", "activeDeadlineSeconds"]
takeaways:
  - "Init containers go in `spec.initContainers` and run one at a time, in order, each exiting successfully before the app starts."
  - "A failed init container is retried until it succeeds, unless the Pod has `restartPolicy: Never`, which fails the whole Pod."
  - "`Init:0/2` in `kubectl get pod` means 0 of 2 init containers finished; read the stuck one with `kubectl logs POD -c NAME`."
  - "Regular init containers have no probes or `lifecycle`, and their code must be idempotent."
  - "The Pod request is the larger of the biggest init container request and the sum of the app containers requests."
---

## Setup before the app

An **init container** is a normal container with one difference: it must run to the end, successfully, before the app containers start. Init containers go in `spec.initContainers`, next to `spec.containers`. They run **one at a time, in the order written**. Only when the last one has exited with success does the kubelet start all the app containers (those start in parallel).

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="Startup order of a Pod. Init container wait-for-db runs and exits, then init container fetch-page runs and exits, then the app container nginx and any other app containers start together. The fetch-page init container writes into a shared volume that nginx later reads. If an init container fails it is retried and the app containers do not start.">
    <defs><marker id="init-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="30" width="170" height="44" rx="8" /><text x="95" y="52">wait-for-db</text></g>
    <g class="node node--call"><rect x="240" y="30" width="170" height="44" rx="8" /><text x="325" y="52">fetch-page</text></g>
    <g class="node node--proc"><rect x="500" y="10" width="190" height="40" rx="8" /><text x="595" y="30">nginx</text></g>
    <g class="node node--proc"><rect x="500" y="64" width="190" height="40" rx="8" /><text x="595" y="84">other app</text></g>
    <g class="node node--ok"><rect x="240" y="146" width="250" height="44" rx="8" /><text x="365" y="168">shared volume</text></g>
    <path class="edge" d="M180 52H240" marker-end="url(#init-head)" />
    <text class="edge-label" x="210" y="22">exit 0</text>
    <path class="edge" d="M410 52H455V30H500" marker-end="url(#init-head)" />
    <path class="edge" d="M455 52V84H500" marker-end="url(#init-head)" />
    <text class="edge-label" x="595" y="130">then both start</text>
    <path class="edge" d="M325 74V146" marker-end="url(#init-head)" />
    <text class="edge-label" x="285" y="116">writes</text>
  </svg>
  <figcaption>Each init container must exit 0 before the next one starts; the app containers wait for all of them</figcaption>
</figure>

## What they are good for

| Use | Example |
|---|---|
| Wait for a dependency | loop until a database Service answers |
| Prepare files | download, unpack or render a config file into a shared volume |
| One-off setup | register the Pod somewhere, run a schema check |
| Keep tools out of the app image | use `curl`, `dig` or `sed` in setup without adding them to the app image |
| Hold secrets only setup needs | init containers can mount a Secret that app containers do not |

Because an init container has its own image, setup tools and the app can be built and updated by different people, and the tools do not widen the attack surface of the app image.

## An example

This Pod waits until a Service called `db` accepts connections on port 5432, then writes a page into a volume that nginx serves:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-init
  labels:
    app: web
spec:
  volumes:
    - name: site
      emptyDir: {}
  initContainers:
    - name: wait-for-db
      image: busybox:1.37
      command:
        - sh
        - -c
        - 'until nc -z db 5432; do echo waiting for db; sleep 2; done'
    - name: fetch-page
      image: busybox:1.37
      command:
        - sh
        - -c
        - 'echo "<h1>ready</h1>" > /site/index.html'
      volumeMounts:
        - name: site
          mountPath: /site
  containers:
    - name: nginx
      image: nginx:1.29
      ports:
        - containerPort: 80
      volumeMounts:
        - name: site
          mountPath: /usr/share/nginx/html
```

While `wait-for-db` is looping, the Pod shows how far through initialisation it is in the `STATUS` column:

```
$ kubectl get pod web-init
NAME       READY     STATUS     RESTARTS   AGE
web-init   0/1       Init:0/2   0          6m
```

`Init:0/2` means 0 of 2 init containers have finished. Read an init container's logs with `-c`:

```
$ kubectl logs web-init -c wait-for-db
```

In `kubectl describe pod`, the init containers are listed before the app containers. The app container shows `Waiting` with reason `PodInitializing` until they are done. The API stores their status in `status.initContainerStatuses`.

## Rules to know

**Failure and retries.** If an init container fails, the kubelet restarts it until it succeeds. The exception is a Pod with `restartPolicy: Never`: there, a failed init container marks the whole Pod as failed. When the Pod's `restartPolicy` is `Always`, init containers retry as if it were `OnFailure`.

**Readiness.** A Pod cannot be Ready until every init container has succeeded. While it initialises it is `Pending` and its `Initialized` condition is false. Its ports are not part of any Service.

**Fields.** Init containers accept almost every container field (resources, volumes, security settings). A regular init container cannot have `lifecycle`, `livenessProbe`, `readinessProbe` or `startupProbe`: it has no running state to probe, since completion is its readiness. Names must be unique across init and app containers.

**Re-execution.** If the Pod's infrastructure container restarts, all init containers run again. That is uncommon, because it takes someone with root access to the node. An app container restarting does not rerun them.

**Idempotence.** Write init code so that running it twice is harmless. Code that writes into an `emptyDir` must expect the output file to exist already.

**Image changes.** You can change an init container's `image` in a live Pod. That does not restart the Pod or recreate it; it only matters if the Pod has not started yet. Other fields can be changed in a pod template, and the workload resource decides what happens next.

**Time limit.** An init container that waits for something that never comes blocks the Pod forever. `activeDeadlineSeconds` on the Pod caps the total time, but it also applies after initialisation, so it will kill a healthy running Pod too. Use it mostly for Jobs.

> **Note:** keep init containers short and few. A Pod that is `Init:0/2` for hours usually means a dependency is missing, so read the init container's log before anything else.

## How init containers count towards requests

The scheduler places a Pod using the Pod's total request. Init containers take turns and are all done before the app starts, so their requests are not added to the app's. The Pod needs the **larger** of two numbers: the biggest single init container request, and the sum of the app containers' requests.

| Container | CPU request |
|---|---|
| init `wait-for-db` | 50m |
| init `fetch-page` | 500m |
| app `nginx` | 100m |
| app `poller` | 100m |
| **Pod request** | **500m** (the biggest init container beats the 200m app sum) |

The node keeps that larger amount reserved for the Pod even after initialisation is over. Sidecars change this sum; the next module explains how. Requests themselves are in the Requests, limits & quotas section.

> **Key idea:** init containers are ordered, run-to-completion setup steps that gate the app: each must exit 0 before the next starts, they retry on failure, they should be idempotent, and the biggest of them can set the Pod's request.
