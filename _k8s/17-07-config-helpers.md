---
title: "Config helpers"
order: 7
level: configuration
summary: "When settings live outside Kubernetes: an init container or a sidecar fetches them into a shared volume, and the EnvFiles feature turns a file written by an init container into environment variables."
topics: ["init container", "sidecar", "emptyDir", "EnvFiles", "fileKeyRef"]
takeaways:
  - "When settings live outside the cluster, a helper container fetches them and shares files through a volume."
  - "An init container runs once before the app; a sidecar (an init container with `restartPolicy: Always`) keeps the file fresh."
  - "Write to a temporary name and rename, so the app never reads a half-written file."
  - "With `EnvFiles`, `fileKeyRef` turns lines of an init-written file into env vars without the app mounting the volume."
---

## When ConfigMaps are not the source

ConfigMaps and Secrets assume the settings are stored in the cluster. Sometimes they are not. A company may keep them in a central configuration service, a parameter store or a vault, and the application image should not know how to talk to it.

For those cases the Pod carries a small **helper container**. It fetches the data over the Pod network, writes it to a volume that both it and the application share, and the application reads plain files. Two helper shapes exist, and the difference is when they run.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 240" role="img" aria-label="Two helper patterns. Top row, init container: it runs first, fetches settings from an outside source, writes them to a shared emptyDir volume and exits, then the application container starts and reads the files once. Bottom row, sidecar: the helper keeps running next to the application, refetches from the outside source every minute and rewrites the files in the shared volume, and the application can reload them.">
    <defs><marker id="cfg7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="350" y="16">init container: runs once, then exits</text>
    <g class="node node--muted"><rect x="10" y="26" width="140" height="44" rx="6" /><text x="80" y="48">outside source</text></g>
    <g class="node node--call"><rect x="200" y="26" width="140" height="44" rx="6" /><text x="270" y="48">init: fetch</text></g>
    <g class="node node--ok"><rect x="390" y="26" width="130" height="44" rx="6" /><text x="455" y="48">emptyDir</text></g>
    <g class="node node--proc"><rect x="570" y="26" width="120" height="44" rx="6" /><text x="630" y="48">app: read</text></g>
    <path class="edge" d="M150 48H198" marker-end="url(#cfg7-head)" />
    <path class="edge" d="M340 48H388" marker-end="url(#cfg7-head)" />
    <path class="edge" d="M520 48H568" marker-end="url(#cfg7-head)" />
    <text class="edge-label" x="350" y="136">sidecar: keeps running</text>
    <g class="node node--muted"><rect x="10" y="146" width="140" height="44" rx="6" /><text x="80" y="168">outside source</text></g>
    <g class="node node--call"><rect x="200" y="146" width="140" height="44" rx="6" /><text x="270" y="168">sidecar: loop</text></g>
    <g class="node node--ok"><rect x="390" y="146" width="130" height="44" rx="6" /><text x="455" y="168">emptyDir</text></g>
    <g class="node node--proc"><rect x="570" y="146" width="120" height="44" rx="6" /><text x="630" y="168">app: reload</text></g>
    <path class="edge" d="M150 168H198" marker-end="url(#cfg7-head)" />
    <path class="edge" d="M340 168H388" marker-end="url(#cfg7-head)" />
    <path class="edge" d="M520 168H568" marker-end="url(#cfg7-head)" />
    <text class="edge-label" x="270" y="226">runs for the life of the Pod</text>
  </svg>
  <figcaption>An init container finishes before the app starts, so the settings are read once; a sidecar keeps them fresh</figcaption>
</figure>

| | Init container | Sidecar |
|---|---|---|
| runs | to completion, before the app | alongside the app |
| config changes while running | never seen | picked up on the next fetch |
| failure | Pod does not start (and is retried) | the app keeps running with the last files |
| good for | settings fixed per start | rotating tokens, flags that change |

How init containers and sidecars work in general is in the Pods section; here we only use them as config helpers.

## A sidecar that refreshes a file

A sidecar is an init container with `restartPolicy: Always`. It starts before the app, stays running, and Kubernetes stops it after the app.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-synced
spec:
  initContainers:
    - name: config-sync
      image: busybox:1.37
      restartPolicy: Always
      command:
        - sh
        - -c
        - |
          while true; do
            wget -q -O /cfg/app.conf.tmp http://config.example.com/shop/app.conf \
              && mv /cfg/app.conf.tmp /cfg/app.conf
            sleep 60
          done
      volumeMounts:
        - name: cfg
          mountPath: /cfg
  containers:
    - name: web
      image: nginx:1.29
      volumeMounts:
        - name: cfg
          mountPath: /etc/shop
          readOnly: true
  volumes:
    - name: cfg
      emptyDir: {}
```

Details that matter:

- The helper writes to a temporary name and renames it, so the app never reads a half-written file. A rename on one filesystem is atomic.
- `emptyDir` lives as long as the Pod, so the files vanish with it. That is fine: the helper fetches them again.
- The helper needs whatever credentials the outside source requires. Give them to the helper container only, not to the application.
- Nothing here tells the application to reload. It must watch the file or poll it.

## Environment variables from a file

Many programs only read environment variables. An init container can write a file of `NAME=value` lines, and the kubelet then turns lines of that file into variables of the app container. The app container does not mount the volume, so the file itself stays out of its reach.

This feature, `EnvFiles`, was alpha in v1.34 and is beta and on by default since v1.35.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-envfile
spec:
  initContainers:
    - name: write-env
      image: busybox:1.37
      command:
        - sh
        - -c
        - printf 'DB_HOST=db.shop.svc\nDB_PORT=5432\n' > /env/shop.env
      volumeMounts:
        - name: envdata
          mountPath: /env
  containers:
    - name: web
      image: busybox:1.37
      command: ["sh", "-c", "echo $DB_HOST:$DB_PORT; sleep 3600"]
      env:
        - name: DB_HOST
          valueFrom:
            fileKeyRef:
              volumeName: envdata
              path: shop.env
              key: DB_HOST
        - name: DB_PORT
          valueFrom:
            fileKeyRef:
              volumeName: envdata
              path: shop.env
              key: DB_PORT
              optional: true
  volumes:
    - name: envdata
      emptyDir: {}
```

| Field | Meaning |
|---|---|
| `volumeName` | the volume, mounted by an init container, that holds the file |
| `path` | the file inside that volume; relative, with no `..` |
| `key` | the variable name inside the file |
| `optional` | if true, a missing file or key just leaves the variable unset; if false, the Pod fails to start |

The values are fixed at start, like all environment variables.

## Choosing

| Source of the settings | Use |
|---|---|
| a file in Git, reviewed with the app | ConfigMap |
| a credential | Secret, or an external store that creates one |
| a system outside Kubernetes, read once | init container |
| a system outside Kubernetes, changes while running | sidecar |
| the app only understands environment variables | init container with `fileKeyRef` |

> **Key idea:** A helper container in the Pod can bring configuration from outside Kubernetes: an init container fetches it once, a sidecar keeps it fresh, and both pass it on through a shared volume. With `EnvFiles`, an init container's file can even become environment variables.
