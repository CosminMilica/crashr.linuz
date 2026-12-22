---
title: "CPU tuning"
order: 13
level: cpus
summary: "Priorities and classes, scheduler options, governors, idle states, CPU binding, cpusets, cgroup limits, mitigations and BIOS settings."
topics: ["chrt", "cpupower", "taskset", "cpu.max"]
takeaways:
  - "Removing work is the biggest CPU win; tune after that and measure each change."
  - "`chrt` sets the class: `-b` batch, `-i` idle, `-f` real time; a real-time busy loop starves the shell."
  - "`cpupower` sets the frequency governor and can disable deep idle states that add wake-up latency."
  - "`taskset` pins, cpusets exclude others, and a tight `cpu.max` throttles a group even when CPUs idle."
  - "`mitigations=off` lets a program read memory it should never see; never on machines running untrusted code."
---

## Where the knobs are

The biggest CPU win is usually **removing work**: the profiles from the earlier modules show code that doesn't need to run at all. Tune only after that, and measure each change. The knobs sit at every layer:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Program and process</span><span class="stack-mode">user space</span></div>
    <ul><li>compiler options</li><li>nice, chrt</li><li>taskset, numactl</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Kernel</span><span class="stack-mode">kernel</span></div>
    <ul><li>scheduler options</li><li>cpusets, cgroup limits</li><li>frequency governors</li><li>idle states</li><li>boot options</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Processor firmware</span></div>
    <ul><li>turbo</li><li>SMT</li><li>power profile</li></ul>
  </div>
  <figcaption>CPU tunables from the program down to the firmware</figcaption>
</figure>

## Compiler options

How code is compiled can change its speed a lot (see [The C compiler]({{ site.baseurl }}{% link _modules/15-01-c-compiler.md %}); the Applications section covers compiler optimization):

| Option | Effect |
|---|---|
| `-O2`, `-O3` | optimization level; `-O2` is the usual default for release builds |
| `-march=native` or `-march=x86-64-v3` | use newer instructions (AVX2 and others); the binary won't run on older CPUs |
| `-flto` | link-time optimization across files |
| PGO (`-fprofile-generate`, then `-fprofile-use`) | optimize for the paths a real workload takes |
| `-fno-omit-frame-pointer` | costs around 1%, but makes every profile readable |

## Priority and scheduling class

`nice` and `renice` are covered in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}). `chrt` sets the **scheduling policy** too:

| Command | Policy | Use |
|---|---|---|
| `chrt -p 4120` | | show a process's policy and priority |
| `chrt -b 0 cmd` | `SCHED_BATCH` | CPU-bound batch work: fewer wakeup preemptions |
| `chrt -i 0 cmd` | `SCHED_IDLE` | runs only when nothing else wants the CPU |
| `chrt -f 50 cmd` | `SCHED_FIFO`, priority 50 | real time: runs until it blocks or a higher priority wakes |
| `chrt -r 50 cmd` | `SCHED_RR` | real time, round-robin among equal priorities |
| `chrt -f -p 50 4120` | | change a running process |

Programs can do the same with the `setpriority()` and `sched_setattr()` system calls.

> **Note:** a real-time thread in a busy loop starves everything below it, including your shell. By default the kernel keeps 5% of each second for normal tasks (`kernel.sched_rt_runtime_us` = 950000 of `kernel.sched_rt_period_us` = 1000000); don't remove that safety margin. Also, with autogroup enabled (`kernel.sched_autogroup_enabled`, common on desktops), `nice` only ranks processes within the same session.

## Scheduler options

Most scheduler behavior is fixed when the kernel is built. Check your kernel's choices with `grep -E 'CONFIG_(HZ|PREEMPT|NO_HZ)' /boot/config-$(uname -r)`:

| Option | Meaning |
|---|---|
| `CONFIG_HZ` | timer tick rate, usually 250 or 1000 |
| `CONFIG_NO_HZ_IDLE`, `CONFIG_NO_HZ_FULL` | stop the tick on idle CPUs, or on CPUs running a single task |
| `CONFIG_PREEMPT_NONE`, `_VOLUNTARY`, `CONFIG_PREEMPT` | how readily kernel code can be preempted: throughput versus latency |
| `CONFIG_PREEMPT_DYNAMIC` | lets you pick the model at boot with `preempt=none`, `voluntary`, `full` (or `lazy` on 6.13+) |
| `CONFIG_PREEMPT_RT` | the real-time kernel, part of mainline since 6.12 |
| `CONFIG_SCHED_AUTOGROUP` | groups tasks by session, so a big build doesn't swamp your desktop |
| `CONFIG_FAIR_GROUP_SCHED` | CPU sharing between cgroups |

