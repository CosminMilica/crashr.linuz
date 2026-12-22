---
title: "Into the kernel"
order: 2
level: os-internals
summary: "How work enters the kernel: system calls, mode and context switches, interrupts, the clock tick and the idle loop."
topics: ["syscalls", "interrupts", "vDSO", "NO_HZ"]
takeaways:
  - "The kernel runs on demand: on a system call or a device interrupt."
  - "In `pidstat -w`, `cswch/s` means the task blocked, `nvcswch/s` means the kernel took the CPU away."
  - "Count syscalls with `syscount` or `perf trace -s`; `strace` can slow the target many times over."
  - "Interrupt handlers are split into a quick top half and a deferred bottom half, because ISRs hold back other interrupts."
  - "An idle CPU sleeps in a C-state; deeper states save power but add wake-up latency."
---

## The kernel's place

Linux is a **monolithic kernel**: one big program in kernel mode that runs scheduling, memory, file systems, networking and drivers. Programs reach it through system calls, usually through a library like `glibc`, but not always: Go programs, for example, make system calls directly. A newer kind of code also runs inside the kernel: **BPF programs**, small checked programs that attach to kernel events.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 304" role="img" aria-label="An application calls glibc, which makes system calls. A Go program makes system calls directly. Below the system call interface, the kernel runs the scheduler, memory management, file systems, networking, drivers and BPF programs, on top of the hardware.">
    <defs><marker id="entry-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 41V74" marker-end="url(#entry-head)" />
    <path class="edge" d="M180 116V149" marker-end="url(#entry-head)" />
    <path class="edge" d="M540 41V149" marker-end="url(#entry-head)" />
    <text class="edge-label" x="584" y="100">direct</text>
    <g class="node node--proc"><rect x="80" y="1" width="200" height="40" rx="8" /><text x="180" y="21">application</text></g>
    <g class="node node--proc"><rect x="440" y="1" width="200" height="40" rx="8" /><text x="540" y="21">Go program</text></g>
    <g class="node node--muted"><rect x="80" y="76" width="200" height="40" rx="8" /><text x="180" y="96">glibc</text></g>
    <g class="node node--call"><rect x="1" y="151" width="718" height="40" rx="8" /><text x="360" y="171">system call interface</text></g>
    <g class="node node--call"><rect x="1" y="206" width="108" height="40" rx="8" /><text x="55" y="226">scheduler</text></g>
    <g class="node node--call"><rect x="123" y="206" width="108" height="40" rx="8" /><text x="177" y="226">memory</text></g>
    <g class="node node--call"><rect x="245" y="206" width="108" height="40" rx="8" /><text x="299" y="226">files</text></g>
    <g class="node node--call"><rect x="367" y="206" width="108" height="40" rx="8" /><text x="421" y="226">network</text></g>
    <g class="node node--call"><rect x="489" y="206" width="108" height="40" rx="8" /><text x="543" y="226">drivers</text></g>
    <g class="node node--ok"><rect x="611" y="206" width="108" height="40" rx="8" /><text x="665" y="226">BPF</text></g>
    <g class="node node--muted"><rect x="1" y="262" width="718" height="40" rx="8" /><text x="360" y="282">hardware: CPUs, RAM, disks, NICs</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user mode <span class="flow-key flow-key--call"></span>kernel mode</figcaption>
</figure>

The kernel mostly runs **on demand**: when a program makes a system call or a device raises an interrupt. A few kernel threads do housekeeping in the background, and they should stay cheap.

| Workload | Where its time goes |
|---|---|
| I/O-heavy (web server, proxy, database) | a large share in kernel mode (`%sys`, `%system`) |
| compute-heavy (encoding, number crunching) | almost all in user mode (`%usr`) |

```
$ pidstat -u 1 5
Average:      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
Average:       33      2211   12.00   41.00    0.00    1.00   53.00     -  nginx
Average:      999      3420   96.00    2.00    0.00    0.00   98.00     -  python3
```

A compute-bound program still depends on the kernel: the scheduler decides when it waits for a CPU and on which CPU it runs, and a CPU with warm caches or local memory can make it noticeably faster.

## Mode switches and context switches

