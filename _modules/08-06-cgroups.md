---
title: "cgroups"
order: 6
level: monitoring
summary: "Control groups: put processes in a group, then measure and limit what the whole group uses."
topics: ["cgroup v2", "/sys/fs/cgroup", "cgroup.procs", "memory.max"]
takeaways:
  - "A cgroup is a group of processes whose resources the kernel limits together, via controllers like `cpu`, `memory`, `io`, `pids`."
  - "cgroup v2 is the default: one tree, one cgroup per process; `stat -fc %T /sys/fs/cgroup` printing `cgroup2fs` means v2."
  - "`/proc/self/cgroup` shows your cgroup, and the tree lives as plain directories and files under `/sys/fs/cgroup`."
  - "Read `memory.current` and `pids.current`; write `memory.max` or `pids.max` to limit, with `max` meaning no limit."
  - "Processes live only in leaf cgroups, and a child gets controllers only if the parent lists them in `cgroup.subtree_control`."
---

## What a cgroup is

`nice` only nudges the scheduler. To really **limit** what processes may use, Linux has **control groups** (cgroups): you put processes in a group, and the kernel measures and limits their resources together. For example: "these processes may use 2 GB of memory between them, no more."

Each kind of resource is handled by a **controller**:

| Controller | Controls |
|---|---|
| `cpu` | processor time |
| `memory` | RAM use |
| `io` | disk bandwidth |
| `pids` | how many processes and threads |

cgroups are a kernel feature. systemd uses them for every service and login session, which is why yours are already organized, but they don't depend on systemd. Containers are built on them too.

## Version 1 and version 2

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="In cgroups version 1 a process belongs to one cgroup per controller, for example cpu group A1 and memory group A2. In version 2 it belongs to a single cgroup A that has both the cpu and memory controllers.">
    <path class="edge" d="M122 85L198 54M122 85L198 116" />
    <path class="edge" d="M380 30V140" />
    <path class="edge" d="M522 85H558" />
    <text class="edge-label" x="185" y="16">v1: a cgroup per controller</text>
    <text class="edge-label" x="560" y="16">v2: one cgroup, all controllers</text>
    <g class="node node--proc"><rect x="10" y="65" width="110" height="40" rx="8" /><text x="65" y="85">process</text></g>
    <g class="node node--muted"><rect x="200" y="34" width="160" height="40" rx="8" /><text x="280" y="54">cpu: A1</text></g>
    <g class="node node--muted"><rect x="200" y="96" width="160" height="40" rx="8" /><text x="280" y="116">memory: A2</text></g>
    <g class="node node--proc"><rect x="410" y="65" width="110" height="40" rx="8" /><text x="465" y="85">process</text></g>
    <g class="node node--ok"><rect x="560" y="45" width="170" height="80" rx="8" /><text x="645" y="70">cgroup A</text><text x="645" y="100">cpu + memory</text></g>
  </svg>
  <figcaption>v1 spreads a process over several trees; v2 gives it one place</figcaption>
</figure>

| | v1 | v2 |
|---|---|---|
| cgroups per process | one per controller | exactly one |
| controllers | each has its own tree | all attach to the same tree |
| status | legacy | the default on every current major distribution |

v1's extra flexibility was hardly ever used and made it complicated. Recent systemd releases no longer support it, so this module covers v2. A controller can't be used by both versions at once, which matters only on old "hybrid" systems.

Check which one you have:

```
$ stat -fc %T /sys/fs/cgroup
cgroup2fs
```

`cgroup2fs` means v2 only; `tmpfs` means v1 or hybrid.

## Finding a process's cgroup

```
$ cat /proc/self/cgroup
0::/user.slice/user-1000.slice/session-2.scope
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--2"><code>0:: </code><small>v2, no controller list</small></span>
    <span class="part part--1"><code>/user.slice/user-1000.slice/session-2.scope</code><small>cgroup path</small></span>
  </div>
  <figcaption>On a v2-only system, /proc/PID/cgroup has this single line</figcaption>
</figure>

On a v1 or hybrid system you would see extra numbered lines, each naming its controllers (`6:memory:/user.slice`). The names form a tree, which systemd lays out like this:

```
/sys/fs/cgroup/
├── init.scope                  PID 1
├── system.slice/               system services
│   ├── ssh.service
│   └── cron.service
└── user.slice/                 logged-in users
    └── user-1000.slice/
        ├── session-2.scope     your login session
        └── user@1000.service/  your own services and apps
```

`systemd-cgls` prints this tree with the processes in it, and `systemd-cgtop` is a `top` that ranks cgroups instead of processes.

## Looking inside

There are no special commands: cgroups are directories and files in the **cgroup2** filesystem under `/sys/fs/cgroup`. Go to your shell's cgroup:

```
$ cd /sys/fs/cgroup/user.slice/user-1000.slice/session-2.scope
$ cat cgroup.controllers
memory pids
$ cat pids.current
4
$ cat memory.max
max
```

| File | Holds |
|---|---|
| `cgroup.procs` | PIDs of the processes in the cgroup (`cgroup.threads` lists threads) |
| `cgroup.controllers` | controllers available here |
| `cgroup.subtree_control` | controllers turned on for the child cgroups |
| `pids.current`, `pids.max` | number of tasks now, and the limit |
| `memory.current`, `memory.max` | memory used now, and the limit |
| `memory.stat` | detailed memory figures |
| `cpu.stat` | CPU time used, always present |

`max` means no limit at this level. A parent cgroup higher up the tree can still impose one.

## Changing cgroups

As root, you write to the files:

```
# echo 4120 > cgroup.procs      # move process 4120 into this cgroup
# echo 3000 > pids.max          # at most 3000 tasks in it
```

`mkdir` creates a cgroup (the kernel fills in the files) and `rmdir` removes one that has no processes left. The rules that trip people up:

- Processes live only in **leaf** cgroups: a cgroup that hands controllers to its children can't hold processes itself. The root cgroup is the exception.
- A cgroup can only have controllers its parent has.
- Children get controllers only when you list them in the parent's `cgroup.subtree_control`, for example `echo "+cpu +pids" > cgroup.subtree_control`.

> **Note:** on a systemd system, don't change cgroups behind its back. systemd (the subject of the Startup section) has its own commands for limits, such as `systemd-run` and `systemctl set-property`.

## Measuring usage

`cpu.stat` works even with no controller enabled:

```
$ cat cpu.stat
usage_usec 4617481
user_usec 2170266
system_usec 2447215
```

The numbers add up over the whole life of the cgroup, in microseconds. So you see what a service really cost, including all the short-lived child processes that have already exited. With the memory controller on, `memory.current` and `memory.stat` do the same for memory (not in the root cgroup). Every controller and rule is described in the kernel's "Control Group v2" documentation.

> **Key idea:** a cgroup is a directory under `/sys/fs/cgroup` holding a set of processes. Read its files to see what the group uses, write to them to limit it. Today that means cgroup v2: one cgroup per process.
