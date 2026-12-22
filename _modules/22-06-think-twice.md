---
title: "Think twice"
order: 6
level: system-calls
summary: "Why a new syscall is rarely the answer, the interfaces to try first (device files, sysfs, netlink, BPF, io_uring), and seccomp for limiting which syscalls a process may make."
topics: ["ioctl", "netlink", "adding-syscalls.rst", "seccomp"]
takeaways:
  - "A system call is ABI forever on every architecture and can't be a module, so adding one needs a very good reason."
  - "Try these first: a device file, sysfs, an fd-based object (`eventfd`, `pidfd`), `prctl()`, netlink, BPF or an io_uring opcode."
  - "If a call is truly needed, give it one purpose, a rejecting `flags` argument, a sized struct, fds as handles, a narrow capability."
  - "seccomp drops calls a process doesn't need: strict mode allows four, filter mode runs BPF on the number and raw arguments."
  - "A seccomp filter can't follow pointers, stacks across `fork()` and `execve()`, and is permanent; set `no_new_privs` first."
---

## A syscall is forever

[Wiring it in]({{ site.baseurl }}{% link _modules/22-05-wiring-it-in.md %}) showed that adding a system call is mechanically easy. Getting one accepted is not, and for good reasons:

| Cost | Why it hurts |
|---|---|
| it is ABI forever | once released, its number, arguments and behavior can't change: the kernel's rule is that it never breaks user space |
| every architecture | the call needs a line in each table and must work on 32-bit and 64-bit, big and little endian |
| no modules | the dispatch code is built into the kernel, so the feature can't ship as a loadable module or live outside the main tree |
| awkward to use | no libc wrapper for a while, and you can't reach it from a shell script or with `cat` |
| a review on `linux-api@vger.kernel.org` | API proposals get a separate, critical review and usually need a man page and a selftest |

History shows how easy it is to get wrong. `dup2`/`dup3`, `pipe`/`pipe2`, `eventfd`/`eventfd2`, `inotify_init`/`inotify_init1` and `renameat`/`renameat2` are all second attempts, added because the first version had no room for flags. `Documentation/process/adding-syscalls.rst` is the checklist to read before you start; it is up to date where the book is not.

## Try these first

Linux prefers to add interfaces that need no new system call at all. In rough order of preference:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 422" role="img" aria-label="A decision ladder. Does it look like a file or device? Use a device file with read, write and ioctl. Only exposing or setting a value? A sysfs attribute. A flag on one file descriptor or one process? An fcntl or prctl command. Network configuration or events? A netlink socket. Custom logic at a kernel hook? A BPF program. An asynchronous version of an existing operation? An io_uring opcode. If none fits, a new system call.">
    <defs><marker id="sc-twice-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M381 30H446" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M381 90H446" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M381 150H446" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M381 210H446" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M381 270H446" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M381 330H446" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M190 50V68" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M190 110V128" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M190 170V188" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M190 230V248" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M190 290V308" marker-end="url(#sc-twice-head)" />
    <path class="edge" d="M190 350V398H446" marker-end="url(#sc-twice-head)" />
    <text class="edge-label" x="413" y="22">yes</text>
    <text class="edge-label" x="413" y="82">yes</text>
    <text class="edge-label" x="413" y="142">yes</text>
    <text class="edge-label" x="413" y="202">yes</text>
    <text class="edge-label" x="413" y="262">yes</text>
    <text class="edge-label" x="413" y="322">yes</text>
    <text class="edge-label" x="300" y="390">none fits</text>
    <g class="node node--muted"><rect x="1" y="10" width="380" height="40" rx="8" /><text x="190" y="30">file-like object or device?</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="380" height="40" rx="8" /><text x="190" y="90">only a value to read or set?</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="380" height="40" rx="8" /><text x="190" y="150">a flag on one fd or process?</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="380" height="40" rx="8" /><text x="190" y="210">network config or events?</text></g>
    <g class="node node--muted"><rect x="1" y="250" width="380" height="40" rx="8" /><text x="190" y="270">custom logic at a kernel hook?</text></g>
    <g class="node node--muted"><rect x="1" y="310" width="380" height="40" rx="8" /><text x="190" y="330">async form of an existing call?</text></g>
    <g class="node node--ok"><rect x="448" y="10" width="290" height="40" rx="8" /><text x="593" y="30">device file + ioctl</text></g>
    <g class="node node--ok"><rect x="448" y="70" width="290" height="40" rx="8" /><text x="593" y="90">sysfs attribute</text></g>
    <g class="node node--ok"><rect x="448" y="130" width="290" height="40" rx="8" /><text x="593" y="150">fcntl() / prctl()</text></g>
    <g class="node node--ok"><rect x="448" y="190" width="290" height="40" rx="8" /><text x="593" y="210">netlink socket</text></g>
    <g class="node node--ok"><rect x="448" y="250" width="290" height="40" rx="8" /><text x="593" y="270">BPF program</text></g>
    <g class="node node--ok"><rect x="448" y="310" width="290" height="40" rx="8" /><text x="593" y="330">io_uring opcode</text></g>
    <g class="node node--call"><rect x="448" y="378" width="290" height="40" rx="8" /><text x="593" y="398">new system call</text></g>
  </svg>
  <figcaption>Each answer reuses system calls that already exist</figcaption>
</figure>

