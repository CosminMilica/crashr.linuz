---
title: "Env or files"
order: 3
level: secrets
summary: "Passing a Secret to a container as environment variables or as mounted files, what each leaks, and what the kubelet can see."
topics: ["env vars", "tmpfs volume", "kubelet", "NodeRestriction"]
takeaways:
  - "Env vars leak through `/proc/PID/environ`, child processes, crash dumps and logs; files leak far less."
  - "Mount Secrets read-only with `defaultMode: 0400` and `items` for only the keys you need; they live on tmpfs."
  - "File updates arrive in about a minute and the app must reread them, but `subPath` mounts never update."
  - "If you must use env vars, use `secretKeyRef` for one key, not `envFrom` for the whole Secret."
  - "The Node authorizer limits a kubelet to Secrets of Pods on its node; NodeRestriction limits what it may write."
---

## Two ways in

A Pod can receive a Secret as **environment variables** or as **files** on a volume. (Baking it into the image is the third way and the wrong one; see Part I.) Environment variables are the habit from twelve-factor apps and are the easy choice. Files are the better one.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="Two paths from a Secret through the kubelet to the process. On the environment path the kubelet sets the variable once when the container starts, so a changed Secret needs a restart, and the value is exposed in the process environment. On the file path the kubelet writes a file into a memory-backed volume and replaces it when the Secret changes, so the app can reread it.">
    <defs><marker id="ef-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 40H191" marker-end="url(#ef-head)" />
    <path class="edge" d="M361 40H451" marker-end="url(#ef-head)" />
    <path class="edge" d="M611 40H651" marker-end="url(#ef-head)" />
    <path class="edge" d="M111 130H191" marker-end="url(#ef-head)" />
    <path class="edge" d="M361 130H451" marker-end="url(#ef-head)" />
    <path class="edge" d="M611 130H651" marker-end="url(#ef-head)" />
    <text class="edge-label" x="151" y="30">fetch</text>
    <text class="edge-label" x="406" y="30">once</text>
    <text class="edge-label" x="151" y="120">fetch</text>
    <text class="edge-label" x="406" y="120">refresh</text>
    <g class="node node--muted"><rect x="1" y="20" width="110" height="40" rx="8" /><text x="56" y="40">Secret</text></g>
    <g class="node node--proc"><rect x="191" y="20" width="170" height="40" rx="8" /><text x="276" y="40">kubelet</text></g>
    <g class="node node--call"><rect x="451" y="20" width="160" height="40" rx="8" /><text x="531" y="40">env variable</text></g>
    <g class="node node--proc"><rect x="651" y="20" width="108" height="40" rx="8" /><text x="705" y="40">process</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="110" height="40" rx="8" /><text x="56" y="130">Secret</text></g>
    <g class="node node--proc"><rect x="191" y="110" width="170" height="40" rx="8" /><text x="276" y="130">kubelet</text></g>
    <g class="node node--ok"><rect x="451" y="110" width="160" height="40" rx="8" /><text x="531" y="130">tmpfs file</text></g>
    <g class="node node--proc"><rect x="651" y="110" width="108" height="40" rx="8" /><text x="705" y="130">process</text></g>
  </svg>
  <figcaption>The environment is fixed at container start; a mounted file is refreshed in place</figcaption>
</figure>

## Why environment variables leak more

| Where the value shows up | Env var | File |
|---|---|---|
| `/proc/PID/environ` (readable by the same user and root) | yes | no |
| inherited by every child process, including shells and helpers the app spawns | yes | no, only if the child opens it |
| printed by crash handlers, debug pages and "dump the config" endpoints | often | rarely |
| copied into logs and error trackers with the environment | often | rarely |
| shown by the runtime for the container spec (`crictl inspect` on the node) | yes | no |
| shown by `kubectl describe pod` | only a literal `value:`; a `secretKeyRef` shows a reference | no |
| updated when the Secret changes | never, until restart | yes |
| lands on the node's disk | no (memory) | no, if tmpfs (below) |

The old advice to hide values from `docker inspect` is out of date, because nodes now run containerd or CRI-O, but the tool on the node is `crictl inspect`, with the same result: whoever has the node has the environment.

Files are not safe either: any code in the container that runs as the same user can read them, and an `exec` shell can `cat` them. The gain is a smaller set of accidents (logs, crash dumps, child processes), plus rotation without a restart. Limiting who can `exec` is an RBAC job; see the Authorization section.

## Mounting a Secret

```
apiVersion: v1
kind: Pod
metadata:
  name: shop
spec:
  automountServiceAccountToken: false
  containers:
    - name: app
      image: registry.example.com/shop:1.4.2
      volumeMounts:
        - name: db
          mountPath: /etc/db
          readOnly: true
  volumes:
    - name: db
      secret:
        secretName: db-creds
        defaultMode: 0400
        items:
          - key: password
            path: password
```

- **tmpfs.** The kubelet writes Secret volumes to a memory-backed filesystem on the node, so values are not written to the node's disk and vanish when the Pod does.
- **`items`** mounts only the keys you list, not the whole object.
- **`defaultMode: 0400`** plus `readOnly: true` limits who in the container can read and change it. The file owner follows `fsGroup` and the Pod's user: match your `runAsUser`.
- **Updates.** When the Secret changes, the kubelet swaps the file contents atomically (through a symlink under `..data`) after a short delay, typically about a minute. The app must reread the file: on a signal, on a timer, or on an authentication error.
- **`subPath` mounts never update.** A single file mounted with `subPath` is a copy made at start. Mount the directory to get updates.
- **Several sources in one place.** A `projected` volume can combine Secrets, ConfigMaps and the Pod's service-account token under one mount path.

If you must use an environment variable (a legacy app, a library that only reads env), use `secretKeyRef` for one key, not `envFrom` for the whole Secret, and make the app clear it from memory after reading if it can.

```
env:
  - name: DB_PASSWORD
    valueFrom:
      secretKeyRef:
        name: db-creds
        key: password
```

## What the kubelet sees

The kubelet on a node fetches the Secrets of the Pods scheduled **to that node**. Two controls keep a compromised node from becoming a compromised cluster:

| Control | Effect |
|---|---|
| **Node authorizer** (`--authorization-mode=Node,RBAC`) | a kubelet may read a Secret only if a Pod bound to its own node refers to it. Before this (Kubernetes 1.7) any kubelet could read any Secret. |
| **NodeRestriction** admission plugin | a kubelet may modify only its own Node object and the Pods on its node, and cannot create Pods that mount Secrets or service accounts |

Keep both on. The books tie the secret limit to NodeRestriction alone; in fact the *read* limit is the Node authorizer, and NodeRestriction restricts what a kubelet may *write*. Managed clusters enable both; for your own control plane check the flags, which the Securing the cluster section covers.

What is left: a node attacker still gets the Secrets of every Pod on **that node**, and there they are plain files under `/var/lib/kubelet/pods/`. So do not schedule your most sensitive Pods on the same nodes as internet-facing or less trusted ones. Node pools and taints for that are in the Network & multitenancy section.

> **Key idea:** mount Secrets as read-only tmpfs files, only the keys needed, and make the app reread them; keep Node authorization and NodeRestriction on so a node only sees the Secrets of its own Pods.
