---
title: "Cheat sheet"
order: 7
level: observability
summary: "Section 4 on one page: tool kit, tool types, kernel counters, event sources, sar and tracers."
topics: ["cheat sheet"]
---

## Observability on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/04-01-tool-kit.md %}">Your tool kit</a></h3>
    <dl>
      <dt>static tools</dt><dd>check config at rest: <code>lscpu</code>, <code>lsblk</code>, <code>ethtool</code>, <code>sysctl -a</code></dd>
      <dt><code>sysstat</code></dt><dd><code>iostat</code>, <code>mpstat</code>, <code>pidstat</code>, <code>sar</code></dd>
      <dt><code>iproute2</code></dt><dd><code>ip</code>, <code>ss</code>, <code>nstat</code></dd>
      <dt><code>linux-tools-*</code></dt><dd><code>perf</code>, <code>turbostat</code></dd>
      <dt><code>bpfcc-tools</code></dt><dd>BCC tools, <code>*-bpfcc</code> on Ubuntu</dd>
      <dt>before a crisis</dt><dd>install, enable BPF, frame pointers, test</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/04-02-tool-types.md %}">Tool types</a></h3>
    <dl>
      <dt>counters</dt><dd>always on, almost free: <code>vmstat</code>, <code>ps</code></dd>
      <dt>profiling</dt><dd>samples at a set rate: <code>perf record -F 99</code></dd>
      <dt>tracing</dt><dd>every event, costs per event: <code>strace</code>, bpftrace</dd>
      <dt>monitoring</dt><dd>records counters over time: <code>sar</code>, Prometheus</dd>
      <dt><code>vmstat 1 3</code></dt><dd>interval, count; skip the first line</dd>
      <dt>99 Hz</dt><dd>avoids sampling in step with the workload</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/04-03-kernel-counters.md %}">Kernel counters</a></h3>
    <dl>
      <dt><code>/proc/PID/</code></dt><dd><code>stat</code>, <code>status</code>, <code>io</code>, <code>schedstat</code>, <code>fd/</code></dd>
      <dt><code>/proc/</code></dt><dd><code>stat</code>, <code>meminfo</code>, <code>vmstat</code>, <code>pressure/</code></dd>
      <dt><code>/sys/</code></dt><dd>CPU caches, disk queues, NIC counters, cgroups</dd>
      <dt>delay accounting</dt><dd>waits for CPU, I/O, swap; <code>kernel.task_delayacct=1</code></dd>
      <dt>netlink</dt><dd>binary sockets: <code>ss</code>, <code>ip</code>, <code>iotop</code></dd>
      <dt><code>strace -e openat</code></dt><dd>see which files a tool reads</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/04-04-event-sources.md %}">Event sources</a></h3>
    <dl>
      <dt>tracepoints</dt><dd>kernel, static, stable: <code>t:block:block_rq_issue</code></dd>
      <dt>kprobes</dt><dd>kernel, dynamic, any function: <code>kprobe:vfs_read</code></dd>
      <dt>uprobes</dt><dd>user, dynamic; ~10x a kprobe's cost</dd>
      <dt>USDT</dt><dd>user, static: <code>usdt:PATH:libc:setjmp</code></dd>
      <dt>PMCs</dt><dd>CPU hardware counters: <code>perf stat</code>, IPC</dd>
      <dt><code>bpftrace -l</code></dt><dd>list probes</dd>
      <dt>tracefs</dt><dd><code>/sys/kernel/tracing</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/04-05-sar.md %}">sar</a></h3>
    <dl>
      <dt><code>sar</code></dt><dd>today's CPU history</dd>
      <dt><code>sar -n DEV 1 5</code></dt><dd>live: 1 s interval, 5 reports</dd>
      <dt><code>-u -q -r -d -n</code></dt><dd>CPU, run queue, memory, disks, network</dd>
      <dt><code>-f saDD -s -e</code></dt><dd>another day, a time window</dd>
      <dt><code>SADC_OPTIONS</code></dt><dd><code>"-S XALL"</code> to collect everything</dd>
      <dt><code>sadf -j / -d / -g</code></dt><dd>JSON, CSV, SVG</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/04-06-tracers-and-trust.md %}">Tracers &amp; trust</a></h3>
    <dl>
      <dt><code>perf</code></dt><dd>CPU profiles, PMCs</dd>
      <dt>Ftrace</dt><dd>kernel code paths, no install</dd>
      <dt>BCC / bpftrace</dt><dd>ready-made tools / one-liners</dd>
      <dt>cost × rate</dt><dd>&lt;10k events/s fine, &gt;100k measure it</dd>
      <dt><code>strace</code></dt><dd>ptrace: slow, avoid in production</dd>
      <dt>verify</dt><dd>cross-check tools, apply a known load</dd>
    </dl>
  </section>
</div>
