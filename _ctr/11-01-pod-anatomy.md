---
title: "Pod anatomy"
order: 1
level: pod-security
summary: "What a pod really is on the node: the pause container, the namespaces its containers share, volumes, the service-account token, and the boundaries around it."
topics: ["pod", "pause container", "shared namespaces", "service account token"]
takeaways:
  - "Containers in a pod share network, IPC and UTS; PID is shared only with `shareProcessNamespace: true`."
  - "A pod is one trust domain, so split a container that holds a key from one that handles untrusted input."
  - "Every pod gets a bound service-account token by default; set `automountServiceAccountToken: false` if the app never calls the API."
  - "Need a token for another service? Project one with its own `audience` instead of reusing the API token."
  - "A namespace is a naming and policy scope, not a kernel or network boundary; only a cluster is a hard one."
---

## A pod is a shared sandbox

A **pod** is the smallest thing Kubernetes schedules. It is not a kernel object: it is a group of containers that the kubelet starts together, on one node, inside one shared environment. The [Linux namespaces]({{ site.baseurl }}{% link _ctr/02-01-namespaces.md %}) and cgroups are the ones from Part I; the pod only decides which of them the containers share.

The kubelet talks to the container runtime over the CRI (see [The runtime stack]({{ site.baseurl }}{% link _ctr/05-01-runtime-stack.md %})). For every pod it first asks for a **pod sandbox**. With containerd this is a tiny container, usually called the **pause** container, that does nothing except hold the pod's namespaces open. Your containers then join those namespaces. If an application container crashes and restarts, the network namespace (and so the pod IP) survives, because pause is still holding it. CRI-O can pin the namespaces itself and skip the pause process, but the idea is the same. The pause container is not shown by the Kubernetes API; you only see it with a runtime tool on the node.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 294" role="img" aria-label="A pod drawn as one box. Inside are three containers: the pause container, an application container and a sidecar. Arrows from all three point to a band that says the pod shares the network, IPC and UTS namespaces, and optionally the PID namespace. Below it a second band lists the volumes that containers can mount: emptyDir, configMap, secret and the projected service-account token.">
    <defs><marker id="pa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="698" height="288" rx="12" /><text x="350" y="24">Pod: one scheduling unit, one node</text></g>
    <path class="edge" d="M130 100V140" marker-end="url(#pa-head)" />
    <path class="edge" d="M350 100V140" marker-end="url(#pa-head)" />
    <path class="edge" d="M570 100V140" marker-end="url(#pa-head)" />
    <g class="node node--call"><rect x="40" y="50" width="180" height="50" rx="8" /><text x="130" y="75">pause</text></g>
    <g class="node node--proc"><rect x="260" y="50" width="180" height="50" rx="8" /><text x="350" y="75">app container</text></g>
    <g class="node node--proc"><rect x="480" y="50" width="180" height="50" rx="8" /><text x="570" y="75">sidecar</text></g>
    <g class="node node--ok"><rect x="40" y="140" width="620" height="44" rx="8" /><text x="350" y="162">shared: network, IPC, UTS (PID if you ask)</text></g>
    <g class="node node--muted"><rect x="40" y="215" width="620" height="44" rx="8" /><text x="350" y="237">volumes, mounted per container as declared</text></g>
  </svg>
  <figcaption>Containers keep their own filesystem but share the pod's network identity</figcaption>
</figure>

| Resource | Shared inside a pod? | Consequence for security |
|---|---|---|
| Network namespace | yes | every container sees the same interfaces and `127.0.0.1`. A sidecar's admin port, or an app that trusts "localhost only", is open to every other container in the pod |
| IPC namespace | yes | System V and POSIX shared memory is common to all of them |
| UTS namespace | yes | one hostname |
| PID namespace | no, unless `shareProcessNamespace: true` | when shared, containers see each other's processes, `/proc/PID/environ` and (as the same UID, or root) memory and `/proc/PID/root` |
| Mount namespace | no | each container has its own image filesystem; only declared volumes are shared |
| cgroups | each container has limits inside the pod's cgroup | resource limits are per container; see Resource limits in Part I |
| User namespace | no: the host's, by default | root in the pod is root on the node unless you set `hostUsers: false` (see Userns & sandboxes) |

