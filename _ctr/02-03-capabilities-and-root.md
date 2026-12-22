---
title: "Capabilities & root"
order: 3
level: isolation
summary: "What root inside a container can really do: Docker's default 14 capabilities, dropping them all, no-new-privileges, setuid binaries and the few capabilities that equal root."
topics: ["capabilities", "--cap-drop", "no-new-privileges", "setuid"]
takeaways:
  - "Root is about 40 capabilities; Docker starts containers with 14, and `CapEff` is what the kernel checks."
  - "Drop everything with `--cap-drop ALL` and add back one at a time as tests fail; many web apps need none."
  - "`SYS_ADMIN`, `SYS_PTRACE`, `SYS_MODULE`, `DAC_READ_SEARCH` and `NET_ADMIN` are near-`--privileged`; review them like `sudo`."
  - "Strip setuid binaries from the image and set `no-new-privileges` (`allowPrivilegeEscalation: false` in Kubernetes)."
  - "`--privileged` grants all capabilities and devices and disables seccomp, AppArmor/SELinux and `/proc` masking."
---

## Root is a bag of powers

On Linux, "root" means UID 0, but the kernel does not ask "is this root?" for most operations. It asks "does this process hold capability X?". Root's powers are split into about 40 **capabilities** such as `CAP_CHOWN` or `CAP_NET_ADMIN`. The model is explained in [Unix & capabilities]({{ site.baseurl }}{% link _sec/06-02-unix-and-capabilities.md %}); here we use it. A process has five capability sets, visible in `/proc/self/status`:

| Field | Set | Meaning |
|---|---|---|
| `CapEff` | effective | what the process can use **now**: the one the kernel checks |
| `CapPrm` | permitted | what it may switch on |
| `CapInh` | inheritable | what can pass through `exec` along with file capabilities |
| `CapBnd` | bounding | the hard ceiling: nothing outside it can ever be gained, even through a setuid binary |
| `CapAmb` | ambient | kept across `exec` for non-root programs |

A container runtime starts the process with a **trimmed** set. Docker's default is 14 capabilities, so UID 0 in a container is a "weak root":

```
$ docker run --rm alpine grep Cap /proc/self/status
CapInh:	0000000000000000
CapPrm:	00000000a80425fb
CapEff:	00000000a80425fb
CapBnd:	00000000a80425fb
CapAmb:	0000000000000000
$ capsh --decode=a80425fb          # from libcap tools
cap_chown,cap_dac_override,cap_fowner,cap_fsetid,cap_kill,cap_setgid,cap_setuid,
cap_setpcap,cap_net_bind_service,cap_net_raw,cap_sys_chroot,cap_mknod,
cap_audit_write,cap_setfcap
```

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="A process in a container tries a privileged operation. The kernel first asks whether the process holds the needed capability in its effective set. If not, the call fails with 'operation not permitted'. If it does, the kernel goes on to the seccomp and LSM checks, and then performs the operation. UID 0 alone is not enough; the capability decides.">
    <defs><marker id="caps-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 50H221" marker-end="url(#caps-head)" />
    <path class="edge" d="M411 50H491" marker-end="url(#caps-head)" />
    <path class="edge" d="M641 50H671" marker-end="url(#caps-head)" />
    <path class="edge" d="M316 80V120" marker-end="url(#caps-head)" />
    <text class="edge-label" x="176" y="38">mount?</text>
    <text class="edge-label" x="451" y="38">has it</text>
    <text class="edge-label" x="360" y="104">missing</text>
    <g class="node node--proc"><rect x="1" y="25" width="130" height="50" rx="8" /><text x="66" y="50">UID 0 process</text></g>
    <g class="node node--call"><rect x="221" y="20" width="190" height="60" rx="8" /><text x="316" y="40">CapEff has</text><text x="316" y="62">CAP_SYS_ADMIN?</text></g>
    <g class="node node--muted"><rect x="491" y="25" width="150" height="50" rx="8" /><text x="566" y="50">other checks</text></g>
    <g class="node node--ok"><rect x="673" y="25" width="86" height="50" rx="8" /><text x="716" y="50">allowed</text></g>
    <g class="node node--muted"><rect x="221" y="122" width="190" height="40" rx="8" /><text x="316" y="142">EPERM</text></g>
  </svg>
  <figcaption>The kernel checks the capability, not the user ID: a UID 0 process with an empty set is nearly powerless</figcaption>
</figure>

Non-root processes in a container start with an empty effective set (`CapEff` all zeros even though `CapBnd` is still the 14), so the exposure is mainly for containers that run as root. See Running containers for USER.

### What the defaults still allow

