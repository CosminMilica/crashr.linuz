---
title: "Your tool kit"
order: 1
level: observability
summary: "Which tools cover which part of the system, checking configuration at rest, and the crisis tools to install before you need them."
topics: ["crisis tools", "static tuning", "sysstat", "bpftrace"]
takeaways:
  - "Four multi-tools reach almost everywhere: `perf`, Ftrace, BCC and bpftrace."
  - "Check static configuration first: a surprising share of problems are one wrong setting."
  - "Install crisis tools like `sysstat`, `perf` and `bpfcc-tools` in every base image before the fire."
  - "Tools also need kernel options, frame pointers or debuginfo; test each once on a real server, not at 3 a.m."
---

## One tool per part, plus a few multi-tools

Most observability tools look at one resource: `mpstat` at CPUs, `iostat` at disks, `ss` at sockets. Later sections take them resource by resource. Four tools reach almost everywhere and come back in every section:

| Multi-tool | Best at |
|---|---|
| `perf` | CPU profiles, hardware counters, tracing any event |
| Ftrace | following kernel code paths, with nothing extra to install |
| BCC | ready-made BPF tools (`execsnoop`, `biolatency`, `tcplife`, ...) |
| bpftrace | your own one-liners and short BPF programs |

## Static tools: the system at rest

Some problems aren't about load at all. A disk mounted with the wrong options, a NIC stuck at 1 Gbit/s, a CPU governor set to `powersave`: the system is simply set up wrong. **Static performance tools** read configuration and hardware facts while nothing special is happening.

| Look at | Commands |
|---|---|
| CPUs | `lscpu`, `cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_governor` |
| Memory and NUMA | `free -h`, `numactl --hardware` |
| Disks and filesystems | `lsblk`, `mount`, `df -h`, `cat /sys/block/nvme0n1/queue/scheduler` |
| Network | `ip addr`, `ethtool eth0`, `ip route` |
| Kernel | `uname -r`, `sysctl -a`, `dmesg` |
| Devices | `lspci`, `lsusb` |

> **Note:** check the configuration first. A surprising share of "performance problems" turn out to be one wrong setting.

## Crisis tools

When production is on fire you don't want to discover that `iostat` isn't installed. Installing it then is slow (the box is struggling) and may need approval. Put the tools on every server, and in every base image, ahead of time.

A minimal install often has only `procps` and `util-linux`. Package names for Ubuntu and Debian:

| Package | Gives you |
|---|---|
| `procps` | `ps`, `top`, `vmstat`, `free`, `uptime` |
| `util-linux` | `dmesg`, `lsblk`, `lscpu` |
| `sysstat` | `iostat`, `mpstat`, `pidstat`, `sar` |
| `iproute2` | `ip`, `ss`, `nstat`, `tc` |
| `numactl` | `numastat` |
| `tcpdump` | `tcpdump` |
| `linux-tools-common`, `linux-tools-$(uname -r)` | `perf`, `turbostat` (Debian: `linux-perf`) |
| `bpfcc-tools` | the BCC tools, named `execsnoop-bpfcc`, `biolatency-bpfcc`, ... |
| `bpftrace` | `bpftrace` and its bundled tools |
| `perf-tools-unstable` | Ftrace-based tools: `iosnoop`, `funccount`, `kprobe` |
| `trace-cmd` | a front end for Ftrace |
| `nicstat`, `ethtool` | network interface statistics and settings |
| `msr-tools`, `cpuid` | read CPU model-specific registers and features |

```
$ sudo apt install sysstat iproute2 numactl tcpdump linux-tools-common \
    linux-tools-$(uname -r) bpfcc-tools bpftrace trace-cmd nicstat ethtool msr-tools cpuid
```

On Fedora and RHEL the names differ a little (`perf`, `bcc-tools`, `procps-ng`), and BCC tools live in `/usr/share/bcc/tools/` without the suffix.

For containers, keep a **debug image** with every tool in it and run it privileged on the host when needed (for Kubernetes, `kubectl debug node/NAME`). It can join the namespaces of the container you are looking at.

## Packages are not enough

Tools also need the kernel and the software under them to cooperate. Do these once, then test:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 84" role="img" aria-label="Four steps before a crisis: install the tool packages, make sure the kernel has BPF and Ftrace enabled, make stacks walkable with frame pointers or debug info, and test each tool.">
    <defs><marker id="kit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 30H198" marker-end="url(#kit-head)" />
    <path class="edge" d="M360 30H398" marker-end="url(#kit-head)" />
    <path class="edge" d="M560 30H598" marker-end="url(#kit-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="158" height="40" rx="8" /><text x="80" y="30">install</text></g>
    <g class="node node--call"><rect x="200" y="10" width="158" height="40" rx="8" /><text x="279" y="30">kernel</text></g>
    <g class="node node--proc"><rect x="400" y="10" width="158" height="40" rx="8" /><text x="479" y="30">stacks</text></g>
    <g class="node node--ok"><rect x="600" y="10" width="158" height="40" rx="8" /><text x="679" y="30">test</text></g>
    <text class="edge-label" x="80" y="74">packages above</text>
    <text class="edge-label" x="279" y="74">BPF, FTRACE, BTF</text>
    <text class="edge-label" x="479" y="74">frame pointers</text>
    <text class="edge-label" x="679" y="74">every tool, now</text>
  </svg>
  <figcaption>Get ready before the crisis, not during it</figcaption>
</figure>

| Step | What to check |
|---|---|
| Kernel options | `CONFIG_BPF_SYSCALL`, `CONFIG_FTRACE`, `CONFIG_DEBUG_INFO_BTF`. Distribution kernels have them; custom kernels may not |
| Stack walking | profilers need frame pointers (`-fno-omit-frame-pointer`, default on Fedora 38+ and Ubuntu 24.04+) or debuginfo packages for DWARF unwinding |
| Testing | run each tool once on a real server. Fix the ones that fail now, not at 3 a.m. |

> **Key idea:** check the configuration with static tools first, and have the crisis tools installed, enabled and tested on every system before anything goes wrong.
