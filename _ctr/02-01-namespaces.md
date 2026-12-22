---
title: "Namespaces"
order: 1
level: isolation
summary: "The eight Linux namespaces, what each one hides from a container, how to check them with /proc, and what is not namespaced at all."
topics: ["namespaces", "/proc/self/ns", "nsenter", "shared kernel"]
takeaways:
  - "A container is fenced five ways: namespaces see, cgroups use, capabilities root, seccomp syscalls, AppArmor/SELinux objects."
  - "There are eight namespaces: `mnt`, `pid`, `net`, `ipc`, `uts`, `user`, `cgroup`, `time`; compare inodes in `/proc/PID/ns`."
  - "By default Docker uses no user namespace, so the `user` inode matches the host and UID 0 is host UID 0."
  - "Each `host` flag (`--pid=host`, `--net=host`, `--ipc=host`) removes one fence; sharing `container:NAME` is the safe form."
  - "Namespaces virtualise names, not the kernel: kernel, modules, wall clock, devices and most sysctls stay shared."
---

## One process, five fences

A container is an ordinary Linux process (see [Processes and threads]({{ site.baseurl }}{% link _modules/20-01-processes-and-threads.md %})) that the kernel fences in several independent ways. The kernel has no "container" object: the runtime stacks five mechanisms, and this section takes them one by one.

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 372" role="img" aria-label="Layers around one container process, from the inside out. The application process runs as PID 1 in its container. Around it: namespaces decide what it can see, cgroups decide how much it can use, capabilities decide which root powers it holds, seccomp decides which system calls it may make, and a Linux security module such as AppArmor or SELinux decides which files and objects it may touch. Everything sits on one shared host kernel. Docker flags for each layer are shown on the right.">
    <g class="node node--proc"><rect x="10" y="8" width="480" height="44" rx="8" /><text x="250" y="30">app process (PID 1 in the container)</text></g>
    <g class="node node--muted"><rect x="500" y="8" width="250" height="44" rx="8" /><text x="625" y="30">what you start</text></g>
    <g class="node node--call"><rect x="10" y="62" width="480" height="44" rx="8" /><text x="250" y="84">namespaces: what it can see</text></g>
    <g class="node node--muted"><rect x="500" y="62" width="250" height="44" rx="8" /><text x="625" y="84">--pid --net --userns</text></g>
    <g class="node node--call"><rect x="10" y="116" width="480" height="44" rx="8" /><text x="250" y="138">cgroups: how much it can use</text></g>
    <g class="node node--muted"><rect x="500" y="116" width="250" height="44" rx="8" /><text x="625" y="138">--memory --cpus --pids-limit</text></g>
    <g class="node node--call"><rect x="10" y="170" width="480" height="44" rx="8" /><text x="250" y="192">capabilities: which root powers</text></g>
    <g class="node node--muted"><rect x="500" y="170" width="250" height="44" rx="8" /><text x="625" y="192">--cap-drop --cap-add</text></g>
    <g class="node node--call"><rect x="10" y="224" width="480" height="44" rx="8" /><text x="250" y="246">seccomp: which system calls</text></g>
    <g class="node node--muted"><rect x="500" y="224" width="250" height="44" rx="8" /><text x="625" y="246">--security-opt seccomp=</text></g>
    <g class="node node--call"><rect x="10" y="278" width="480" height="44" rx="8" /><text x="250" y="300">LSM: which files and objects</text></g>
    <g class="node node--muted"><rect x="500" y="278" width="250" height="44" rx="8" /><text x="625" y="300">--security-opt apparmor= label=</text></g>
    <g class="node node--ok"><rect x="10" y="332" width="740" height="36" rx="8" /><text x="380" y="350">one shared host kernel: every layer above is enforced by it</text></g>
  </svg>
  <figcaption>The five layers of container isolation: none is a VM, all are kernel features</figcaption>
</figure>

| Layer | Question it answers | Module |
|---|---|---|
| namespaces | what can the process **see**? | this one |
| cgroups | how much can it **use**? | Resource limits |
| capabilities | which parts of **root** does it hold? | Capabilities & root |
| seccomp | which **system calls** may it make? | seccomp |
| AppArmor, SELinux | which **objects** may it touch, whatever the file mode says? | AppArmor & SELinux |

The last module of the section, User namespaces & rootless, shows how to make root inside the container an ordinary user outside. For the basic picture of namespaces and images, see [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}); for their performance cost, [Container internals]({{ site.baseurl }}{% link _perf/11-04-container-internals.md %}).

## The eight namespaces

A **namespace** wraps one global kernel resource so that the processes inside see their own private copy. A process belongs to exactly one namespace of each type. Three system calls manage them: `clone` (new child in new namespaces), `unshare` (move the caller into new ones) and `setns` (join an existing one). See [The doorway]({{ site.baseurl }}{% link _modules/22-01-the-doorway.md %}) for how system calls work.

| Namespace | Docker flag to share the host's | What the container gets its own copy of | Security value |
|---|---|---|---|
| `mnt` | (volumes and bind mounts) | the mount table and root filesystem | it can't see host files you didn't mount |
| `pid` | `--pid=host` | process IDs, starting at 1 | it can't see, signal or `ptrace` host processes |
| `net` | `--net=host` | interfaces, routes, firewall rules, ports | it can't sniff or bind on the host's interfaces |
| `ipc` | `--ipc=host` | System V and POSIX shared memory, queues | it can't read another service's shared memory |
| `uts` | `--uts=host` | hostname and domain name | cosmetic, but changing it can't affect the host |
| `user` | `--userns=host` | user and group IDs, and the capability scope | root inside is not root outside (see the last module) |
| `cgroup` | `--cgroupns=host` | the root of the cgroup tree it sees | it can't read how the host's groups are laid out |
| `time` | not exposed in Docker | offsets of the monotonic and boot clocks | only matters for checkpoint and restore |

