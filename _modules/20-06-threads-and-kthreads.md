---
title: "Threads & kthreads"
order: 6
level: processes
summary: "Threads are tasks made with the right clone flags; kernel threads are tasks with no user memory, all born from kthreadd."
topics: ["CLONE_THREAD", "tgid", "kthread_run()", "kthreadd"]
takeaways:
  - "A Linux thread is a normal task made with `CLONE_VM`, `CLONE_FILES`, `CLONE_SIGHAND` and `CLONE_THREAD`; `fork()` shares nothing."
  - "`CLONE_THREAD` needs `CLONE_SIGHAND`, which needs `CLONE_VM`; only `clone3()` fits flags above bit 31."
  - "User-space PID is kernel `tgid` (`getpid()`) and user-space TID is kernel `pid` (`gettid()`)."
  - "`exit_group()` ends every thread while plain `exit` ends one, and `execve()` in one thread kills all the others."
  - "A kernel thread has `mm` NULL and `PF_KTHREAD`, is always forked by `kthreadd`, and loops on `kthread_should_stop()`."
---

## A thread is a sharing task

Many systems have a "process" object that owns a list of lighter "thread" objects. Linux doesn't: a thread is a normal task, with its own `task_struct`, that shares its resources with other tasks. Which resources it shares is decided by the `CLONE_*` flags passed to `clone()` or `clone3()` (`include/uapi/linux/sched.h`), and `copy_process()` (see [fork & copy-on-write]({{ site.baseurl }}{% link _modules/20-05-fork.md %})) handles one flag per resource.

`pthread_create()` in glibc calls `clone3()` with these flags (from `strace` on a real program):

| Flag | Effect |
|---|---|
| `CLONE_VM` | share the address space (`mm_struct`) |
| `CLONE_FS` | share current directory, root and umask |
| `CLONE_FILES` | share the file descriptor table |
| `CLONE_SIGHAND` | share signal handlers |
| `CLONE_THREAD` | join the caller's thread group: same `tgid`, same `signal_struct` |
| `CLONE_SYSVSEM` | share System V semaphore undo state |
| `CLONE_SETTLS` | give the child its own thread-local storage pointer |
| `CLONE_PARENT_SETTID` | write the new TID into the parent's memory |
| `CLONE_CHILD_CLEARTID` | when the child exits, clear its TID in memory and wake a futex there: this is how `pthread_join()` learns a thread ended |

A plain `fork()` passes none of the sharing flags, only the exit signal `SIGCHLD`. Anything in between is allowed too, within the rules `copy_process()` checks: `CLONE_THREAD` requires `CLONE_SIGHAND`, which requires `CLONE_VM`. Other flags worth knowing:

| Flag | Effect |
|---|---|
| `CLONE_VFORK` | the parent sleeps until the child calls `execve()` or exits |
| `CLONE_PARENT` | the child gets the caller's parent, becoming its sibling |
| `CLONE_NEWPID`, `CLONE_NEWNS`, `CLONE_NEWNET`, ... | start the child in new namespaces: the building blocks of [containers]({{ site.baseurl }}{% link _perf/11-04-container-internals.md %}) |
| `CLONE_PIDFD` | return a pidfd for the child (see [Exit & reaping]({{ site.baseurl }}{% link _modules/20-07-exit-and-reaping.md %})) |
| `CLONE_INTO_CGROUP` | start the child directly in another cgroup (`clone3()` only) |

Since the book, flags were added (`CLONE_PIDFD`, `CLONE_NEWCGROUP`, `CLONE_NEWTIME`, `CLONE_INTO_CGROUP`, `CLONE_CLEAR_SIGHAND`, and in the newest kernels a few more like `CLONE_AUTOREAP`) and the book's `CLONE_STOP` and `CLONE_IDLETASK` are gone. Flags above bit 31 only fit in `clone3()`.

