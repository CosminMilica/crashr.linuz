---
title: "Userns & sandboxes"
order: 6
level: pod-security
summary: "Two layers that still help when a container is compromised: user namespaces in pods (hostUsers: false) and sandboxed RuntimeClasses, and how to require them with policy."
topics: ["hostUsers", "user namespace", "RuntimeClass", "gVisor"]
takeaways:
  - "With `hostUsers: false`, root in the pod is an unprivileged user on the node, so a breakout no longer lands as root."
  - "It needs a recent kernel and runtime, and does not combine with `hostNetwork`, `hostPID` or `hostIPC`."
  - "Keep `runAsNonRoot`; a user namespace adds to it, it does not replace it."
  - "`runtimeClassName: gvisor` or `kata` puts a second kernel between the pod and the host, for untrusted code."
  - "Neither layer enforces itself, so require them with admission policy and keep the securityContext under them."
---

## Why add more layers

A hardened `securityContext` and a Pod Security level make a container escape much harder. They do not make the kernel bug-free. Two more layers limit the damage when a bug is used anyway:

| Layer | What it changes | Cost |
|---|---|---|
| **User namespace** (`hostUsers: false`) | "root" in the pod is an unprivileged user on the node | a recent kernel and runtime; a few features unavailable |
| **Sandboxed runtime** (`runtimeClassName`) | the pod talks to a gVisor kernel or a lightweight VM, not the host kernel | CPU, memory, compatibility |

## User namespaces in a pod

Part I explains the mechanism in [User namespaces & rootless]({{ site.baseurl }}{% link _ctr/02-06-user-namespaces-and-rootless.md %}): the kernel maps UIDs inside a namespace to different UIDs outside. A container that runs as root, with capabilities, inside a user namespace has those powers **only over resources that namespace owns**. Against the host it is a nobody.

By default a pod uses the node's user namespace: UID 0 in the container is UID 0 on the node, held back only by capabilities, seccomp and the LSM. Kubernetes can give each pod its own user namespace with one field:

```
apiVersion: v1
kind: Pod
metadata:
  name: userns-demo
spec:
  hostUsers: false          # the pod gets its own user namespace
  containers:
  - name: app
    image: registry.example.com/shop/web:1.4.2
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
```

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 174" role="img" aria-label="With hostUsers false, UID 0 inside the pod passes through the pod's user-namespace map and becomes a high, unprivileged UID on the node. Capabilities held in the pod apply only to objects owned by that namespace, so a container escape lands as an unprivileged user.">
    <defs><marker id="un-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 32H221" marker-end="url(#un-head)" />
    <path class="edge" d="M461 32H531" marker-end="url(#un-head)" />
    <path class="edge" d="M341 54V104" marker-end="url(#un-head)" />
    <text class="edge-label" x="186" y="20">maps</text>
    <text class="edge-label" x="496" y="20">is</text>
    <g class="node node--proc"><rect x="1" y="10" width="150" height="44" rx="8" /><text x="76" y="32">UID 0 (root)</text></g>
    <g class="node node--call"><rect x="221" y="10" width="240" height="44" rx="8" /><text x="341" y="32">user namespace map</text></g>
    <g class="node node--ok"><rect x="531" y="10" width="168" height="44" rx="8" /><text x="615" y="32">unprivileged</text></g>
    <g class="node node--muted"><rect x="171" y="104" width="340" height="44" rx="8" /><text x="341" y="126">capabilities: pod's own objects</text></g>
  </svg>
  <figcaption>The pod keeps its root-like view; the node sees an ordinary user</figcaption>
</figure>

What you gain: a bug that lets a process break out of its mount or PID namespace no longer lands as root on the node. Several known runtime and kernel escapes become much harder to use. Each pod gets a separate range of UIDs, so one pod cannot touch another pod's files on a shared volume as the same UID.

What you need and should know (check against your version, since this feature has moved fast):

- It is **stable since Kubernetes 1.36** (beta from 1.30, on by default from 1.33), so you can use the field, but the node needs a recent Linux kernel (idmapped mounts on the filesystems your volumes use; a 6.3 or later kernel covers the volume types Kubernetes uses) and a runtime that supports it (containerd 2.x or CRI-O). Check your distribution and your runtime's documentation before relying on it.
- The pod must not share the host: `hostNetwork`, `hostPID` and `hostIPC` do not go with `hostUsers: false`, and `hostPath` volumes keep the file ownership of the node. Those pods are exactly what you were trying to avoid.
- It is **in addition to** non-root, not instead of it. With a user namespace you can allow an image that wants to start as root (a build tool, an old image) with much lower risk. For everything else keep `runAsNonRoot`.
- How the Pod Security Standards treat pods with `hostUsers: false` has changed between versions; read the standard for your version before relying on it.

## Sandboxed runtimes with RuntimeClass

For code you do not trust (customer-supplied code, build jobs, third-party plugins) run the pod in a sandbox. Part I explains the options in [Sandbox runtimes]({{ site.baseurl }}{% link _ctr/05-04-sandbox-runtimes.md %}) and how a `RuntimeClass` maps a name to a runtime handler in [Choosing isolation]({{ site.baseurl }}{% link _ctr/05-05-choosing-isolation.md %}). The pod only needs one field:

```
spec:
  runtimeClassName: gvisor     # or kata, kata-qemu, ...
```

The pod-security side is what the RuntimeClass **does not** do:

- It **does not enforce itself.** A pod that leaves the field out runs on the default runtime. Require it with admission policy: the ValidatingAdmissionPolicy in the previous module checks `runtimeClassName` for labelled namespaces, and Kyverno or Gatekeeper can do the same, or **mutate** the field in for a namespace so that users do not have to remember it.
- It is not for system pods: a CNI or CSI agent needs the host and cannot run in a sandbox. Keep them in their own namespaces with the `privileged` level.
- PSA can exempt a RuntimeClass by name (in its configuration). Do not exempt a sandbox class unless the sandbox is configured so that `privileged` pods in it stay confined.
- A sandbox does not replace `securityContext`. Keep non-root, no capabilities and seccomp: the layers add up, and a pod's service-account token, volumes and network are exactly as exposed as before.
- Pods on a sandboxed class may need `overhead` and a `nodeSelector` in the RuntimeClass, so the scheduler counts the extra memory and puts the pod on a node that has the runtime.

## Putting the layers together

| Tier | Typical workload | What to require |
|---|---|---|
| 1 | trusted internal services | PSA `restricted`, the hardened securityContext, bound tokens off unless needed |
| 2 | internet-facing apps, many third-party dependencies | tier 1, plus `hostUsers: false`, NetworkPolicy, signed images |
| 3 | untrusted or customer code | tier 2, plus a sandbox `runtimeClassName`, a dedicated node pool and namespace, no cloud credentials on the node |
| System | CNI, CSI, node agents | `privileged` namespace nobody else can create pods in, reviewed manifests, no user workloads |

Which layer matters depends on what an attacker would have to do to get past it: the securityContext stops the common case, the namespace map limits a kernel escape, and the sandbox moves the kernel boundary itself. None of them replaces RBAC, secrets handling and network policy, which later sections cover.

> **Key idea:** `hostUsers: false` makes root in a pod an unprivileged user on the node, and a sandboxed `runtimeClassName` puts a second kernel between the pod and the host. Neither is enforced by default: require them with admission policy for the namespaces that need them, and keep the securityContext hardening under them.
