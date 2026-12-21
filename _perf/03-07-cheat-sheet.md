---
title: "Cheat sheet"
order: 7
level: os-internals
summary: "Section 3 on one page: kernel terms, the commands that show kernel activity, and the Linux features to know."
topics: ["cheat sheet"]
---

## OS internals on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-01-kernel-vocabulary.md %}">Kernel vocabulary</a></h3>
    <dl>
      <dt>task</dt><dd>what Linux schedules: a process, a thread or a kernel thread</dd>
      <dt>mode switch</dt><dd>user mode to kernel mode and back; every syscall</dd>
      <dt>context switch</dt><dd>another task gets the CPU</dd>
      <dt>trap</dt><dd>syscall, exception or interrupt: anything that enters the kernel</dd>
      <dt>CPU</dt><dd>one hardware thread; a processor is the whole chip</dd>
      <dt><code>ps -eLf</code></dt><dd>every task; kernel threads in <code>[brackets]</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-02-into-the-kernel.md %}">Syscalls and switches</a></h3>
    <dl>
      <dt><code>pidstat -u 1</code></dt><dd><code>%usr</code> vs <code>%system</code> per process</dd>
      <dt><code>pidstat -w 1</code></dt><dd>voluntary / involuntary context switches</dd>
      <dt><code>vmstat 1</code></dt><dd><code>cs</code>: context switches per second, system-wide</dd>
      <dt><code>syscount</code></dt><dd>syscall counts via BPF, cheap</dd>
      <dt><code>strace -c</code></dt><dd>same with ptrace, slows the target a lot</dd>
      <dt>vDSO, io_uring</dt><dd>ways to make fewer syscalls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-02-into-the-kernel.md %}">Interrupts, tick, idle</a></h3>
    <dl>
      <dt><code>/proc/interrupts</code></dt><dd>IRQs and IPIs per CPU</dd>
      <dt><code>/proc/softirqs</code></dt><dd>bottom halves per CPU</dd>
      <dt><code>mpstat -P ALL 1</code></dt><dd><code>%irq</code>, <code>%soft</code> per CPU</dd>
      <dt><code>CONFIG_HZ</code></dt><dd>tick rate, usually 250 or 1000</dd>
      <dt><code>nohz_full=</code></dt><dd>no tick on CPUs running one task</dd>
      <dt><code>cpupower idle-info</code></dt><dd>C-states and their wake-up latency</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-03-kernel-subsystems.md %}">Processes and stacks</a></h3>
    <dl>
      <dt><code>R S D Z</code></dt><dd>runnable or running, sleeping, disk wait, zombie</dd>
      <dt><code>/proc/PID/status</code></dt><dd>state, threads, context switch counts</dd>
      <dt><code>/proc/PID/stack</code></dt><dd>kernel stack of a stuck task</dd>
      <dt><code>perf record -g</code></dt><dd>sample stack traces</dd>
      <dt>stack trace</dt><dd>top line runs now; read down for its callers</dd>
      <dt>frame pointers</dt><dd>needed for reliable user stacks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-03-kernel-subsystems.md %}">Scheduler, memory, I/O</a></h3>
    <dl>
      <dt><code>chrt -p PID</code></dt><dd>scheduling policy and priority</dd>
      <dt>EEVDF</dt><dd>the normal scheduler since 6.6 (CFS before)</dd>
      <dt><code>vmstat 1</code></dt><dd><code>si</code> / <code>so</code>: swapping pages in and out</dd>
      <dt>I/O stack</dt><dd>syscall, VFS, file system, block layer, driver</dd>
      <dt><code>queue/scheduler</code></dt><dd>I/O scheduler per disk, in <code>/sys/block</code></dd>
      <dt><code>lscpu</code></dt><dd>CPU counts and NUMA nodes</dd>
      <dt><code>preempt=</code></dt><dd><code>none</code>, <code>voluntary</code> or <code>full</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-04-unix-ancestors.md %}">Unix ancestors</a></h3>
    <dl>
      <dt>Unix</dt><dd>priorities, buffer cache, swapping</dd>
      <dt>BSD</dt><dd>paging, demand paging, FFS, TCP/IP, sockets, jails</dd>
      <dt>Solaris</dt><dd>VFS, slab allocator, preemption, DTrace, Zones, ZFS</dd>
      <dt>Plan 9</dt><dd><code>rfork</code>, which became <code>clone()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}">Boot and mitigations</a></h3>
    <dl>
      <dt><code>systemd-analyze</code></dt><dd>total boot time</dd>
      <dt><code>critical-chain</code></dt><dd>the units boot really waited on</dd>
      <dt><code>blame</code></dt><dd>slowest units, parallel ones included</dd>
      <dt>KPTI</dt><dd>Meltdown fix; costs more as syscall rate grows</dd>
      <dt><code>vulnerabilities/</code></dt><dd>in <code>/sys/devices/system/cpu</code>: each flaw and its fix</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}">BPF</a></h3>
    <dl>
      <dt>verifier</dt><dd>rejects unsafe programs before they load</dd>
      <dt>maps</dt><dd>counters and histograms kept in the kernel</dd>
      <dt>events</dt><dd>kprobes, uprobes, tracepoints, USDT, perf events</dd>
      <dt><code>bpftrace -e</code></dt><dd>one-line BPF programs</dd>
      <dt><code>bpftool prog list</code></dt><dd>BPF programs loaded now</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/03-06-other-designs.md %}">Other designs</a></h3>
    <dl>
      <dt>PGO, AutoFDO</dt><dd>rebuild the kernel from a production profile</dd>
      <dt>microkernel</dt><dd>services in user space; extra IPC per I/O</dd>
      <dt>hybrid</dt><dd>hot services back in the kernel</dd>
      <dt>unikernel</dt><dd>one app, one image, no tools inside</dd>
      <dt>comparisons</dt><dd>real workload, tune each kernel, explain the gap</dd>
    </dl>
  </section>
</div>