| Default capability | Risk worth knowing |
|---|---|
| `NET_RAW` | craft raw packets: ARP and DNS spoofing against neighbours on the same bridge |
| `DAC_OVERRIDE`, `FOWNER`, `CHOWN` | ignore file permissions: root in the container can read and write host files on any bind mount, whatever their owner |
| `SETUID`, `SETGID`, `SETPCAP`, `SETFCAP` | switch to any UID, or grant capabilities to files |
| `MKNOD` | create device nodes (blocked from using most of them by the device cgroup) |
| `KILL`, `SYS_CHROOT`, `AUDIT_WRITE`, `FSETID`, `NET_BIND_SERVICE` | low risk |

Docker also sets `net.ipv4.ip_unprivileged_port_start=0` inside containers, so a non-root process can already bind port 80 without `NET_BIND_SERVICE`.

## Drop everything, add back what you need

Start from nothing and add only what the application proves it needs:

```
$ docker run --rm --cap-drop ALL alpine sh -c 'grep CapEff /proc/self/status; chown 100 /tmp'
CapEff:	0000000000000000
chown: /tmp: Operation not permitted

$ docker run --rm --cap-drop ALL --cap-add NET_BIND_SERVICE alpine grep CapEff /proc/self/status
CapEff:	0000000000000400
```

Finding the minimal set is trial and error: run the test suite with `--cap-drop ALL`, watch for `Operation not permitted`, add one capability back, repeat. `docker run --cap-drop ALL` plus a working service is the usual end state; many web apps need **none**. Kubernetes expresses the same as `securityContext.capabilities.drop: ["ALL"]` (Pod security section).

> **Note:** `ping` may still work with all capabilities dropped. It does not need `NET_RAW`: Linux allows unprivileged ICMP "ping sockets" for the group range in `net.ipv4.ping_group_range`, which Docker sets in the container. A working `ping` is not proof that a capability is held.

### The ones that equal root

Some capabilities are not in Docker's default set, and adding any of them is nearly the same as `--privileged`:

| Capability | What it gives an attacker in the container |
|---|---|
| `SYS_ADMIN` | mount filesystems, create namespaces, and a very large list of other admin calls: the "new root". A common first step in escape recipes |
| `SYS_PTRACE` | read and change the memory of other processes (host ones too, with `--pid=host`) |
| `SYS_MODULE` | load a kernel module: arbitrary kernel code |
| `DAC_READ_SEARCH` | bypass read permissions and open files by handle (the old "shocker" breakout) |
| `NET_ADMIN` | change routes, firewall and interfaces in its network namespace (and the host's with `--net=host`) |
| `SYS_RAWIO`, `BPF`, `PERFMON` | raw memory and I/O ports, load BPF programs, performance counters: big kernel attack surface |
| `SYS_TIME` | set the **host's** wall clock (not namespaced) |

Review any pull request that adds a `--cap-add` or a Kubernetes `capabilities.add` as carefully as one that adds a `sudo` rule.

## no-new-privileges and setuid

A **setuid** (or setgid, or file-capability) binary is a program that gains privileges when it is executed, regardless of who runs it. If an image ships one, an attacker with a foothold as a normal user may use a bug in it to become root (limited by the container's bounding set). Two defences, which work together:

1. **Remove them from the image.** Find them: `find / -xdev -perm /6000 -type f`. The official Alpine image has none; Debian-based images carry `su`, `mount`, `passwd`, `chsh` and others. In a Dockerfile, near the end and before `USER`: `RUN find / -xdev -perm /6000 -type f -exec chmod a-s {} + || true`.
2. **Forbid gaining privileges at runtime** with `no_new_privs`, a kernel flag that stays set across `exec` and is inherited by children:

```
$ docker run --rm --security-opt no-new-privileges alpine grep NoNewPrivs /proc/self/status
NoNewPrivs:	1
```

With the flag set, setuid bits and file capabilities no longer raise privileges. In Kubernetes it is `allowPrivilegeEscalation: false`. It also blocks some tricks that rely on a privilege change at `exec`, and is a standard item in security baselines.

> **Note:** `--privileged` is not "a few more capabilities". It grants **all** capabilities, all host devices, and turns off the seccomp profile, the AppArmor/SELinux confinement and the masked `/proc` paths. Treat any privileged container as running directly on the host. What each flag grants is in the Running containers section.

> **Key idea:** root in a container is a set of about 14 capabilities, not all of root. Drop them all, add back only what a test proves you need, turn on `no-new-privileges`, strip setuid binaries, and treat `SYS_ADMIN`, `SYS_PTRACE`, `SYS_MODULE` and `--privileged` as "this container is the host".