| Alternative | How it works | Watch out |
|---|---|---|
| **device file** | a driver (often a module) creates `/dev/foo`; programs use `open()`, `read()`, `write()`, `poll()`, and `ioctl()` for the rest | `ioctl()` commands are an untyped grab bag: easy to add, hard to review |
| **file descriptor objects** | the kernel hands out an fd for a new kind of object, as `eventfd`, `timerfd`, `signalfd` and `pidfd` do | gives you `poll()`/`epoll` and `close()` for free |
| **sysfs** | one value per file under `/sys` (`Documentation/filesystems/sysfs.rst`) | only works if sysfs is mounted; never use debugfs for a real interface |
| **`fcntl()` / `prctl()`** | a new command for a per-file or per-process setting | these are multiplexers too, so only for small, closely related features |
| **netlink** | a socket family for kernel-user messages: `ip` talks to the network stack over `NETLINK_ROUTE`; generic netlink hosts new families | built for structured, extensible messages and asynchronous events |
| **BPF** | load a verified program into a kernel hook (tracing, networking, scheduling with sched_ext, security) instead of adding an interface | the `bpf()` call itself is one big multiplexer, but each new feature is a helper or hook, not a syscall |
| **io_uring opcode** | a new `IORING_OP_*` operation in the ring; the newest ones include `IORING_OP_BIND`, `IORING_OP_LISTEN` and `IORING_OP_PIPE` (`include/uapi/linux/io_uring.h`) | not every system can use io_uring (see seccomp below) |

The book called `ioctl()` the example of what not to do, a single call that does wildly different things depending on a command number. It is still discouraged for new core interfaces, but for driver-specific controls it remains the norm.

When a system call really is the right answer, design it as the rest of this section showed: one clear purpose, a `flags` argument that rejects unknown bits, a size-tagged struct if it may grow, file descriptors as handles, a `*at()` form with a directory fd if it takes a path, and a capability narrower than `CAP_SYS_ADMIN`.

## seccomp: fewer doors

The opposite question is just as useful: which calls may a process make *at all*? A typical server uses a few dozen of the several hundred available. **seccomp** (secure computing) lets a process give up the rest, so a bug in its code can't reach kernel code it never needed.

| Mode | Set with | Effect |
|---|---|---|
| 0, disabled | | everything allowed |
| 1, strict | `seccomp(SECCOMP_SET_MODE_STRICT, ...)` | only `read`, `write`, `exit` and `sigreturn`; anything else kills the task |
| 2, filter | `seccomp(SECCOMP_SET_MODE_FILTER, ...)` | a classic BPF program inspects each call and returns an action |

The filter sees a `struct seccomp_data` (`include/uapi/linux/seccomp.h`): the call number, the architecture, the instruction pointer and the six raw argument values. It can't follow pointers, so it can filter "`socket()` with `AF_PACKET`" but not "`openat()` of `/etc/shadow`". The actions include `SECCOMP_RET_ALLOW`, `SECCOMP_RET_ERRNO` (fail with a chosen errno), `SECCOMP_RET_KILL_PROCESS`, `SECCOMP_RET_TRAP` (send `SIGSYS`), `SECCOMP_RET_LOG` and `SECCOMP_RET_USER_NOTIF` (ask a supervisor process to decide).

The check runs in the entry work from [Crossing over]({{ site.baseurl }}{% link _modules/22-03-crossing-over.md %}), after ptrace, on every call. Filters stack, are inherited across `fork()` and `execve()`, and can never be removed. To install one without `CAP_SYS_ADMIN`, a process must first set `no_new_privs`, so it can't use the filter to confuse a setuid program it later runs. Docker and other container runtimes apply a default filter to every container ([Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %})); systemd does it per service with `SystemCallFilter=`; browsers sandbox their renderers with it. Details are in `Documentation/userspace-api/seccomp_filter.rst`.

> **Note:** seccomp sees `io_uring_enter()`, not the operations inside the ring. That is why many container profiles block io_uring outright and why the `kernel.io_uring_disabled` sysctl exists. Newer kernels give io_uring its own per-task restrictions and BPF filters (`io_uring/register.c`, `io_uring/bpf_filter.c`).

## Try it

Two alternatives in action. `ip` doesn't use a special system call: it opens a netlink socket and sends a message:

```
$ strace -e trace=socket ip link show lo
socket(AF_NETLINK, SOCK_RAW|SOCK_CLOEXEC, NETLINK_ROUTE) = 3
socket(AF_NETLINK, SOCK_RAW|SOCK_CLOEXEC, NETLINK_ROUTE) = 4
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
+++ exited with 0 +++
```

And `ls` asks the terminal for its size with an `ioctl()`, which fails when output goes to a file:

```
$ strace -e trace=ioctl ls > /dev/null
ioctl(1, TCGETS, 0x7ffc3e1d9a40)        = -1 ENOTTY (Inappropriate ioctl for device)
+++ exited with 0 +++
```

Your shell runs without seccomp; inside a Docker container the same line shows the runtime's filter:

```
$ grep Seccomp /proc/self/status
Seccomp:	0
Seccomp_filters:	0
$ docker run --rm ubuntu grep Seccomp /proc/self/status
Seccomp:	2
Seccomp_filters:	1
```

> **Key idea:** a new system call is a promise kept forever on every architecture, so first try a device file, sysfs, an fd-based object, netlink, BPF or an io_uring opcode. And use seccomp to close the doors a process doesn't need: a BPF filter checks each call number and its raw arguments on entry.
