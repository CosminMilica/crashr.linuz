---
title: "Container escapes"
order: 2
level: runtimes
summary: "How code inside a container reaches the host: kernel bugs, runtime bugs and, most often, configuration. Real cases (runc 2019 and 2024, Dirty Pipe) and the defences."
topics: ["breakout", "runc CVEs", "privileged", "patching"]
takeaways:
  - "Escapes come three ways: the shared kernel, the root-owned runtime, and misconfiguration, which is by far the most common."
  - "Kernel bugs (Dirty COW, Dirty Pipe) hit the host; Docker applies a seccomp profile by default, Kubernetes only if asked."
  - "Runtime bugs like runc CVE-2019-5736 and CVE-2024-21626 can be triggered by a malicious image, so patch every node."
  - "Misconfiguration needs no exploit: `--privileged`, a mounted `docker.sock`, host paths or `SYS_ADMIN` give the host away."
  - "`grep CapEff /proc/self/status` shows your exposure: default is `00000000a80425fb`, privileged is a run of `f` digits."
---

## What an escape is

A **container escape** (or breakout) is when a process inside a container gets to read or write things outside it: host files, other containers, or the host as root. The container is only a set of kernel features (see [Containers]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) in the Linux course), so an escape means getting past one of them.

There are three ways through, and the third is by far the most common:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Code running in a container can reach the host root by three routes: a bug in the shared Linux kernel, a bug in the container runtime, or a misconfiguration such as a privileged container or a mounted Docker socket.">
    <defs><marker id="esc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 125L250 45" marker-end="url(#esc-head)" />
    <path class="edge" d="M191 125H250" marker-end="url(#esc-head)" />
    <path class="edge" d="M191 125L250 205" marker-end="url(#esc-head)" />
    <path class="edge" d="M560 45L620 120" marker-end="url(#esc-head)" />
    <path class="edge" d="M560 125H620" marker-end="url(#esc-head)" />
    <path class="edge" d="M560 205L620 130" marker-end="url(#esc-head)" />
    <g class="node node--proc"><rect x="1" y="100" width="190" height="50" rx="8" /><text x="96" y="125">code in a container</text></g>
    <g class="node node--call"><rect x="250" y="15" width="310" height="60" rx="8" /><text x="405" y="37">shared kernel bug</text><text x="405" y="57">Dirty Pipe, Dirty COW</text></g>
    <g class="node node--call"><rect x="250" y="95" width="310" height="60" rx="8" /><text x="405" y="117">runtime bug</text><text x="405" y="137">runc /proc/self/exe, fd leak</text></g>
    <g class="node node--call"><rect x="250" y="175" width="310" height="60" rx="8" /><text x="405" y="197">misconfiguration</text><text x="405" y="217">privileged, docker.sock, mounts</text></g>
    <g class="node node--muted"><rect x="620" y="100" width="139" height="50" rx="8" /><text x="689" y="125">host root</text></g>
  </svg>
  <figcaption>Three routes to the same goal; the lowest one needs no exploit at all</figcaption>
</figure>

The threat model in Hacking Kubernetes agrees: zero-days and breakouts are rare next to plain misconfiguration. Start with the cheap routes, then add the strong isolation of the next modules for what is left.

## Route 1: the shared kernel

Every container makes system calls into the same kernel. A kernel bug reachable from inside a container is a host bug. Typical classes: memory-safety bugs in filesystems and networking, races, and mistakes in how namespaces and cgroups check permission.

| Bug | Class | Why containers care |
|---|---|---|
| Dirty COW, CVE-2016-5195 | race in copy-on-write memory handling | a process could write to read-only files; used for root and for container breakouts on affected kernels |
| CVE-2022-0492 | missing capability check in cgroup v1 `release_agent` | a process with the right setup could set a program for the host to run as root when the cgroup empties |
| Dirty Pipe, CVE-2022-0847 | pipe flags left stale, so `splice` lets a process overwrite page-cache pages of files it can only read | files from an image layer are shared by every container that uses it, so the change can show up in all of them |

The pattern repeats: privilege is gained inside the container, then the kernel's trust in its own namespaces breaks. See [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %}) for the bug classes themselves.

