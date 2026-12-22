---
title: "Three levels"
order: 1
level: pod-security
summary: "The Pod Security Standards: privileged, baseline and restricted, what each one forbids, and a pod that passes restricted."
topics: ["Pod Security Standards", "baseline", "restricted", "securityContext"]
takeaways:
  - "RBAC cannot say \"create pods, but not privileged ones\"; the Pod Security Standards describe what a spec may contain."
  - "The three cumulative levels: `privileged` (no limits), `baseline` (blocks known ways to reach the node), `restricted` (hardened)."
  - "Baseline refuses `hostNetwork`, `privileged: true`, `hostPath` and extra capabilities such as `SYS_ADMIN`."
  - "Restricted adds `runAsNonRoot`, `allowPrivilegeEscalation: false`, `drop: [\"ALL\"]` and a seccomp profile."
  - "One failing container, init or ephemeral, fails the whole pod, and PodSecurityPolicy is gone since v1.25."
---

## Why pods need a rulebook

A pod spec can ask for a lot: the node's network, the node's process list, a directory of the node's disk, or every Linux capability. Anyone who may create a pod in a namespace may ask for those things, and RBAC cannot say "create pods, but not privileged ones": it only knows the verb `create` on the resource `pods`. Something has to look inside the spec.

Kubernetes ships a fixed rulebook for that, the **Pod Security Standards**. They are three named levels, so every cluster means the same thing by "restricted". The levels only describe what a spec may contain. Enforcing them is a separate job, done by an admission controller (the next module).

The hardening fields themselves (`securityContext`, capabilities, seccomp) are explained in depth in the Container & Kubernetes Security course: [securityContext]({{ site.baseurl }}{% link _ctr/11-03-security-context.md %}). This section stays with what Kubernetes offers and how to choose.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="Three boxes in a row, each stricter than the one before. Privileged allows everything. Baseline adds a ban on known escalations such as host namespaces, privileged containers and hostPath. Restricted adds a ban on root, extra capabilities and missing seccomp.">
    <defs><marker id="lvl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 60H250" marker-end="url(#lvl-head)" />
    <path class="edge" d="M450 60H510" marker-end="url(#lvl-head)" />
    <text class="edge-label" x="220" y="44">adds</text>
    <text class="edge-label" x="480" y="44">adds</text>
    <g class="node node--call"><rect x="10" y="30" width="180" height="60" rx="8" /><text x="100" y="52">privileged</text><text x="100" y="74">no limits</text></g>
    <g class="node node--proc"><rect x="250" y="30" width="200" height="60" rx="8" /><text x="350" y="52">baseline</text><text x="350" y="74">no known escapes</text></g>
    <g class="node node--ok"><rect x="510" y="30" width="180" height="60" rx="8" /><text x="600" y="52">restricted</text><text x="600" y="74">hardened pod</text></g>
    <text class="edge-label" x="350" y="124">each level contains every rule of the level to its left</text>
  </svg>
  <figcaption>The levels are cumulative: baseline is privileged minus the dangerous settings, restricted is baseline plus hardening</figcaption>
</figure>

## What each level forbids

| Level | Meant for | Rule of thumb |
|---|---|---|
| `privileged` | CNI plugins, storage drivers, node agents: trusted infrastructure | no restrictions at all |
| `baseline` | ordinary applications you cannot rewrite today | an unmodified, minimal pod spec passes; known ways to reach the node do not |
| `restricted` | new applications and anything security-critical | follows current hardening practice, at some cost in compatibility |

Baseline blocks these:

| Control | What is refused |
|---|---|
| Host namespaces | `hostNetwork`, `hostPID`, `hostIPC` set to true (and a host cgroup namespace) |
| Privileged containers | `privileged: true` in any container, init container or ephemeral container |
| Capabilities | adding any capability outside a short default list (`CHOWN`, `KILL`, `SETUID`, `NET_BIND_SERVICE` and a few more); `SYS_ADMIN` is out |
| Host paths and ports | any `hostPath` volume; any non-zero `hostPort` |
| Host in probes and hooks | a `host` field in an HTTP or TCP probe or lifecycle hook (since v1.34) |
| AppArmor, SELinux | overriding them with anything but the defaults or a `Localhost` profile; custom SELinux user, role or unusual type |
| `/proc` | an unmasked `procMount` |
| Seccomp | a profile explicitly set to `Unconfined` |
| Sysctls | anything outside a short list of "safe" namespaced sysctls |
| Windows | `hostProcess` containers |

Restricted adds these on top:

| Control | What is required |
|---|---|
| Volume types | only `configMap`, `csi`, `downwardAPI`, `emptyDir`, `ephemeral`, `persistentVolumeClaim`, `projected`, `secret` |
| Privilege escalation | `allowPrivilegeEscalation: false` on every container |
| Non-root | `runAsNonRoot: true` (pod or container level) and no `runAsUser: 0` |
| Seccomp | a profile set to `RuntimeDefault` or `Localhost`: leaving it out is no longer enough |
| Capabilities | `drop` must include `ALL`; only `NET_BIND_SERVICE` may be added back |
| Cgroup options | `cgroupOptions.mountMode` must stay unset or `ReadOnly` (alpha in v1.38, behind the `CgroupOptions` feature gate, off by default) |

Containers means all three lists: `containers`, `initContainers` and `ephemeralContainers`. One failing container fails the whole pod.

> **Note:** There is no level between baseline and privileged. What an application needs beyond baseline is too specific to standardise. Such a workload gets a namespace of its own and a custom policy (see the Pod Security admission module), not a blanket `privileged` label.

## A pod that passes restricted

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  securityContext:
    runAsNonRoot: true
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: web
      image: nginxinc/nginx-unprivileged:1.29
      ports:
        - containerPort: 8080
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      volumeMounts:
        - name: tmp
          mountPath: /tmp
  volumes:
    - name: tmp
      emptyDir: {}
```

Fields on `spec.securityContext` apply to every container; the same field on a container wins for that container. Restricted accepts the seccomp profile and `runAsNonRoot` at either level. `readOnlyRootFilesystem` is good practice but no standard checks it, so a pod can pass restricted without it.

The image decides whether `runAsNonRoot` can work. The kubelet checks the user when it starts the container and refuses if it is UID 0 or cannot be shown to be non-zero (an image with no user, or with a user given by name). An image that declares a numeric non-zero user, as this one does, starts fine; otherwise set `runAsUser` to a number yourself.

## Linux and Windows pods

Many `securityContext` fields mean nothing on Windows. Since v1.25, restricted therefore skips three controls (privilege escalation, seccomp, capabilities) when the pod sets `spec.os.name: windows`. Set the field on every pod you run, so the checks match the OS the pod really uses. The Windows section of this course has more.

## What the levels do not say

- They do not cover sandboxed runtimes. There is no API that marks a pod as sandboxed, so no profile is "the sandbox profile". A pod in a gVisor or Kata runtime needs fewer privilege checks, but you decide that yourself, for example by exempting a RuntimeClass.
- They are a spec checklist, not a security boundary. Images, RBAC, network rules and kernel bugs are outside them.
- The old PodSecurityPolicy API, a cluster-wide object that did similar work, was deprecated in v1.21 and removed in v1.25. Guides that tell you to create one are out of date.

> **Key idea:** The Pod Security Standards are three cumulative levels. Baseline blocks the known ways a pod reaches the node, restricted adds non-root, no escalation, dropped capabilities and a seccomp profile. Aim new workloads at restricted; use privileged only for trusted infrastructure.