The `time` namespace (Linux 5.6) is the newest. It shifts only the monotonic and boot clocks, **not** the wall clock.

### Look at them

Every process has its namespaces listed in `/proc/<pid>/ns`. Two processes are in the same namespace when the inode numbers match:

```
$ docker run --rm alpine ls -l /proc/self/ns
lrwxrwxrwx 1 root root 0 ... cgroup -> cgroup:[4026534328]
lrwxrwxrwx 1 root root 0 ... ipc -> ipc:[4026534326]
lrwxrwxrwx 1 root root 0 ... mnt -> mnt:[4026534324]
lrwxrwxrwx 1 root root 0 ... net -> net:[4026534329]
lrwxrwxrwx 1 root root 0 ... pid -> pid:[4026534327]
lrwxrwxrwx 1 root root 0 ... time -> time:[4026534457]
lrwxrwxrwx 1 root root 0 ... user -> user:[4026531837]
lrwxrwxrwx 1 root root 0 ... uts -> uts:[4026534325]
```

Seven are new, but the `user` line is the same number as on the host: by default Docker does **not** use a user namespace, so UID 0 in the container is UID 0 on the host. That one fact explains most escape stories, and it is the subject of the last module.

On the host, `lsns` lists them all and `lsns -t net` filters by type. To step into a running container's namespaces from the host (for debugging a minimal image with no shell), use `nsenter`:

```
$ PID=$(docker inspect -f '{% raw %}{{.State.Pid}}{% endraw %}' web)
$ sudo nsenter --target $PID --net ip addr      # host tools, container's network
$ sudo nsenter --target $PID --pid --mount ps   # container's process list
```

> **Note:** `nsenter` and `docker exec` both need root on the host. Anyone who may run them is a container admin, which in practice means host root.

### Sharing a namespace on purpose

Each `host` flag removes one fence. This is how most "convenient" containers become dangerous:

```
$ docker run --rm --pid=host alpine ps | head -3
PID   USER     TIME  COMMAND
    1 root      0:41 /initd
    2 root      0:00 [kthreadd]
```

With `--pid=host`, the container sees every host process (and with enough capability, can signal or trace them). `--net=host` shares the host's interfaces and can reach services bound to `127.0.0.1`. `--ipc=host` exposes host shared memory. `--uts=host` lets a privileged container change the host's hostname. Sharing between **containers** is the safe form: `--pid=container:NAME` or `--net=container:NAME` is how a debug sidecar joins a target, and how a Kubernetes pod shares one network namespace (the pod-level flags `hostPID`, `hostNetwork` and `hostIPC`, and `shareProcessNamespace`, belong to the Pod security section).

## What is not namespaced

Namespaces virtualise **names and tables**. They do not virtualise the kernel itself. Things a container still shares with the host and every other container:

| Shared | Consequence |
|---|---|
| the **kernel** and its bugs | one kernel exploit, as any user able to make the system call, reaches every container |
| kernel modules | loading one affects everyone; needs `CAP_SYS_MODULE` |
| the **wall clock** | `date -s` changes time for the whole host (the `time` namespace covers only monotonic clocks), so `CAP_SYS_TIME` is withheld |
| the **kernel keyring** (partly) | keyring keys are keyed by UID, not by container: two containers using the same UID could share keys, so Docker's seccomp profile blocks `keyctl`, `add_key` and `request_key` |
| devices (`/dev` nodes) | a device node gives access to the real device, whatever namespace you are in; `--device` and `--privileged` hand some out |
| most of `/proc` and `/sys` | a few entries leak or let you write host-wide state; runtimes **mask** or mount them read-only |
| most `sysctl` values | only some (`net.*`, a few `kernel.*` and `fs.*`) are per-namespace; the rest are global |
| kernel resource exhaustion | file-descriptor, inotify and conntrack tables, entropy, and the page cache are shared, so one container can starve another (see Resource limits) |

You can see the masking at work:

```
$ docker run --rm alpine sh -c 'mount | grep -E " /proc| /sys" | head -4; echo x > /proc/sys/kernel/hostname'
proc on /proc type proc (rw,nosuid,nodev,noexec,relatime)
sysfs on /sys type sysfs (ro,nosuid,nodev,noexec,relatime)
proc on /proc/bus type proc (ro,nosuid,nodev,noexec,relatime)
proc on /proc/fs type proc (ro,nosuid,nodev,noexec,relatime)
sh: can't create /proc/sys/kernel/hostname: Read-only file system
```

The runtime also overmounts a few files such as `/proc/kcore` and `/proc/keys` so they read as empty. `--privileged` removes all of this. This list is why the NIST guide says a shared kernel always gives a bigger attack surface than a hypervisor does: the shared kernel is the boundary, and its system call interface is large. The next modules shrink that interface; the Runtimes & sandboxes section replaces the boundary with a VM when needed.

> **Key idea:** a namespace gives a process a private view of one kind of resource, nothing more. Count which of the eight a container shares with the host (`--pid=host`, `--net=host`, no user namespace) and you know how much of the fence is missing; and remember the kernel itself, the clock and the devices are shared by all.