At runtime there are few knobs left. Since Linux 5.13 most scheduler tunables (`sched_latency_ns`, `sched_migration_cost_ns`, `sched_nr_migrate`) moved from `sysctl` to debugfs under `/sys/kernel/debug/sched/`, and since 6.6 the EEVDF scheduler replaced the old latency settings with a single `base_slice_ns`. Treat them as debugging aids, not production settings. Still useful as sysctls:

| sysctl | Effect |
|---|---|
| `kernel.sched_schedstats` | 1 turns on extra scheduler statistics and `sched_stat_*` tracepoints |
| `kernel.sched_autogroup_enabled` | turns autogrouping on or off |
| `kernel.sched_cfs_bandwidth_slice_us` | how much quota a CPU takes at a time from a cgroup with `cpu.max` |

Linux 6.12 also added **sched_ext**: you can load a whole scheduling policy written in BPF (from the `scx` project) and unload it at runtime. `cat /sys/kernel/sched_ext/state` shows whether one is active.

## Frequency governors

The cpufreq **governor** picks the clock rate. Use `cpupower` (Ubuntu `linux-tools-common` with `linux-tools-$(uname -r)`, Debian `linux-cpupower`, Fedora and RHEL `kernel-tools`):

```
$ cpupower frequency-info
analyzing CPU 0:
  driver: intel_pstate
  hardware limits: 800 MHz - 4.80 GHz
  available cpufreq governors: performance powersave
  current policy: frequency should be within 800 MHz and 4.80 GHz.
                  The governor "powersave" may decide which speed to use
[...]
# cpupower frequency-set -g performance
```

| Governor | Behavior |
|---|---|
| `performance` | highest rate all the time |
| `powersave` | with `intel_pstate` or `amd-pstate` still dynamic, leaning toward saving energy; with other drivers, the lowest rate |
| `schedutil` | follows the scheduler's view of CPU load (default with `acpi-cpufreq` and on most ARM) |
| `ondemand`, `conservative` | older load-based governors |

With `intel_pstate` and `amd-pstate` in active mode, a second knob matters more: the **energy performance preference** in `/sys/devices/system/cpu/cpu*/cpufreq/energy_performance_preference` (`performance`, `balance_performance`, `balance_power`, `power`).

> **Note:** running every CPU at full speed all the time costs real power. Measure whether it helps your workload; if it doesn't, leave the default. In most cloud VMs there is no cpufreq at all: the host controls the clock.

## Idle states

Deep idle states (C-states) save power but take longer to wake from, which adds latency to the first request after a quiet moment:

```
$ cpupower idle-info
CPUidle driver: intel_idle
CPUidle governor: menu
Available idle states: POLL C1 C1E C6
C6:
Flags/Description: MWAIT 0x20
Latency: 133
Usage: 9128455
Duration: 182736152210
```

`Latency` is the exit latency in µs, `Usage` how often the state was entered, `Duration` the total µs spent in it.

| Command | Effect |
|---|---|
| `cpupower idle-set -d 3` | disable state number 3 |
| `cpupower idle-set -D 20` | disable all states with exit latency above 20 µs |
| `cpupower idle-set -E` | enable all states again |

Disabling deep states can lower turbo headroom too, since busy cores get more power budget when idle ones sleep deeply. Test both ways.

## CPU binding

Pinning a process to CPUs keeps its caches warm and, on NUMA systems, its memory local. The price: it can't use idle CPUs elsewhere.

| Command | Effect |
|---|---|
| `taskset -c 0-3 cmd` | start `cmd` on CPUs 0 to 3 |
| `taskset -pc 4-7 4120` | move a running process to CPUs 4 to 7 |
| `numactl --cpunodebind=0 --membind=0 cmd` | CPUs and memory of NUMA node 0 (the Memory section covers NUMA) |
| `CPUAffinity=4-7` | the same in a systemd unit |

## Exclusive CPU sets