## PID and TGID

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 220" role="img" aria-label="A thread group with tgid 500 contains three tasks: TID 500, the leader, and TIDs 501 and 502. All three point to the same mm_struct, files_struct, signal_struct and sighand_struct.">
    <defs><marker id="proc-thr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="330" height="218" rx="10" /><text x="166" y="22">thread group, tgid 500</text></g>
    <g class="node node--ok"><rect x="25" y="45" width="282" height="40" rx="8" /><text x="166" y="65">TID 500, leader</text></g>
    <g class="node node--proc"><rect x="25" y="105" width="282" height="40" rx="8" /><text x="166" y="125">TID 501</text></g>
    <g class="node node--proc"><rect x="25" y="165" width="282" height="40" rx="8" /><text x="166" y="185">TID 502</text></g>
    <path class="edge" d="M331 110L438 37" marker-end="url(#proc-thr-head)" />
    <path class="edge" d="M331 110L438 87" marker-end="url(#proc-thr-head)" />
    <path class="edge" d="M331 110L438 135" marker-end="url(#proc-thr-head)" />
    <path class="edge" d="M331 110L438 183" marker-end="url(#proc-thr-head)" />
    <g class="node node--call"><rect x="440" y="18" width="299" height="38" rx="8" /><text x="589" y="37">mm_struct</text></g>
    <g class="node node--call"><rect x="440" y="68" width="299" height="38" rx="8" /><text x="589" y="87">files_struct</text></g>
    <g class="node node--call"><rect x="440" y="116" width="299" height="38" rx="8" /><text x="589" y="135">signal_struct</text></g>
    <g class="node node--call"><rect x="440" y="164" width="299" height="38" rx="8" /><text x="589" y="183">sighand_struct</text></g>
  </svg>
  <figcaption>Three task_structs, one set of shared resources: that is a process with three threads</figcaption>
</figure>

The names are confusing because the kernel and user space use them differently:

| User space says | Kernel field | Returned by |
|---|---|---|
| PID (process ID) | `tgid`, thread group ID | `getpid()` |
| TID (thread ID) | `pid` | `gettid()` |
| main thread | `group_leader`, whose `pid` equals `tgid` | |

A few rules follow from the shared `signal_struct`:

- `exit_group()`, which is what `exit()` calls, ends **every** thread. The plain `exit` system call ends only the calling one.
- A thread's `real_parent` is the process's parent, not the thread that made it, and its exit signal is none: you can't `wait()` for a thread.
- `execve()` in one thread first kills all the others (`de_thread()` in `fs/exec.c`); the survivor takes over the leader's TID.
- A signal sent to the process can be handled by any thread that doesn't block it.

`/proc` lists only thread group leaders, but each one has a `task/` directory with one entry per thread, and `/proc/TID` works even though `ls /proc` doesn't show it. Part I's [Threads]({{ site.baseurl }}{% link _modules/08-04-threads.md %}) has the `ps` options.

## Kernel threads

The kernel needs background work too: flushing dirty pages, running deferred interrupt work, reclaiming memory. It uses **kernel threads**: tasks that run only kernel code. They are scheduled and preempted like any task, with two differences:

| Field | In a kernel thread |
|---|---|
| `mm` | `NULL`: no user address space. While it runs it borrows the previous task's page tables (`active_mm`), which is valid for kernel addresses; `kthread_use_mm()` can adopt a user `mm` for a while |
| `flags` | `PF_KTHREAD`, shown as `Kthread: 1` in `/proc/PID/status` |

`ps` prints them in `[brackets]` because `/proc/PID/cmdline` is empty: there is no user memory to read arguments from, so `ps` shows the `comm` name instead.

All kernel threads descend from `kthreadd`, PID 2. A new one is never cloned directly from whatever code asked for it, which might be running in some user process with odd limits or namespaces. Instead the request is queued for `kthreadd`, which forks from its own clean state:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 100" role="img" aria-label="Your code calls kthread_create, which queues a request for kthreadd. kthreadd clones a new kernel thread, which waits asleep. wake_up_process starts it, and it runs the thread function.">
    <defs><marker id="proc-kt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 50H228" marker-end="url(#proc-kt-head)" />
    <path class="edge" d="M350 50H407" marker-end="url(#proc-kt-head)" />
    <path class="edge" d="M529 50H596" marker-end="url(#proc-kt-head)" />
    <text class="edge-label" x="200" y="40">queue</text>
    <text class="edge-label" x="379" y="40">clone</text>
    <text class="edge-label" x="562" y="40">wake up</text>
    <g class="node node--proc"><rect x="1" y="30" width="170" height="40" rx="8" /><text x="86" y="50">kthread_create</text></g>
    <g class="node node--call"><rect x="230" y="30" width="120" height="40" rx="8" /><text x="290" y="50">kthreadd</text></g>
    <g class="node node--muted"><rect x="409" y="30" width="120" height="40" rx="8" /><text x="469" y="50">asleep</text></g>
    <g class="node node--ok"><rect x="598" y="30" width="141" height="40" rx="8" /><text x="668" y="50">threadfn()</text></g>
  </svg>
  <figcaption>kthreadd runs kernel_thread(), which is kernel_clone() with CLONE_VM and the kthread flag set</figcaption>
