---
title: "seccomp"
order: 4
level: isolation
summary: "System-call filtering for containers: Docker's default allowlist, writing and testing a custom profile, the Kubernetes default, and why unconfined is dangerous."
topics: ["seccomp", "system calls", "default profile", "unconfined"]
takeaways:
  - "seccomp runs a filter on every system call; children inherit it, it cannot be removed, and it sees call numbers not paths."
  - "Docker's default profile is an allowlist blocking `mount`, `unshare`, module loading and `bpf`; Kubernetes: `RuntimeDefault`."
  - "Kubernetes pods run unfiltered unless you set `seccompProfile: RuntimeDefault` or the kubelet `--seccomp-default`."
  - "Never ship `seccomp=unconfined` as a fix; learn what the app needs with `SCMP_ACT_LOG` and allow that one call."
  - "Custom profiles should be allowlists from recorded calls; they differ by CPU architecture and can break on image updates."
---

## Shrinking the kernel's front door

A container shares the host kernel, and the kernel has over 300 system calls, many of them rarely needed and some with a long record of bugs. Each call a process can make is attack surface. **seccomp** (secure computing mode, in "filter" form, seccomp-bpf) lets a process install a small program that the kernel runs on **every system call**, before the call does anything. The program answers with an action. See [The doorway]({{ site.baseurl }}{% link _modules/22-01-the-doorway.md %}) for how calls enter the kernel.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="A container process makes a system call. The seccomp filter runs first. If the call is on the allowlist, it continues to the normal capability and LSM checks and then runs. If it is not on the list, the filter returns the error EPERM and the kernel never runs the call; a stricter profile can kill the process instead.">
    <defs><marker id="scmp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 50H211" marker-end="url(#scmp-head)" />
    <path class="edge" d="M409 50H491" marker-end="url(#scmp-head)" />
    <path class="edge" d="M631 50H663" marker-end="url(#scmp-head)" />
    <path class="edge" d="M310 80V140" marker-end="url(#scmp-head)" />
    <text class="edge-label" x="166" y="38">syscall</text>
    <text class="edge-label" x="450" y="38">on list</text>
    <text class="edge-label" x="372" y="116">not on list</text>
    <g class="node node--proc"><rect x="1" y="25" width="120" height="50" rx="8" /><text x="61" y="50">process</text></g>
    <g class="node node--call"><rect x="211" y="20" width="198" height="60" rx="8" /><text x="310" y="40">seccomp filter</text><text x="310" y="62">(BPF program)</text></g>
    <g class="node node--muted"><rect x="491" y="25" width="140" height="50" rx="8" /><text x="561" y="50">caps + LSM</text></g>
    <g class="node node--ok"><rect x="665" y="25" width="94" height="50" rx="8" /><text x="712" y="50">runs</text></g>
    <g class="node node--muted"><rect x="211" y="142" width="198" height="44" rx="8" /><text x="310" y="164">EPERM (or kill)</text></g>
  </svg>
  <figcaption>seccomp is the first gate: a blocked call never reaches the kernel code behind it</figcaption>
</figure>

Key properties:

- A filter is **inherited** by every child and cannot be removed. Once installed, only a stricter one can be added.
- It looks at the **system call number and the raw argument values**, but not at memory the arguments point to, so it cannot filter by path name. That is the job of the LSMs (next module).
- Installing it needs either `CAP_SYS_ADMIN` or `no_new_privs`. The container runtime does it before it starts your program.