Containers narrow the damage with a **seccomp** filter, dropped capabilities and a Linux Security Module profile, which block the system calls and operations most exploits need. Docker applies a default seccomp profile (check with `grep Seccomp /proc/self/status` inside a container: `2` means a filter is active). Kubernetes does not unless you ask (`seccompProfile: RuntimeDefault`, or the kubelet's seccomp-default setting, stable since 1.27). The Linux isolation section covers all three.

## Route 2: the runtime

The runtime runs as root and handles input from the container: paths, file descriptors, its own binary. Bugs here are rarer than kernel bugs but hand over the host directly.

| CVE | Year | What happened | Fix |
|---|---|---|---|
| CVE-2019-5736 | 2019 | a process in the container opens `/proc/self/exe` while runc is starting or entering it (`docker exec`), and overwrites the **runc binary on the host** through that handle. The next container start runs the attacker's code as root | runc now copies itself into a sealed in-memory file before entering the container, so the host binary is not reachable |
| CVE-2019-14271 | 2019 | `docker cp` ran a helper that loaded libraries from inside the container, so a malicious image could run code in the Docker daemon's context | Docker stopped loading container-supplied libraries in that helper |
| CVE-2024-21626 | 2024 ("Leaky Vessels") | runc leaked an open file descriptor for a host directory into the container; setting the working directory to `/proc/self/fd/N` put the process in the host filesystem | runc 1.1.12 closes the descriptor |

Two lessons. First, these were reachable by **starting a malicious image** or running `exec` into one: an image you did not build can attack the runtime that runs it. Second, the fix is a new runtime version on every node, and they arrive as ordinary package updates that nobody notices unless inventory exists.

> **Note:** a rootless runtime or a user namespace limits runc bugs: the escape lands as an unprivileged host user, not as root. It does not make the bug harmless, because user namespaces have had kernel bugs of their own.

## Route 3: misconfiguration

Here nothing is exploited. The container was handed host power on purpose or by habit. Details of each flag are in the Running containers section; the effect is what matters here:

| Setting | What the attacker can do |
|---|---|
| `--privileged` (Kubernetes: `privileged: true`) | all capabilities, all host devices, no seccomp: mount the host disk (`mount /dev/sda1 /mnt`) and read or write any file |
| `/var/run/docker.sock` mounted in | ask the Docker daemon to start a new container with the host's `/` mounted: root on the host with one API call |
| host path mounts (`-v /:/host`, `hostPath: /`) | read or edit host files: `/etc/shadow`, kubelet credentials, the cron directory |
| `CAP_SYS_ADMIN` | mount filesystems, use cgroup `release_agent` tricks, much of the kernel's attack surface |
| `CAP_SYS_PTRACE`, `CAP_SYS_MODULE` | attach to host processes; load a kernel module |
| `hostPID: true` with enough capability | see and enter host processes |
| `hostNetwork: true` | talk to node-local services such as the kubelet and cloud metadata |
| writable `/proc/sys`, `/sys` | change kernel settings, sometimes run host-side hooks |

With a privileged container that shares the host's PID namespace, the whole breakout is one line that enters the namespaces of host process 1:

```
nsenter --target 1 --mount --uts --ipc --net --pid -- sh
```

> **Note:** to see your own exposure, run `grep CapEff /proc/self/status` in the container. A default Docker container prints `00000000a80425fb` (14 capabilities). A privileged one prints a long run of `f` digits. Decode with `capsh --decode=<value>`.

## Defence in layers

| Layer | Action |
|---|---|
| Patch | runtime, containerd or CRI-O and the node kernel; roll nodes on a schedule, not on a bad day |
| Drop power | no privileged containers, `--cap-drop ALL`, `no-new-privileges`, seccomp, an AppArmor or SELinux profile |
| No host access | no `docker.sock` or host path mounts unless a reviewed tool truly needs them |
| Make root unprivileged | rootless runtimes, user namespaces |
| Distrust images | only run images from your own registry, scanned and signed (Images & registries section) |
| Isolate what is left | sandbox untrusted or sensitive workloads: gVisor or a microVM, next modules |
| Watch | alert on a container that spawns a shell, mounts a disk or touches host paths (Hosts & operations section) |

> **Key idea:** escapes come through the shared kernel, the root-owned runtime, or settings that hand over the host; patching and refusing privilege close most doors, and a sandbox shrinks what a zero-day can reach.