> **Note:** All containers in a pod are one trust domain. Do not put a container that handles untrusted input and a container that holds a key in the same pod if the key must survive a compromise of the first. Split them into two pods and put a network policy and an authenticated API between them.

Debug tools also use this sharing. An **ephemeral container** (`kubectl debug`) joins a running pod's namespaces, and with `--target` its process namespace too. Anyone who may create `pods/ephemeralcontainers` can therefore run code next to your app with the pod's service account: treat that RBAC verb like `exec`.

## Volumes

Containers only share what a volume exposes. The types that matter for security:

| Volume | What it is | Risk |
|---|---|---|
| `emptyDir` | scratch space on the node, deleted with the pod (`medium: Memory` for tmpfs) | fills the node disk unless `sizeLimit` is set; the place to put `/tmp` when the root filesystem is read-only |
| `configMap`, `secret` | files built from API objects; secrets are tmpfs | every container that mounts one can read it; mount only into the container that needs it, and prefer files to environment variables |
| `projected` | merges `secret`, `configMap`, `downwardAPI` and a service-account token | how the token below is delivered |
| `persistentVolumeClaim` | storage from a CSI driver | a volume in the wrong namespace or with a wide access mode leaks data across tenants |
| `hostPath` | a path on the node | the big one: see the Pod threats module |

`fsGroup` in the security context makes the kubelet set group ownership on supported volumes so a non-root user can write to them.

## The service-account token

Unless you say otherwise, every pod runs as the service account `default` of its namespace and gets a token in a projected volume:

```
/var/run/secrets/kubernetes.io/serviceaccount/
├── token       # a signed JWT for the API server
├── ca.crt
└── namespace
```

Since Kubernetes 1.22 this is a **bound** token: it has an audience, expires (the kubelet refreshes it before that, one hour by default), and is tied to the pod, so it stops working when the pod is deleted. Since 1.24 the API server no longer creates a long-lived token Secret for each service account: if someone creates such a Secret by hand it still works for ever, which is why you should not. How tokens are issued and checked is in the Authentication section.

For security the point is simple: **code running in the container can use the token.** An attacker with remote code execution in your app gets whatever RBAC grants that service account. Most web apps never call the Kubernetes API, so do not give them a token:

```
apiVersion: v1
kind: ServiceAccount
metadata:
  name: web
  namespace: shop
automountServiceAccountToken: false
---
apiVersion: v1
kind: Pod
metadata:
  name: web
  namespace: shop
spec:
  serviceAccountName: web              # not "default"
  automountServiceAccountToken: false  # also settable per pod
  containers:
  - name: app
    image: registry.example.com/shop/web:1.4.2
```

If a pod does need to call the API, bind a dedicated service account to the minimum role. If it needs a token for **another** service (Vault, a cloud IAM role), project one with that audience instead of reusing the API token:

```
  volumes:
  - name: vault-token
    projected:
      sources:
      - serviceAccountToken:
          audience: vault
          expirationSeconds: 600
          path: token
```

## The boundaries around a pod

| Boundary | What it separates | Strength |
|---|---|---|
| Container | processes in one pod | namespaces, cgroups, capabilities, seccomp, LSM: shared kernel, so only as strong as the kernel and your settings |
| Pod | workloads on one node | the same kernel again; a container escape lands on the node |
| Node | workloads on different machines | a strong boundary, but the kubelet and any node credentials are in it |
| Namespace | API objects, RBAC, quotas, policies | a **naming and policy** scope, not an isolation boundary for the kernel or the network (the Network and multitenancy section) |
| Cluster | everything | the only real hard boundary for hostile tenants |

The next module looks at what attackers do with the weak spots; the rest of this section is how to close them.

> **Key idea:** a pod is a group of containers that share one network identity, IPC and (optionally) PID view on one node, and by default share the node's kernel and user IDs. Treat the pod as one trust domain, and do not hand it a service-account token it will not use.
