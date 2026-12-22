---
title: "User namespaces & rootless"
order: 6
level: isolation
summary: "Mapping container root to an unprivileged host user: uid_map, userns-remap, rootless Docker and Podman, idmapped mounts, Kubernetes pods with hostUsers: false, and hardening the host kernel."
topics: ["user namespace", "uid_map", "rootless", "kernel hardening"]
takeaways:
  - "A user namespace maps container root to an unprivileged ID outside, so an escape lands on the host as a nobody."
  - "Capabilities are scoped to the user namespace that owns the resource: full caps inside give no power over host files."
  - "Turn it on with `userns-remap` in `daemon.json`, rootless Docker or Podman, or `hostUsers: false` on a pod."
  - "Rootless needs cgroup v2 with systemd delegation and cannot bind ports below 1024 by default; kernel exploits still run."
  - "Patch the kernel and set `kernel.unprivileged_bpf_disabled=1`; limiting user namespaces breaks rootless, so choose deliberately."
---

## The missing fence

By default, UID 0 in a Docker container is UID 0 on the host: the `user` namespace in `ls -l /proc/self/ns` was the same number as the host's (first module). Everything in this section so far is about **trimming** that root. A **user namespace** instead **relabels** it: it maps user and group IDs inside the namespace onto different, unprivileged IDs outside. If an attacker escapes the container, they land on the host as a nobody.

The map is in `/proc/<pid>/uid_map` and `gid_map`, three numbers per line: the first ID inside, the first ID outside, and the length of the range.

```
$ docker run --rm alpine cat /proc/self/uid_map            # default Docker: identity map
         0          0 4294967295
$ docker run --rm --user 1000:1000 --security-opt seccomp=unconfined alpine \
    unshare -Ur sh -c 'cat /proc/self/uid_map; grep CapEff /proc/self/status'
         0       1000          1                              # inside 0 = outside 1000
CapEff:	000001ffffffffff                                     # every capability...
```

The second example is the heart of the idea. Inside the new namespace the process is UID 0 with **all** capabilities, yet:

```
$ ... touch /etc/x ; mount -t tmpfs none /mnt
touch: /etc/x: Permission denied          # file owned by an unmapped user
mount: permission denied (are you root?)  # the mount namespace is not owned by this user namespace
```

Capabilities are **scoped to the user namespace** that owns the resource. Full capabilities in a child namespace give power only over objects that namespace owns (its own mounts, network, hostname) and none over host files or the host's other namespaces.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="User ID mapping. Inside the container the range of user IDs 0 to 65535 is mapped, line by line, onto host user IDs 100000 to 165535. Container root, ID 0, is host user 100000, an unprivileged account that owns nothing important. Host root, ID 0, and your own login user, for example 1000, are outside the mapped range and cannot be reached.">
    <defs><marker id="uns-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="16">inside the container</text>
    <g class="node node--proc"><rect x="230" y="26" width="140" height="44" rx="8" /><text x="300" y="48">0 (root)</text></g>
    <g class="node node--proc"><rect x="378" y="26" width="270" height="44" rx="8" /><text x="513" y="48">1 ... 65535</text></g>
    <path class="edge" d="M300 70V150" marker-end="url(#uns-head)" />
    <path class="edge" d="M513 70V150" marker-end="url(#uns-head)" />
    <text class="edge-label" x="140" y="112">uid_map: 0 100000 65536</text>
    <text class="edge-label" x="380" y="238">on the host</text>
    <g class="node node--muted"><rect x="10" y="158" width="100" height="44" rx="8" /><text x="60" y="180">0 root</text></g>
    <g class="node node--muted"><rect x="118" y="158" width="104" height="44" rx="8" /><text x="170" y="180">1000 you</text></g>
    <g class="node node--ok"><rect x="230" y="158" width="140" height="44" rx="8" /><text x="300" y="180">100000</text></g>
    <g class="node node--ok"><rect x="378" y="158" width="270" height="44" rx="8" /><text x="513" y="180">100001 ... 165535</text></g>
    <g class="node node--muted"><rect x="656" y="158" width="94" height="44" rx="8" /><text x="703" y="180">others</text></g>
  </svg>
  <figcaption>Container root becomes an unprivileged host ID; host root and real users are outside the map</figcaption>
</figure>

The default range comes from `/etc/subuid` and `/etc/subgid`, which list which IDs each account may hand to namespaces (`dockremap:100000:65536`). The kernel also makes files owned by an unmapped ID look like `nobody` (65534): see `ls -ln /etc/passwd` in the experiment above.

## Docker: userns-remap

One option turns it on for the whole daemon. In `/etc/docker/daemon.json`:

```json
{ "userns-remap": "default" }
```