Binding limits where *your* process runs; it doesn't keep others away. An exclusive **cpuset** does. On systemd systems, use its properties (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})):

```
# systemctl set-property db.service AllowedCPUs=8-15
# systemctl set-property system.slice AllowedCPUs=0-7
# systemctl set-property user.slice AllowedCPUs=0-7
```

Underneath, that is the cgroup v2 cpuset controller. By hand, on a system nothing else manages:

```
# echo +cpuset > /sys/fs/cgroup/cgroup.subtree_control
# mkdir /sys/fs/cgroup/db
# echo 8-15 > /sys/fs/cgroup/db/cpuset.cpus
# echo root > /sys/fs/cgroup/db/cpuset.cpus.partition    # take CPUs 8-15 for this group only
# echo 4120 > /sys/fs/cgroup/db/cgroup.procs
```

(The old cgroup v1 way was `cpuset.cpu_exclusive`.) Interrupts still land on those CPUs: `irqbalance` spreads them, and `/proc/irq/N/smp_affinity_list` pins one IRQ by hand. For the strongest isolation, the boot options `isolcpus=`, `nohz_full=` and `rcu_nocbs=` keep the kernel's own work off chosen CPUs (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})).

## Resource controls

Instead of whole CPUs, cgroups can hand out shares and limits. The cgroup v2 `cpu` controller:

| File | Meaning | systemd property |
|---|---|---|
| `cpu.weight` | relative share when CPUs are contended, 1 to 10000, default 100 | `CPUWeight=` |
| `cpu.max` | hard limit as quota and period: `50000 100000` is half a CPU | `CPUQuota=50%` |
| `cpu.stat` | usage, plus `nr_throttled` and `throttled_usec` when the limit bit | |
| `cpu.pressure` | PSI for this group only | |

> **Note:** a quota that is too tight throttles a group even when CPUs are idle. The symptom is a long tail in `runqlat` and request latency; check `nr_throttled` in `cpu.stat`. Container CPU limits, in Kubernetes for example, are this same `cpu.max`.

## Security mitigations

The kernel protects against CPU flaws such as Meltdown and Spectre, and some of those protections slow down syscalls, context switches and branches. See what is active:

```
$ grep . /sys/devices/system/cpu/vulnerabilities/*
/sys/devices/system/cpu/vulnerabilities/meltdown:Not affected
/sys/devices/system/cpu/vulnerabilities/spectre_v1:Mitigation: usercopy/swapgs barriers and __user pointer sanitization
/sys/devices/system/cpu/vulnerabilities/spectre_v2:Mitigation: Enhanced / Automatic IBRS; IBPB: conditional; RSB filling
[...]
```

The boot option `mitigations=off` turns off all optional mitigations; options such as `nopti`, `nospectre_v1` and `spectre_v2=off` turn off one each. They are listed in the kernel's `admin-guide/kernel-parameters` documentation, and you set them like any other [kernel parameter]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %}).

> **Note:** turning mitigations off lets one program read memory it should never see: other processes' data, passwords, keys, even kernel memory. Never do it on a machine that runs code you don't fully trust: shared or multi-user hosts, container or VM hosts, CI runners, anything with a web browser. Even on a dedicated machine, measure the real gain first; on recent CPUs, many flaws are fixed in hardware and the gain is small.

## Processor options

Firmware (BIOS or UEFI) settings usually default to good performance. The ones worth knowing:

| Setting | Notes |
|---|---|
| turbo boost | keep on in production. Turn it off for repeatable benchmarks: `echo 1 > /sys/devices/system/cpu/intel_pstate/no_turbo`, or `echo 0 > /sys/devices/system/cpu/cpufreq/boost` with other drivers |
| SMT (hyperthreads) | more throughput for most workloads; `nosmt` at boot or `echo off > /sys/devices/system/cpu/smt/control` turns it off for latency tests or security |
| power profile | "OS controlled" lets the governors above work; "maximum performance" locks clocks high |
| C-states | the firmware may cap the deepest idle state; see idle states above |

> **Key idea:** first remove work, then tune. Most tuning is about *where* and *when* work runs: priority and class (`chrt`), placement (`taskset`, cpusets), limits (`cpu.max`) and clock and idle states (`cpupower`). Turning off mitigations is the last resort, and only on machines that run trusted code alone.
