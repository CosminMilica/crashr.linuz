---
title: "securityContext"
order: 3
level: pod-security
summary: "A hardened pod spec field by field: non-root, no privilege escalation, dropped capabilities, seccomp, AppArmor, read-only root, and which fields go at pod level or container level."
topics: ["securityContext", "runAsNonRoot", "seccomp", "readOnlyRootFilesystem"]
takeaways:
  - "Start from the hardened baseline and loosen one field at a time only when something breaks."
  - "Run as a numeric non-root user with `runAsNonRoot: true`, and set `allowPrivilegeEscalation: false` to block setuid tricks."
  - "Use `capabilities.drop: [\"ALL\"]` and a read-only root with an `emptyDir` at the path the app writes to."
  - "Set `seccompProfile` and `appArmorProfile` to `RuntimeDefault`; without the field, seccomp is Unconfined."
  - "Capabilities, privilege escalation and read-only root exist only per container, so check every container."
---

## From field to kernel feature

`securityContext` is where a pod spec asks the runtime to use the Linux mechanisms of Part I. Each field is one switch. The kubelet passes it over the CRI, and the runtime applies it when it starts the container.

<figure class="flow" style="--w: 644px">
  <svg viewBox="-2 -2 644 364" role="img" aria-label="Six securityContext fields on the left, each with an arrow to the Linux mechanism on the right. runAsNonRoot and runAsUser set the process UID. capabilities drop ALL trims the capability sets. allowPrivilegeEscalation false sets the no_new_privs flag. seccompProfile installs a seccomp filter. appArmorProfile selects an AppArmor profile. readOnlyRootFilesystem mounts the root filesystem read-only.">
    <defs><marker id="sc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M271 31H371" marker-end="url(#sc-head)" />
    <path class="edge" d="M271 89H371" marker-end="url(#sc-head)" />
    <path class="edge" d="M271 147H371" marker-end="url(#sc-head)" />
    <path class="edge" d="M271 205H371" marker-end="url(#sc-head)" />
    <path class="edge" d="M271 263H371" marker-end="url(#sc-head)" />
    <path class="edge" d="M271 321H371" marker-end="url(#sc-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="270" height="42" rx="8" /><text x="136" y="31">runAsNonRoot, runAsUser</text></g>
    <g class="node node--proc"><rect x="1" y="68" width="270" height="42" rx="8" /><text x="136" y="89">capabilities.drop: ALL</text></g>
    <g class="node node--proc"><rect x="1" y="126" width="270" height="42" rx="8" /><text x="136" y="147">allowPrivilegeEscalation</text></g>
    <g class="node node--proc"><rect x="1" y="184" width="270" height="42" rx="8" /><text x="136" y="205">seccompProfile</text></g>
    <g class="node node--proc"><rect x="1" y="242" width="270" height="42" rx="8" /><text x="136" y="263">appArmorProfile</text></g>
    <g class="node node--proc"><rect x="1" y="300" width="270" height="42" rx="8" /><text x="136" y="321">readOnlyRootFilesystem</text></g>
    <g class="node node--call"><rect x="371" y="10" width="268" height="42" rx="8" /><text x="505" y="31">UID and GID of process</text></g>
    <g class="node node--call"><rect x="371" y="68" width="268" height="42" rx="8" /><text x="505" y="89">capability sets</text></g>
    <g class="node node--call"><rect x="371" y="126" width="268" height="42" rx="8" /><text x="505" y="147">no_new_privs flag</text></g>
    <g class="node node--call"><rect x="371" y="184" width="268" height="42" rx="8" /><text x="505" y="205">seccomp-bpf filter</text></g>
    <g class="node node--call"><rect x="371" y="242" width="268" height="42" rx="8" /><text x="505" y="263">AppArmor profile</text></g>
    <g class="node node--call"><rect x="371" y="300" width="268" height="42" rx="8" /><text x="505" y="321">read-only mount</text></g>
  </svg>
  <figcaption>The pod spec only names the feature; the kernel does the enforcing</figcaption>
</figure>