| Action | Effect |
|---|---|
| `SCMP_ACT_ALLOW` | the call goes ahead |
| `SCMP_ACT_ERRNO` | the call fails with an error number (Docker's default for blocked calls: `EPERM`) |
| `SCMP_ACT_KILL_PROCESS` | the process dies at once |
| `SCMP_ACT_LOG` | allow, but write the call to the audit log: the way to **learn** what an app needs |

## Docker's default profile

Docker, containerd, CRI-O and Podman all ship a default profile (called `RuntimeDefault` in Kubernetes). It is an **allowlist**: the default action is `ERRNO` and several hundred calls are explicitly allowed. A few dozen calls are left out, plus some that are allowed only when the container holds a matching capability. Calls it blocks include:

| Blocked | Why |
|---|---|
| `mount`, `umount2`, `pivot_root` | changing the filesystem layout (need `SYS_ADMIN`) |
| `unshare`, `setns`, `clone` with namespace flags | creating user namespaces from inside the container, a big kernel attack surface |
| `init_module`, `finit_module`, `delete_module`, `kexec_load` | loading kernel code |
| `keyctl`, `add_key`, `request_key` | the kernel keyring is shared across containers |
| `bpf`, `perf_event_open`, `io_uring_*` | big kernel subsystems with a long bug history (recent Docker releases block `io_uring`) |
| `reboot`, `swapon`, `swapoff`, `settimeofday`, `clock_settime` | host-wide state |

See what it does and does not stop:

```
$ docker run --rm alpine grep Seccomp /proc/self/status
Seccomp:	2
Seccomp_filters:	1
$ docker run --rm alpine unshare --mount true
unshare: unshare(0x20000): Operation not permitted
```

`Seccomp: 2` means filter mode; `0` means none. The default profile is deliberately broad, to keep most software working. It is not a sandbox for hostile code. Its value is that it removes the odd, rarely needed calls through which many past kernel exploits arrived, at essentially no cost.

> **Note:** `--security-opt seccomp=unconfined` turns all of it off (`Seccomp: 0`) and also makes `unshare`, `mount` with `SYS_ADMIN`, and other calls available. Containers that "fail on a blocked call" are the usual reason people disable it; read the audit log and allow the one call instead. Never ship `unconfined` as a fix.

### In Kubernetes

For years Kubernetes ran pods with **no** seccomp filter unless you asked. Ask explicitly in each pod, or make the default `RuntimeDefault` for the whole node:

```yaml
securityContext:
  seccompProfile:
    type: RuntimeDefault      # or Localhost with localhostProfile: profiles/app.json
```

The kubelet option `--seccomp-default` does this node-wide (stable since 1.27). `Unconfined` is what you get otherwise. Pod Security Standards check this field; see the Pod security section.

## A custom profile

Tighten further for a high-value workload. The profile is JSON; pass it with a file path (the client reads it):

```json
{
  "defaultAction": "SCMP_ACT_ALLOW",
  "syscalls": [
    { "names": ["mkdir", "mkdirat"], "action": "SCMP_ACT_ERRNO", "errnoRet": 1 }
  ]
}
```

```
$ docker run --rm --security-opt seccomp=$PWD/deny-mkdir.json alpine mkdir /tmp/a
mkdir: can't create directory '/tmp/a': Operation not permitted
```

That example is a **denylist** on top of "allow all": easy to write, easy to bypass, and a poor design. For production, use an **allowlist**: `"defaultAction": "SCMP_ACT_ERRNO"` and list exactly what the program needs. Ways to get the list:

1. Start from the runtime's default profile (the JSON is in the Docker or containerd source) and delete what you can prove unneeded.
2. Record the calls: run the workload under `strace -f -c` with a full test suite, or use a tool that records through eBPF or seccomp `LOG`. Kubernetes' **Security Profiles Operator** can record a profile and distribute it to nodes.
3. Test with `SCMP_ACT_LOG` (or `ERRNO`) in staging, then switch to enforcing.

Mind these traps: calls differ by CPU architecture (`mkdir` and `mkdirat` above), libraries add new calls over time (a base image update can break a tight profile), and some high-risk interfaces are worth blocking on purpose. `io_uring` is a large kernel subsystem with a long bug history and some vendors restrict it. Recent Docker releases block `io_uring_setup` in the default profile (it returns `EPERM`; with `seccomp=unconfined` it succeeds), but older runtimes and Kubernetes nodes without `RuntimeDefault` may not, so test yours.

> **Key idea:** seccomp is the cheapest kernel hardening you can apply: an allowlist of system calls, inherited by everything in the container. Keep the runtime default on (and ask for it in Kubernetes), never use `unconfined` as a workaround, and write a custom allowlist only for workloads where recorded evidence supports it.
