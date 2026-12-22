---
title: "Family tree"
order: 4
level: processes
summary: "Parents, children and siblings as linked lists in task_struct, the three roots of the tree, and who adopts orphans."
topics: ["real_parent", "list_head", "init_task", "PR_SET_CHILD_SUBREAPER"]
takeaways:
  - "The tree has three kernel-made roots: PID 0 `swapper` (idle), PID 1 init, and PID 2 `kthreadd`, parent of every kernel thread."
  - "`children` and `sibling` are `list_head` links embedded in `task_struct`, and `container_of()` turns a link back into its task."
  - "Walk the tree only under `rcu_read_lock()` or `tasklist_lock`, because tasks can exit while you look."
  - "Orphans go to another thread of the process, then the nearest child subreaper, then the namespace's PID 1."
  - "A PID 1 that never calls `wait()` fills up with zombies, and if a namespace's PID 1 exits, everything left in it is killed."
---

## One tree, three roots

Every process has exactly one parent and zero or more children; children of the same parent are **siblings**. The kernel builds the whole tree from three tasks it creates itself at boot:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 300" role="img" aria-label="PID 0, the idle task swapper, is the parent of PID 1, systemd, and PID 2, kthreadd. systemd's children include sshd and journald; sshd leads to bash. kthreadd's children are the kernel threads, such as kworker and ksoftirqd.">
    <defs><marker id="proc-tree-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M330 50L232 88" marker-end="url(#proc-tree-head)" />
    <path class="edge" d="M410 50L508 88" marker-end="url(#proc-tree-head)" />
    <path class="edge" d="M150 130L102 168" marker-end="url(#proc-tree-head)" />
    <path class="edge" d="M190 130L238 168" marker-end="url(#proc-tree-head)" />
    <path class="edge" d="M550 130L502 168" marker-end="url(#proc-tree-head)" />
    <path class="edge" d="M590 130L638 168" marker-end="url(#proc-tree-head)" />
    <path class="edge" d="M85 210V248" marker-end="url(#proc-tree-head)" />
    <g class="node node--call"><rect x="270" y="10" width="200" height="40" rx="8" /><text x="370" y="30">0 swapper</text></g>
    <g class="node node--proc"><rect x="90" y="90" width="160" height="40" rx="8" /><text x="170" y="110">1 systemd</text></g>
    <g class="node node--call"><rect x="490" y="90" width="160" height="40" rx="8" /><text x="570" y="110">2 kthreadd</text></g>
    <g class="node node--proc"><rect x="10" y="170" width="150" height="40" rx="8" /><text x="85" y="190">sshd</text></g>
    <g class="node node--proc"><rect x="180" y="170" width="150" height="40" rx="8" /><text x="255" y="190">journald</text></g>
    <g class="node node--call"><rect x="410" y="170" width="160" height="40" rx="8" /><text x="490" y="190">kworker/0:1</text></g>
    <g class="node node--call"><rect x="580" y="170" width="159" height="40" rx="8" /><text x="659" y="190">ksoftirqd/0</text></g>
    <g class="node node--proc"><rect x="10" y="250" width="150" height="40" rx="8" /><text x="85" y="270">bash</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user processes <span class="flow-key flow-key--call"></span>kernel tasks</figcaption>
</figure>

| PID | Task | Where it comes from |
|---|---|---|
| 0 | `swapper`, the idle task | `init_task`, a static `task_struct` in `init/init_task.c`; every CPU gets its own idle task, all with PID 0 |
| 1 | init (usually systemd) | the first task `rest_init()` creates (`init/main.c`); it runs `kernel_init()`, which finally `execve()`s `/sbin/init` |
| 2 | `kthreadd` | created right after PID 1; parent of every other kernel thread (see [Threads & kthreads]({{ site.baseurl }}{% link _modules/20-06-threads-and-kthreads.md %})) |

PIDs 1 and 2 both show `PPID 0`. Part I followed the same path from user space in [Kernel startup]({{ site.baseurl }}{% link _modules/05-02-kernel-startup.md %}) and [Meet init]({{ site.baseurl }}{% link _modules/06-01-meet-init.md %}).

## Links in task_struct

| Field | Points to |
|---|---|
| `real_parent` | the process that created this one (or the one that adopted it) |
| `parent` | who gets `SIGCHLD` and `wait4()` reports. Same as `real_parent`, except while a debugger traces this task |
| `children` | head of the list of this task's children |
| `sibling` | this task's own link in its parent's `children` list |
| `group_leader` | the main thread of this task's process |
| `ptraced`, `ptrace_entry` | the tasks this one traces, kept on a separate list so a debugger's exit doesn't have to search every process |