The CPU enforces the split between modes. Privileged instructions only work in kernel mode; in user mode they raise an exception that the kernel handles. On x86 these are protection **rings**: the kernel in ring 0, programs in ring 3.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 166" role="img" aria-label="Thread A in user mode makes a system call, a mode switch, and runs in kernel mode. Its disk read blocks, so the kernel context switches to thread B. When the disk interrupt arrives, the kernel wakes thread A, which later gets a CPU again and returns to user mode.">
    <defs><marker id="entry-sw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 30H278" marker-end="url(#entry-sw-head)" />
    <path class="edge" d="M441 30H557" marker-end="url(#entry-sw-head)" />
    <path class="edge" d="M639 50V114" marker-end="url(#entry-sw-head)" />
    <path class="edge" d="M558 136H442" marker-end="url(#entry-sw-head)" />
    <path class="edge" d="M279 136H163" marker-end="url(#entry-sw-head)" />
    <text class="edge-label" x="220" y="20">syscall</text>
    <text class="edge-label" x="220" y="52">mode switch</text>
    <text class="edge-label" x="499" y="20">blocks</text>
    <text class="edge-label" x="499" y="52">context switch</text>
    <text class="edge-label" x="676" y="86">disk IRQ</text>
    <text class="edge-label" x="500" y="126">wakes A</text>
    <text class="edge-label" x="221" y="126">gets a CPU</text>
    <text class="edge-label" x="221" y="158">both switches</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">A: user</text></g>
    <g class="node node--call"><rect x="280" y="10" width="160" height="40" rx="8" /><text x="360" y="30">A: kernel</text></g>
    <g class="node node--proc"><rect x="559" y="10" width="160" height="40" rx="8" /><text x="639" y="30">B: user</text></g>
    <g class="node node--call"><rect x="559" y="116" width="160" height="40" rx="8" /><text x="639" y="136">IRQ handler</text></g>
    <g class="node node--ok"><rect x="280" y="116" width="160" height="40" rx="8" /><text x="360" y="136">A: runnable</text></g>
    <g class="node node--proc"><rect x="1" y="116" width="160" height="40" rx="8" /><text x="81" y="136">A: user</text></g>
  </svg>
  <figcaption>Every syscall is a mode switch; a blocking one also causes a context switch</figcaption>
</figure>

Both switches cost CPU cycles, and the Meltdown mitigations made them dearer (see [Linux & BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %})). Ways to skip them:

| Technique | How it avoids the kernel |
|---|---|
| **vDSO** | the kernel maps a small library into every process, so `clock_gettime()`, `gettimeofday()` and `getcpu()` run in user mode |
| **memory mappings** | `mmap()` a file and read it with plain memory loads instead of `read()` calls |
| **io_uring** | queue many I/O requests in shared ring buffers, with few or no syscalls |
| **kernel bypass** | the program drives the device itself, like DPDK for network cards |
| **kernel-mode code** | run the logic inside the kernel, today usually as BPF |

Count context switches per process. **Voluntary** ones (`cswch/s`) mean the task blocked or waited; **involuntary** ones (`nvcswch/s`) mean the kernel took the CPU away:

```
$ pidstat -w 1 5
Average:      UID       PID   cswch/s nvcswch/s  Command
Average:       33      2211   4210.00     35.00  nginx
Average:      999      3420      1.00    240.00  python3
```

nginx waits a lot (I/O); python3 is CPU-bound and keeps getting preempted. System-wide, the `cs` column of `vmstat 1` gives the total.

## System calls

There are a few hundred system calls; libraries build friendlier interfaces on top. Each one is documented in section 2 of the manual (`man 2 read`) and reports failures with an error code such as `ENOENT` (no such file).

| Syscall | What it does |
|---|---|
| `read()` / `write()` | move bytes |
| `open()` / `close()` | open and close files (`openat()` on modern systems) |
| `fork()` / `clone()` | create a process; `clone()` also creates threads |
| `execve()` | run a new program in the current process |
| `connect()` / `accept()` | make or take a network connection |
| `stat()` | fetch file metadata |
| `mmap()` | map a file or anonymous memory into the address space |
| `brk()` | grow the heap; `malloc()` calls it when the heap is full |
| `futex()` | the slow part of a user-space lock: sleeping and waking waiters |
| `ioctl()` | "everything else": device and tool-specific commands |

`ioctl()` is the odd one: one syscall, many commands. `perf`, for example, opens an event with `perf_event_open()` and then enables or disables it with `ioctl()` calls on the returned file descriptor.

Which syscalls is a process making, and how many? [strace]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}) answers that, but it can slow the target down many times over. A BPF tool costs far less:

```
# syscount-bpfcc -p 2211 -d 5
Tracing syscalls, printing top 10... Ctrl+C to quit.
SYSCALL                   COUNT
epoll_wait                41203
writev                    20614
read                      20590
close                     10298
accept4                   10291
```

`perf trace -s -p 2211` gives a similar summary. (The tool is `syscount` in the bcc tools; Debian and Ubuntu add the `-bpfcc` suffix.)

> **Note:** on x86-64 the syscall entry is the `syscall` instruction. The old `int 0x80` software interrupt only remains for 32-bit programs.

## Interrupts

An **interrupt** stops what a CPU is doing, switches to kernel mode if needed, saves the current state and runs an **interrupt service routine** (ISR).

| Kind | Caused by | Examples |
|---|---|---|
| **asynchronous** (hardware, IRQs) | a device, at any moment | disk I/O done, packet arrived, hardware error, key press |
| **trap** (synchronous) | a deliberate instruction | entering a system call |
| **exception** (synchronous) | an instruction that can't complete | divide by zero |
| **fault** (synchronous) | a memory access the MMU can't map | page fault |

Asynchronous interrupts are unrelated to whatever is running: the disk that finishes thread A's read interrupts thread B. Synchronous ones are caused by the code on the CPU.

### Top half and bottom half

