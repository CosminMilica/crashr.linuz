---
title: "Exit & reaping"
order: 7
level: processes
summary: "What do_exit() tears down, why zombies exist, how wait4() and release_task() finish the job, and pidfds as a safe handle on a process."
topics: ["do_exit()", "zombie", "release_task()", "pidfd"]
takeaways:
  - "Every exit path ends in `do_exit()`, which frees the address space, files and namespaces, re-parents children and leaves a zombie."
  - "A zombie keeps only `task_struct`, `signal_struct` and the PID; it can't be killed, so fix the parent that doesn't call `wait()`."
  - "`wait4()` and `waitid()` read the status and call `release_task()`, which frees the rest after an RCU grace period."
  - "A parent that sets `SIGCHLD` to `SIG_IGN` gets no zombies, and non-leader threads are reaped automatically."
  - "PIDs get reused, so hold a process with a pidfd: `pidfd_open()` or `CLONE_PIDFD`, then signal, `poll()` or reap it."
---

## How a process ends

Every way out ends in the same function, `do_exit()` in `kernel/exit.c`, which each thread runs for itself:

| Cause | Path |
|---|---|
| `main()` returns, or the program calls `exit()` | the C library calls `exit_group(status)` → `do_group_exit()` |
| a fatal signal: `SIGKILL`, or `SIGSEGV` with no handler | the signal code calls `do_group_exit()` |
| one thread calls the raw `exit` system call | `do_exit()` for that thread only |
| the kernel oopses while running a task | `make_task_dead()` → `do_exit()` |

`do_group_exit()` sends `SIGKILL` to the other threads and calls `do_exit()`; each of them does the same when it sees the signal.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 180" role="img" aria-label="exit_group leads to do_exit, then exit_notify, and the task becomes a zombie. When the parent calls wait4, release_task runs and the task is freed. If nobody will wait, exit_notify goes straight to release_task.">
    <defs><marker id="proc-exit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H198" marker-end="url(#proc-exit-head)" />
    <path class="edge" d="M340 40H388" marker-end="url(#proc-exit-head)" />
    <path class="edge" d="M550 40H598" marker-end="url(#proc-exit-head)" />
    <path class="edge" d="M669 60V150H552" marker-end="url(#proc-exit-head)" />
    <path class="edge" d="M470 60V128" marker-end="url(#proc-exit-head)" />
    <path class="edge" d="M390 150H342" marker-end="url(#proc-exit-head)" />
    <text class="edge-label" x="608" y="142">parent waits</text>
    <text class="edge-label" x="420" y="98">autoreap</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">exit_group()</text></g>
    <g class="node node--call"><rect x="200" y="20" width="140" height="40" rx="8" /><text x="270" y="40">do_exit()</text></g>
    <g class="node node--call"><rect x="390" y="20" width="160" height="40" rx="8" /><text x="470" y="40">exit_notify()</text></g>
    <g class="node node--muted"><rect x="600" y="20" width="139" height="40" rx="8" /><text x="669" y="40">Z zombie</text></g>
    <g class="node node--call"><rect x="390" y="130" width="160" height="40" rx="8" /><text x="470" y="150">release_task()</text></g>
    <g class="node node--ok"><rect x="200" y="130" width="140" height="40" rx="8" /><text x="270" y="150">freed</text></g>
  </svg>
  <figcaption>Dying and being freed are two separate steps, with the zombie in between</figcaption>
</figure>

## do_exit() step by step

In the current tree, simplified:

| Step | Call | What it does |
|---|---|---|
| 1 | `exit_signals()` | set `PF_EXITING`: no new signals are routed to this thread |
| 2 | `atomic_dec_and_test(&signal->live)` | am I the last thread? (`group_dead`). If the last thread of PID 1 dies, panic |
| 3 | `posixtimer_exit()`, `tsk->exit_code = code` | stop POSIX timers, keep the status for the parent |
| 4 | `exit_mm()` | drop the address space; it is freed if nobody else uses it. A waiting `vfork()` parent wakes up here |
| 5 | `exit_sem()`, `exit_shm()`, `exit_files()`, `exit_fs()`, `exit_nsproxy_namespaces()` | drop IPC state, files, directories, namespaces; each is freed at refcount zero |
| 6 | `exit_task_work()` | run work queued for this task, such as the final close of files |
| 7 | `exit_notify()` | give the children to a new parent (see [Family tree]({{ site.baseurl }}{% link _modules/20-04-family-tree.md %})), set `exit_state = EXIT_ZOMBIE`, send the parent `SIGCHLD` |
| 8 | `do_task_dead()` | set `TASK_DEAD` and call the scheduler one last time. Never returns |

Two things changed since the book. Timers are no longer one `del_timer_sync()` call: each kind (POSIX timers, CPU timers) cleans up on its own. And the kernel stack doesn't wait for the parent anymore: once the task has switched away for good, `finish_task_switch()` on the next task sees `TASK_DEAD` and frees the stack with `put_task_stack()`. That works because `thread_info` moved into `task_struct` (see [task_struct]({{ site.baseurl }}{% link _modules/20-02-task-struct.md %})).

## Zombies

After `do_exit()`, what's left of the task is small:

| Kept | Why |
|---|---|
| `task_struct` | the slot in the process tree and in the PID table |
| `signal_struct` | exit status, and the CPU times and resource usage the parent will receive |
| `struct pid` | the PID stays taken, so it can't be reused while someone may still ask about it |