`children` and `sibling` are both `struct list_head`, the kernel's generic doubly linked list from `include/linux/list.h`. The trick is that the link sits *inside* the structure it links, so one `task_struct` can be on many lists at once:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 130" role="img" aria-label="The parent's children field links to child A's sibling field, which links to child B's sibling, then child C's sibling, and back to the parent's children field, forming a circle.">
    <defs><marker id="proc-list-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H208" marker-end="url(#proc-list-head)" />
    <path class="edge" d="M361 40H398" marker-end="url(#proc-list-head)" />
    <path class="edge" d="M551 40H588" marker-end="url(#proc-list-head)" />
    <path class="edge" d="M664 60V105H86V62" marker-end="url(#proc-list-head)" />
    <text class="edge-label" x="375" y="98">next pointers form a circle</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">parent.children</text></g>
    <g class="node node--muted"><rect x="210" y="20" width="151" height="40" rx="8" /><text x="285" y="40">A.sibling</text></g>
    <g class="node node--muted"><rect x="400" y="20" width="151" height="40" rx="8" /><text x="475" y="40">B.sibling</text></g>
    <g class="node node--muted"><rect x="590" y="20" width="149" height="40" rx="8" /><text x="664" y="40">C.sibling</text></g>
  </svg>
  <figcaption>A parent's children list; each link also has a prev pointer, not drawn</figcaption>
</figure>

To get from a link back to the task that contains it, the kernel uses `container_of(ptr, type, member)`: subtract the member's offset from the pointer, and you have the start of the struct. `list_entry()` and `list_for_each_entry()` are built on it:

```c
/* print current's children, then climb to the top (locking left out) */
struct task_struct *child, *t;

list_for_each_entry(child, &current->children, sibling)
	pr_info("child %d %s\n", child->pid, child->comm);

for (t = current; t != &init_task; t = t->real_parent)
	;	/* t is now init_task, PID 0 */
```

Real code must hold `rcu_read_lock()` (and read `real_parent` with `rcu_dereference()`) or `tasklist_lock`, because tasks can exit while you walk. `walk_process_tree()` in `kernel/fork.c` walks a whole subtree for you.

## Orphans and who adopts them

When a process exits before its children, they need a new parent, or nobody would ever reap them and they would stay zombies forever. The book: the children go to another thread of the same process, otherwise to init. Today there is a step in between. `forget_original_parent()` in `kernel/exit.c` asks `find_new_reaper()`, which tries in order:

1. another live thread of the dying process (the thread group keeps its children);
2. the nearest ancestor that marked itself a **child subreaper** with `prctl(PR_SET_CHILD_SUBREAPER, 1)`, searched only inside the same PID namespace;
3. the PID namespace's `child_reaper`: PID 1 of that namespace, which is the container's init inside a container.

Subreapers let a service manager keep track of everything a service started, even daemons that double-fork to detach: `systemd --user` is one, and so are some container runtimes. Every child that was asked to with `prctl(PR_SET_PDEATHSIG, sig)` also gets a signal when its parent dies.

Then whoever adopted the orphans must reap them. A PID 1 that never calls `wait()` fills up with zombies, the classic container problem from [Containers]({{ site.baseurl }}{% link _modules/17-02-containers.md %}). If PID 1 of a namespace exits, the kernel kills every process left in that namespace (`zap_pid_ns_processes()`); if the system's own PID 1 dies, the kernel panics with "Attempted to kill init!".

## Try it

The tree with PIDs (threads are in braces):

```
$ pstree -p | head -4
systemd(1)-+-ModemManager(812)-+-{ModemManager}(830)
           |                   `-{ModemManager}(834)
           |-sshd(901)---sshd(4702)---sshd(4710)---bash(4711)---pstree(5520)
           |-systemd-journal(388)
```

The roots and their parents, straight from `task_struct`:

```
$ ps -o pid,ppid,comm -p 1,2,$$
    PID    PPID COMMAND
      1       0 systemd
      2       0 kthreadd
   4711    4710 bash
```

Make an orphan: a shell starts `sleep` in the background and exits at once. Over SSH the new parent is PID 1; in a desktop terminal it is usually your `systemd --user`, a subreaper:

```
$ sh -c 'sleep 30 &'; ps -o pid,ppid,stat,comm -C sleep
    PID    PPID STAT COMMAND
   5544       1 S    sleep
```

> **Key idea:** the process tree is built from `real_parent` pointers and `children`/`sibling` lists, rooted in PID 0 (`init_task`), with PID 1 for user space and PID 2 for kernel threads. Orphans go to another thread, then the nearest subreaper, then the namespace's PID 1.