`default` creates a user and group `dockremap` and entries in `/etc/subuid` and `/etc/subgid`. Restart the daemon: images and containers are stored under a new directory named after the mapped ID, and existing images appear to vanish (they are in the old directory). Costs and limits:

- It cannot be combined with `--privileged`, `--pid=host`, `--net=host`, or sharing the host user namespace (`--userns=host` per container is the exception).
- Volumes owned by host users need the right owner for the **mapped** ID, or an idmapped mount.
- The daemon itself is still root on the host. If it is compromised, user namespaces do not help.

## Rootless: no root anywhere

**Rootless mode** also runs the container **engine** as an ordinary user. The whole stack, daemon, runtime and containers, lives in a user namespace created by that user, so a break out of the container or of the daemon lands on a normal account.

| | Rootless Docker | Podman |
|---|---|---|
| Install | `dockerd-rootless-setuptool.sh install`, needs `newuidmap` and `newgidmap` (package `uidmap`) and `/etc/subuid` entries | rootless by default for a normal user; no daemon, each container a child of `podman` |
| Socket | `$XDG_RUNTIME_DIR/docker.sock`, per user | optional user socket for Docker clients |
| Network | user-space network through RootlessKit (for example `slirp4netns`) | `slirp4netns` or `pasta` |

Prerequisites and limits worth knowing:

- Needs **cgroup v2 with systemd delegation** to enforce `--memory`, `--cpus` and `--pids-limit` as a normal user.
- No privileged ports below 1024 unless you lower `net.ipv4.ip_unprivileged_port_start`.
- The user-space network is slower than a bridge and the container's source IP is hidden unless the proxy preserves it.
- Cannot load modules, change host networking or use some storage drivers and devices: that is the point.
- Kernel exploits **still work**: the shared kernel is unchanged. Rootless limits what the attacker gets after the exploit, not whether the exploit runs.

### Idmapped mounts

Mapping IDs for one volume used to mean recursively `chown`-ing it, which is slow and breaks sharing. **Idmapped mounts** (kernel 5.12 and later, on filesystems that support them) let the kernel translate owner IDs per mount, with no data changes. Runtimes use them so volumes and image layers can be shared between containers with different maps.

## Kubernetes pods

Kubernetes added the same idea per pod. Set `hostUsers: false` in the pod spec, and the kubelet gives that pod its own user namespace with a 65 536 ID range:

```yaml
apiVersion: v1
kind: Pod
metadata: { name: demo }
spec:
  hostUsers: false           # pod gets its own user namespace
  containers:
  - name: app
    image: registry.example/app@sha256:...
```

It needs a recent kernel with idmapped mounts, and a runtime that supports it (recent containerd or CRI-O); the feature gate `UserNamespacesSupport` is beta and on by default in recent releases. It is the Kubernetes answer to "root in the pod is root on the node", and it makes several past escapes harmless. The Pod security section covers it next to the other pod settings.

## Hardening the host kernel

Everything above sits on one shared kernel, so its settings and patches matter as much as any container flag. The 2015 advice (grsecurity and PaX patches) is obsolete: grsecurity is no longer freely available, and most of the useful protections are now in mainline. What to do today:

| Measure | Why |
|---|---|
| **patch the kernel and reboot**, or use live patching | most escapes are known kernel bugs; the patch is the cure |
| use a recent LTS kernel, from a distribution with a security team | more mitigations than an old one |
| `kernel.unprivileged_bpf_disabled=1` | unprivileged `bpf()` is a frequent exploit route |
| `kernel.kptr_restrict=2`, `kernel.dmesg_restrict=1` | hide kernel addresses from exploits |
| `kernel.yama.ptrace_scope=1` or higher | stop one process tracing others of the same user |
| `kernel.modules_disabled=1` after boot, or module signing | no new kernel code at runtime |
| restrict **unprivileged user namespaces** if you do not use rootless | they widen the kernel attack surface; Ubuntu 24.04 limits them with AppArmor, and `user.max_user_namespaces=0` turns them off. This **breaks rootless containers** and some browsers' sandboxes: choose deliberately |
| lockdown mode and Secure Boot | stop even root from patching the running kernel |
| a minimal container host OS | fewer packages and less to patch (Hosts & operations section) |

> **Note:** `user.max_user_namespaces` and userns restrictions pull in opposite directions. Rootless and Kubernetes `hostUsers: false` need the feature the kernel hardening guide says to switch off. The common compromise: allow it on hosts that run containers, with seccomp stopping containers from creating new ones.

> **Key idea:** a user namespace makes root in the container an ordinary user on the host, which turns most breakouts from "game over" into "nobody". Turn it on (userns-remap, rootless Docker or Podman, or `hostUsers: false` in Kubernetes) where you can, keep the kernel patched, and remember it still shares that kernel.