The mechanisms are explained in Part I: [capabilities and root]({{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}), [seccomp]({{ site.baseurl }}{% link _ctr/02-04-seccomp.md %}), [AppArmor and SELinux]({{ site.baseurl }}{% link _ctr/02-05-apparmor-and-selinux.md %}), [running as non-root]({{ site.baseurl }}{% link _ctr/04-01-not-as-root.md %}). Here we only use them.

## A hardened pod

This is the baseline to copy, then loosen one field at a time only when something breaks:

```
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: shop
spec:
  replicas: 2
  selector:
    matchLabels: {app: web}
  template:
    metadata:
      labels: {app: web}
    spec:
      serviceAccountName: web
      automountServiceAccountToken: false
      securityContext:                       # pod level
        runAsNonRoot: true
        runAsUser: 10001
        runAsGroup: 10001
        fsGroup: 10001
        seccompProfile:
          type: RuntimeDefault
        appArmorProfile:
          type: RuntimeDefault
      containers:
      - name: app
        image: registry.example.com/shop/web@sha256:0123...abcd
        securityContext:                     # container level
          allowPrivilegeEscalation: false
          readOnlyRootFilesystem: true
          capabilities:
            drop: ["ALL"]
        resources:
          requests: {cpu: 100m, memory: 128Mi}
          limits: {memory: 256Mi}
        volumeMounts:
        - {name: tmp, mountPath: /tmp}
      volumes:
      - name: tmp
        emptyDir: {sizeLimit: 64Mi}
```

| Field | Effect | If it breaks |
|---|---|---|
| `runAsNonRoot: true` | the kubelet refuses to start a container whose UID would be 0 | the image has no numeric `USER`: set `runAsUser`, or fix the Dockerfile. A name like `USER app` cannot be verified, so use a number |
| `runAsUser` / `runAsGroup` | explicit UID and GID, whatever the image says | files in the image owned by another UID: `chown` at build time, or `fsGroup` for volumes |
| `allowPrivilegeEscalation: false` | sets `no_new_privs`: setuid bits and file capabilities no longer add privileges | rarely breaks anything; `sudo` inside the container stops working, which is the point |
| `capabilities.drop: ["ALL"]` | empty capability sets | a service that binds a port below 1024 needs `add: ["NET_BIND_SERVICE"]`, or listen on a high port |
| `readOnlyRootFilesystem: true` | the image layer cannot be changed at run time: no dropped tools or persistent implants | the app writes to `/tmp`, a cache or a PID file: give it an `emptyDir` at exactly that path |
| `seccompProfile: RuntimeDefault` | the runtime's default syscall filter | very rare; find the blocked call in the audit log and use a `Localhost` profile |
| `appArmorProfile: RuntimeDefault` | the runtime's default AppArmor profile, on nodes that run AppArmor | on nodes without AppArmor (for example, those using SELinux) the pod will not start if you require it: use `seLinuxOptions` there |
| `fsGroup` | group ownership of mounted volumes | not applied to `hostPath` and some CSI drivers |
| `resources` | requests and limits | not a `securityContext` field, but a pod without limits can starve the node; see the Detection and operations section |

Details worth knowing:

- **Pod level or container level.** Both `securityContext` blocks exist. The pod level sets defaults for all containers (including init containers): `runAsUser`, `runAsGroup`, `runAsNonRoot`, `fsGroup`, `seccompProfile`, `appArmorProfile`, `seLinuxOptions`, `sysctls`, `supplementalGroups`. A container's own block wins over the pod's. Some fields exist **only** per container: `privileged`, `capabilities`, `allowPrivilegeEscalation`, `readOnlyRootFilesystem`, `procMount`. Policies must therefore check every container, init container and ephemeral container.
- **`allowPrivilegeEscalation` is forced to true** when a container is `privileged` or holds `CAP_SYS_ADMIN`.
- **`seccompProfile` is not on by default.** A container without the field runs Unconfined. The kubelet can switch the default to `RuntimeDefault` for all workloads (the `seccompDefault` option in the kubelet configuration, general availability since Kubernetes 1.27): a good node-level safety net, but still set the field in your manifests so that the intent travels with them.
- **AppArmor** used to be set with an annotation (`container.apparmor.security.beta.kubernetes.io/NAME`). The `appArmorProfile` field replaces it (added in Kubernetes 1.30, with the feature generally available in 1.31); the annotation is deprecated.
- **A read-only root is not in the "restricted" standard** (next module), but it is cheap and breaks the most common post-exploit step, which is writing a tool or a web shell and running it.
- **Image by digest** (`@sha256:`) means the bytes you scanned are the bytes you run. Tags move. The Supply chain section covers signing and verification.

> **Note:** `runAsNonRoot` checks the UID at start; it does not make the image safe. A process that starts as UID 10001 but runs a setuid-root binary is stopped only by `allowPrivilegeEscalation: false`. Use both.

## Testing a hardening change

1. Roll out in a test namespace with the new `securityContext`, and run the real test suite and a load test.
2. Look for `CrashLoopBackOff`, `permission denied` and `Operation not permitted` in the container logs. Each one names a field to relax, or a path that needs an `emptyDir`.
3. If seccomp blocks something, find the syscall in the node's audit log or with the Security Profiles Operator, and prefer a custom `Localhost` profile over `Unconfined`.
4. Add the working spec to a shared template (a Helm chart base, a Kustomize component) so teams start hardened and the exceptions are visible in review.

> **Key idea:** a safe pod runs as a numeric non-root user, forbids privilege escalation, drops all capabilities, uses the runtime-default seccomp and AppArmor profiles and a read-only root with `emptyDir` for scratch. Capabilities, `allowPrivilegeEscalation` and the read-only root are container-level fields: check them for every container.