</figure>

The API, in `include/linux/kthread.h` and `kernel/kthread.c`:

| Call | What it does |
|---|---|
| `kthread_create(fn, data, "name%d", ...)` | create a stopped kernel thread; returns its `task_struct` or an `ERR_PTR` |
| `kthread_run(...)` | the same, then `wake_up_process()` |
| `kthread_run_on_cpu(fn, data, cpu, "name/%u")` | create, bind to one CPU, start |
| `kthread_should_stop()` | the thread's loop asks: has someone called `kthread_stop()` on me? |
| `kthread_stop(t)` | set the stop flag, wake the thread, wait for it to return; gives its return value |
| `kthread_park(t)` / `kthread_unpark(t)` | put a per-CPU thread aside (`P` state) and back |

A minimal driver thread:

```c
static int poller(void *data)
{
	struct my_dev *dev = data;

	while (!kthread_should_stop()) {
		my_dev_poll(dev);
		schedule_timeout_interruptible(HZ);	/* sleep about 1 s */
	}
	return 0;
}

/* start:  dev->task = kthread_run(poller, dev, "mydev/%d", dev->id); */
/* stop:   kthread_stop(dev->task); */
```

Most kernel code doesn't need its own thread: workqueues (the `kworker` threads) run short jobs on shared threads, and later Part II sections cover them. A newer kind, **user workers** (`PF_USER_WORKER`), is cloned from a user process to do kernel work for it and shows up as that process's thread: io_uring's `iou-wrk-*` threads and the vhost workers that serve virtual machines.

## Try it

glibc creates threads with `clone3()`. `xz -T2` starts worker threads to compress in parallel:

```
$ head -c 20M /dev/urandom > /tmp/r; strace -f -e trace=clone3 xz -T2 -c /tmp/r 2>&1 >/dev/null | head -1
clone3({flags=CLONE_VM|CLONE_FS|CLONE_FILES|CLONE_SIGHAND|CLONE_THREAD|CLONE_SYSVSEM|CLONE_SETTLS|CLONE_PARENT_SETTID|CLONE_CHILD_CLEARTID, child_tid=0x7f3a9c9ff990, parent_tid=0x7f3a9c9ff990, exit_signal=0, stack=0x7f3a9c1ff000, stack_size=0x7ff840, tls=0x7f3a9c9ff6c0}strace: Process 8121 attached
```

One process, several tasks. Each thread's `status` has the same `Tgid` and its own `Pid`:

```
$ ps -eLo pid,tid,nlwp,comm | awk '$3 > 3' | head -4
    PID     TID NLWP COMMAND
    812     812    4 ModemManager
    812     830    4 ModemManager
    812     834    4 ModemManager
$ grep -E '^(Tgid|Pid|Threads)' /proc/812/task/830/status
Tgid:	812
Pid:	830
Threads:	4
```

Kernel threads: children of PID 2, no command line, `Kthread: 1`:

```
$ ps -o pid,ppid,stat,cmd --ppid 2 | head -4
    PID    PPID STAT CMD
      3       2 S    [pool_workqueue_release]
      4       2 I<   [kworker/R-rcu_gp]
      5       2 I<   [kworker/R-sync_wq]
$ wc -c < /proc/2/cmdline; grep Kthread /proc/2/status
0
Kthread:	1
```

> **Key idea:** a Linux thread is a task created with `CLONE_VM | CLONE_FILES | CLONE_SIGHAND | CLONE_THREAD` and friends: same `tgid`, its own `pid`. A kernel thread is a task with no `mm` and `PF_KTHREAD`, always forked by `kthreadd` and managed with `kthread_run()` and `kthread_stop()`.