ISRs must be quick: while one runs, further interrupts on that CPU are held back. So Linux drivers split the work:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 100" role="img" aria-label="A network card raises an IRQ. The top half acknowledges it quickly with interrupts off, then raises a softirq. The bottom half, the softirq, pushes the packet up to the TCP/IP stack.">
    <defs><marker id="entry-irq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 30H193" marker-end="url(#entry-irq-head)" />
    <path class="edge" d="M326 30H388" marker-end="url(#entry-irq-head)" />
    <path class="edge" d="M521 30H583" marker-end="url(#entry-irq-head)" />
    <text class="edge-label" x="162" y="20">IRQ</text>
    <text class="edge-label" x="357" y="20">raise</text>
    <text class="edge-label" x="552" y="20">push</text>
    <g class="node node--muted"><rect x="1" y="10" width="130" height="40" rx="8" /><text x="66" y="30">NIC</text></g>
    <g class="node node--call"><rect x="195" y="10" width="130" height="40" rx="8" /><text x="260" y="30">top half</text></g>
    <g class="node node--call"><rect x="390" y="10" width="130" height="40" rx="8" /><text x="455" y="30">softirq</text></g>
    <g class="node node--proc"><rect x="585" y="10" width="134" height="40" rx="8" /><text x="652" y="30">TCP/IP</text></g>
    <text class="edge-label" x="260" y="76">interrupts off</text>
    <text class="edge-label" x="455" y="76">can be deferred</text>
  </svg>
  <figcaption>The top half acknowledges the device; the bottom half does the real work</figcaption>
</figure>

| Bottom half | Runs as |
|---|---|
| **softirq** | right after the interrupt, or later in the per-CPU `ksoftirqd/N` thread when there is too much work. Networking and block I/O completion use them |
| **tasklet** | built on softirqs; being phased out in favor of BH workqueues |
| **workqueue** | `kworker` kernel threads that can sleep |
| **threaded IRQ** | a dedicated `irq/NN-name` kernel thread per interrupt |

The time from an interrupt's arrival until it is handled is the **interrupt latency**. Kernel code that holds a lock an ISR also needs must **mask** interrupts for a moment; long masked periods delay every other wakeup. The `irqsoff` Ftrace tracer measures them, on kernels built with it. **Non-maskable interrupts** (NMIs) can't be held back: the hard lockup detector (`kernel.nmi_watchdog`) uses them to catch a frozen CPU.

See which devices interrupt which CPUs:

```
$ grep -E 'CPU0|nvme0q1|ens5|LOC|RES' /proc/interrupts
            CPU0       CPU1       CPU2       CPU3
 45:     812331          0          0          0  PCI-MSIX-0000:00:04.0   0-edge  nvme0q1
 52:          0    9120454          0          0  PCI-MSIX-0000:00:05.0   1-edge  ens5-Tx-Rx-0
LOC:   48211904   47102230   45330911   46610245   Local timer interrupts
RES:    3011234    2890112    2701332    2655021   Rescheduling interrupts
```

`/proc/softirqs` has the same view for softirqs, and `mpstat -P ALL 1` shows the CPU time they take as `%irq` and `%soft`.

## The clock tick

The kernel used to run a timer interrupt, the **tick**, at a fixed rate on every CPU. It kept time, expired timers, ended time slices and updated CPU statistics. A fixed tick has two costs:

| Problem | Fix in Linux |
|---|---|
| **tick latency**: a timer waits for the next tick, up to 4 ms at 250 Hz | high-resolution timers fire exactly when due |
| **tick overhead**: each tick steals a little CPU (OS jitter) and wakes idle CPUs | `NO_HZ_IDLE` stops the tick on idle CPUs; `NO_HZ_FULL` also stops it on a CPU running a single task |

```
$ grep -E '^CONFIG_HZ=|^CONFIG_NO_HZ' /boot/config-$(uname -r)
CONFIG_NO_HZ_FULL=y
CONFIG_NO_HZ=y
CONFIG_HZ=250
```

The tick rate is a build option, usually 250 or 1000. `NO_HZ_FULL` only applies to the CPUs you list in the `nohz_full=` boot parameter (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})), a tuning for latency-sensitive work.

## Idle

When a CPU has nothing to run, the kernel runs its **idle task** (PID 0, `swapper/N`). It doesn't spin: it asks the CPU to sleep (`hlt`, `mwait`) in one of several **C-states** until the next interrupt. Deeper states save more power but take longer to wake up, which can add latency to the next request.

```
$ grep . /sys/devices/system/cpu/cpu0/cpuidle/state*/name
/sys/devices/system/cpu/cpu0/cpuidle/state0/name:POLL
/sys/devices/system/cpu/cpu0/cpuidle/state1/name:C1
/sys/devices/system/cpu/cpu0/cpuidle/state2/name:C1E
/sys/devices/system/cpu/cpu0/cpuidle/state3/name:C6
```

`cpupower idle-info` shows the same states with their exit latencies.

> **Key idea:** the kernel runs when called (syscalls) or interrupted (devices, timers). Each entry has a cost, so fast systems make fewer syscalls, keep interrupt handlers short and let idle CPUs sleep.