That is a **zombie** (`Z`, `<defunct>` in `ps`). It holds no memory, files or stack, and can't be killed: it is already dead. The fix is always the parent: make it call `wait()`, or end it so a reaper adopts the zombies.

Some tasks skip the zombie stage (**autoreap**: `exit_notify()` sets `EXIT_DEAD` and calls `release_task()` at once): children of a parent that set `SIGCHLD` to `SIG_IGN` or used `SA_NOCLDWAIT` (`do_notify_parent()`, `kernel/signal.c`), and non-leader threads, which nobody waits for. A leader that exits before its threads stays a zombie, and its parent hears about it only when the last thread is gone.

## Waiting and releasing

`wait()`, `waitpid()` and `wait3()` are C library wrappers around two system calls:

| Call | Selects children by | Extra |
|---|---|---|
| `wait4(pid, &status, options, &rusage)` | PID, process group, or any (`-1`) | resource usage of the child |
| `waitid(idtype, id, &info, options)` | `P_PID`, `P_PGID`, `P_ALL`, `P_PIDFD` | a full `siginfo`; `WNOWAIT` peeks without reaping |

Both end in `do_wait()`, which scans the `children` and `ptraced` lists of every thread in the caller's group. If no child has changed state and `WNOHANG` wasn't given, the caller sleeps on `signal->wait_chldexit` until an `exit_notify()` wakes it. For a zombie, `wait_task_zombie()` adds its times to the parent's "children" totals (what `time` reports), copies out the status and calls `release_task()`:

1. `__exit_signal()` folds the task's counters into its process's totals, and `__unhash_process()` takes it off the task list, the thread list and the PID table.
2. If this was the last thread of a group whose leader is already a zombie, notify the leader's parent now.
3. `proc_flush_pid()` removes its `/proc` entries.
4. `put_task_struct_rcu_user()` drops the last references. The `task_struct` itself is freed only after an RCU grace period, so code that walks the task list without a lock never touches freed memory.

## pidfd: holding a process

PIDs get reused: a manager reads a PID, the process dies, a new one gets the number, and the `kill()` hits the wrong process. A **pidfd** is a file descriptor for one exact process (its `struct pid`) that can never point to another:

| Call | What it does |
|---|---|
| `pidfd_open(pid, 0)` | get a pidfd for an existing process (`kernel/pid.c`) |
| `clone(CLONE_PIDFD)`, `clone3()` with `.pidfd` | get one at birth, with no window for a race |
| `pidfd_send_signal(fd, sig, NULL, 0)` | signal exactly that process |
| `poll()` / `epoll` on the pidfd | becomes readable when the process exits |
| `waitid(P_PIDFD, fd, &info, WEXITED)` | reap it, if it is your child |
| `pidfd_getfd(fd, targetfd, 0)` | copy a file descriptor out of that process (needs ptrace rights) |
| `ioctl(fd, PIDFD_GET_INFO, ...)` | ask for its PID, credentials, cgroup and, after exit, the exit status |

None of this is in the book. Today pidfds are files in their own small file system, **pidfs** (`fs/pidfs.c`), with a unique inode per process; `PIDFD_THREAD` makes one for a single thread. systemd tracks its services with pidfds, and the newest kernels add `clone3()` flags `CLONE_AUTOREAP` (never a zombie) and `CLONE_PIDFD_AUTOKILL` (killed when its pidfd closes).

## Try it

Make a zombie on purpose: the subshell starts `sleep 1` in the background, then `exec`s a `sleep 30` that never calls `wait()`:

```
$ (sleep 1 & exec sleep 30) &
[1] 9010
$ sleep 2; ps -o pid,ppid,stat,cmd --ppid 9010
    PID    PPID STAT CMD
   9011    9010 Z    [sleep] <defunct>
$ grep -E '^(State|VmSize)' /proc/9011/status
State:	Z (zombie)
```

No `VmSize` line: the zombie has no memory left. When `sleep 30` ends, the zombie is adopted and reaped at once.

`SIGCHLD` and `wait4()` in action:

```
$ strace -e trace=wait4,exit_group bash -c 'sleep 0.1 & wait'
wait4(-1, [{WIFEXITED(s) && WEXITSTATUS(s) == 0}], 0, NULL) = 9102
--- SIGCHLD {si_signo=SIGCHLD, si_code=CLD_EXITED, si_pid=9102, si_uid=1000, si_status=0, si_utime=0, si_stime=0} ---
wait4(-1, 0x7ffd61f2a5c0, WNOHANG, NULL) = -1 ECHILD (No child processes)
exit_group(0)                           = ?
+++ exited with 0 +++
```

A pidfd from Python: fork a child that exits with 7, open a pidfd for it and reap it with `waitid(P_PIDFD)`:

```
$ python3 -c 'import os; p = os.fork() or os._exit(7); fd = os.pidfd_open(p); print(p, fd, os.waitid(os.P_PIDFD, fd, os.WEXITED))'
9150 3 posix.waitid_result(si_pid=9150, si_uid=1000, si_signo=17, si_status=7, si_code=1)
```

> **Key idea:** `do_exit()` frees almost everything and leaves a zombie that holds only the exit status; the parent's `wait4()`/`waitid()` reads it and `release_task()` frees the rest. Use pidfds, not PIDs, to hold on to a process safely.
