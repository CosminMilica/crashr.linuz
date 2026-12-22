---
title: "User namespaces"
order: 5
level: pod-security
summary: "Running a pod's root as an unprivileged user on the node with hostUsers: false: what you gain, what the node needs, how the kubelet hands out ID ranges, and how Pod Security treats these pods."
topics: ["hostUsers", "user namespace", "idsPerPod", "idmap mounts"]
takeaways:
  - "`hostUsers: false` maps root in the pod to an unprivileged high UID on the node, and capabilities stop at the namespace edge."
  - "It needs kernel 6.3 or newer, ID-mapped mounts on every volume (NFS cannot), and a current OCI and CRI runtime."
  - "A stuck pod with a `MOUNT_ATTR_IDMAP` event means a filesystem cannot do ID-mapped mounts."
  - "Pod Security stops checking `runAsNonRoot` and `runAsUser` for such pods, so root-only images can enter restricted namespaces."
  - "It cannot combine with `hostPID` or `hostIPC`, and `hostNetwork` only has an alpha exception."
---

## Root inside, nobody outside

By default a container's UID 0 is UID 0 on the node. Only capabilities, seccomp and the other layers hold it back. A **user namespace** adds a translation table: UID 0 in the pod is mapped to some high, unprivileged UID on the node. The process believes it is root, so tools such as `apt` work, but for anything outside the pod's own namespaces it is an ordinary user. Capabilities it holds are valid only inside the pod: `CAP_SYS_ADMIN` stops at the namespace boundary, and `CAP_SYS_MODULE` has no effect, so the pod cannot load kernel modules.

This limits the damage after a container escape. Several high and critical severity vulnerabilities in runtimes and the kernel could not be exploited from a pod with a user namespace. The mechanism is explained in [User namespaces & rootless]({{ site.baseurl }}{% link _ctr/02-06-user-namespaces-and-rootless.md %}) in the Container & Kubernetes Security course.

User namespace support for pods is stable. Its feature gate, `UserNamespacesSupport`, was beta from v1.30 (on by default from v1.33) and is stable and locked on since v1.36.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="Two pods on one node. In both, the container sees user IDs 0 to 65535. The kubelet maps pod A to host IDs 65536 to 131071 and pod B to host IDs 131072 to 196607. The two ranges never overlap, so the pods cannot act as each other's users, and neither maps to the node's root.">
    <defs><marker id="uns-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 50H400" marker-end="url(#uns-head)" />
    <path class="edge" d="M220 130H400" marker-end="url(#uns-head)" />
    <text class="edge-label" x="310" y="38">maps to</text>
    <text class="edge-label" x="310" y="118">maps to</text>
    <g class="node node--proc"><rect x="10" y="25" width="210" height="50" rx="8" /><text x="115" y="50">pod A: IDs 0-65535</text></g>
    <g class="node node--proc"><rect x="10" y="105" width="210" height="50" rx="8" /><text x="115" y="130">pod B: IDs 0-65535</text></g>
    <g class="node node--ok"><rect x="400" y="25" width="290" height="50" rx="8" /><text x="545" y="50">node: 65536-131071</text></g>
    <g class="node node--ok"><rect x="400" y="105" width="290" height="50" rx="8" /><text x="545" y="130">node: 131072-196607</text></g>
    <text class="edge-label" x="350" y="184">by default the node's own low IDs (root is 0) are never handed out</text>
  </svg>
  <figcaption>Inside, every pod sees the same IDs; on the node each pod gets a private, non-overlapping range</figcaption>
</figure>

## Turning it on

One field on the pod:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: builder
spec:
  hostUsers: false
  containers:
    - name: builder
      image: busybox:1.37
      command: ["sleep", "3600"]
```

The kubelet picks the host range and guarantees that no two pods on the node get the same one. `runAsUser`, `runAsGroup` and `fsGroup` always mean the user inside the container, and volume files keep the ownership those IDs give them, so you can switch the field on and off without changing file ownership, and share volumes with pods that do not use it. IDs inside the pod run from 0 to 65535; a file owned by an ID outside that range shows up as the overflow ID (usually 65534) and cannot be modified.

Most applications that need root, but not host resources, keep working unchanged.

## What the node needs

| Requirement | Detail |
|---|---|
| Linux kernel | at least 6.3, because tmpfs (used by Secrets and service account tokens) supports ID-mapped mounts from that version |
| Filesystems | the one under `/var/lib/kubelet/pods/` and every pod volume must support ID-mapped mounts: ext4, xfs, btrfs, tmpfs, overlayfs and fat do; **NFS does not** |
| OCI runtime | runc 1.2 or newer, or crun 1.9 or newer (1.13 and up recommended) |
| CRI runtime | containerd 2.0 or newer, or CRI-O 1.25 or newer |

If a filesystem cannot do ID-mapped mounts, the container fails to start with a `Failed` event that mentions `MOUNT_ATTR_IDMAP`. Look for it when a pod with `hostUsers: false` sticks.

By default the kubelet hands out ID ranges above 0-65535, which is where a normal host keeps its own users and files. That keeps pod IDs from matching host file owners, which matters for bugs where a pod can read arbitrary host files.

### Custom ranges

To change the range, the node needs a `kubelet` user, the `getsubids` and `getent` binaries on the kubelet's `PATH`, and a line for `kubelet` in `/etc/subuid` and `/etc/subgid`:

```
kubelet:65536:7208960
```

The format is `name:firstID:count`. The first ID must be a multiple of 65536 and at least 65536. The count must be a multiple of 65536, and at least 65536 times the node's `maxPods` (the default of 110 gives 7208960). The user and group ranges must match, must not overlap other assignments, and there must be one line only. The number of IDs per pod is a kubelet setting:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
userNamespaces:
  idsPerPod: 1048576
```

`idsPerPod` must be a multiple of 65536 and defaults to 65536. It applies only to containers created after the kubelet starts with the new value. Drain a node before you change the subordinate ranges: the kubelet will not start if it cannot honor the range of a pod that is already running.

## How Pod Security treats these pods

Root inside such a pod is not root on the node, so the standards relax for Linux pods with `hostUsers: false`. Under baseline and restricted, these fields are no longer checked: `runAsNonRoot` and `runAsUser`, at pod and container level. Under baseline only, `procMount` is also unchecked; restricted still wants the default.

That makes this a way to allow images that insist on starting as root into a restricted namespace, without a weaker label for the namespace.

## Limits

- `hostUsers: false` cannot be combined with `hostNetwork`, `hostPID` or `hostIPC` (for `hostNetwork` there is an alpha exception, the `UserNamespacesHostNetworkSupport` feature gate, since v1.35 and off by default).
- No container may set `hostCgroupNamespace: true` or use `volumeDevices` (raw block devices).
- It is Linux only, and it needs the runtime and kernel above on every node the pod can land on.
- The kubelet exports `started_user_namespaced_pods_total` and `started_user_namespaced_pods_errors_total`, so you can watch failures.

> **Key idea:** `hostUsers: false` gives a pod its own user namespace: root inside, an unprivileged user on the node, a separate ID range per pod. It needs kernel 6.3 or newer, ID-mapped mounts on every volume, and a current runtime, and it lets Pod Security relax its non-root rules for such pods.
