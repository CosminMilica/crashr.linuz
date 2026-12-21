---
title: "Cheat sheet"
order: 14
level: disks
summary: "Section 9 on one page: disk terms, HDD and flash, the block stack, methods, tools, experiments and tuning."
topics: ["cheat sheet"]
---

## Disks on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-01-disk-vocabulary.md %}">Vocabulary</a></h3>
    <dl>
      <dt>I/O</dt><dd>direction, address and size</dd>
      <dt>Sector</dt><dd>logical vs physical size (512 / 4096)</dd>
      <dt><code>lsblk -d -o NAME,SIZE,LOG-SEC,PHY-SEC,ROTA</code></dt><dd>sizes and disk type</dd>
      <dt>Virtual disk</dt><dd>looks like one disk, may be many or none</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-03-io-time.md %}">I/O time</a></h3>
    <dl>
      <dt>Wait time</dt><dd>queued in the kernel</dd>
      <dt>Service time</dt><dd>on the device</dd>
      <dt>Request time</dt><dd>wait + service: what the app feels</dd>
      <dt>Pattern</dt><dd>random or sequential, read/write mix, I/O size</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-04-busy-disks.md %}">Busy disks</a></h3>
    <dl>
      <dt>IOPS</dt><dd>meaningless without size and pattern</dd>
      <dt><code>%util</code></dt><dd>busy time; 100% on NVMe ≠ saturated</dd>
      <dt>Saturation</dt><dd>queue length, <code>aqu-sz</code></dd>
      <dt>iowait</dt><dd>idle CPU with I/O pending; unreliable</dd>
      <dt>Disk vs app I/O</dt><dd>caches, read-ahead and metadata change both</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-05-spinning-and-flash.md %}">Spinning & flash</a></h3>
    <dl>
      <dt>HDD</dt><dd>seek + rotation + transfer; slow random I/O</dd>
      <dt>SSD</dt><dd>fast reads; writes need erase of big blocks</dd>
      <dt>FTL</dt><dd>maps logical blocks to flash pages</dd>
      <dt>Write amplification</dt><dd>garbage collection rewrites data; TRIM helps</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-06-interfaces-and-arrays.md %}">Interfaces & arrays</a></h3>
    <dl>
      <dt>SATA / SAS</dt><dd>one queue, controller in between</dd>
      <dt>NVMe</dt><dd>PCIe, many deep queues</dd>
      <dt>RAID</dt><dd>striping and parity hide disks from the OS</dd>
      <dt>Arrays, network storage</dt><dd>the OS sees latency, not the cause</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-07-linux-block-stack.md %}">Block stack</a></h3>
    <dl>
      <dt>Path</dt><dd>VFS → filesystem → page cache → block layer → driver</dd>
      <dt><code>O_DIRECT</code></dt><dd>skips the page cache</dd>
      <dt>Merging</dt><dd>adjacent I/O joined before issue</dd>
      <dt>blk-mq</dt><dd>per-CPU and per-hardware queues</dd>
      <dt>Schedulers</dt><dd><code>none</code>, <code>mq-deadline</code>, <code>bfq</code>, <code>kyber</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-08-disk-methods.md %}">Methods</a></h3>
    <dl>
      <dt>USE</dt><dd>per disk and per controller</dd>
      <dt>Workload</dt><dd>rate, size, read/write ratio, pattern</dd>
      <dt>Latency analysis</dt><dd>follow slow I/O down the stack</dd>
      <dt>Sizing</dt><dd>plan for a target utilization, not the maximum</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-09-iostat-and-friends.md %}">iostat & friends</a></h3>
    <dl>
      <dt><code>iostat -xz 1</code></dt><dd><code>r_await</code>, <code>w_await</code>, <code>aqu-sz</code>, <code>%util</code></dd>
      <dt><code>sar -d -p</code></dt><dd>disk history with device names</dd>
      <dt><code>/proc/pressure/io</code></dt><dd>PSI: are tasks stalled on I/O?</dd>
      <dt><code>pidstat -d 1</code></dt><dd>I/O per process; <code>iodelay</code> needs delay accounting</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-10-disk-tracing.md %}">Tracing</a></h3>
    <dl>
      <dt><code>biolatency</code></dt><dd>latency histogram</dd>
      <dt><code>biosnoop</code></dt><dd>every I/O with its latency</dd>
      <dt><code>biotop</code>, <code>biostacks</code></dt><dd>who issues I/O, and why</dd>
      <dt><code>blktrace</code> + <code>btt</code></dt><dd>Q, G, I, D, C events; D2C, Q2C</dd>
      <dt><code>smartctl</code>, <code>nvme smart-log</code></dt><dd>inside the drive</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-11-seeing-disk-io.md %}">Visualizations</a></h3>
    <dl>
      <dt>Line graph</dt><dd>trends; hides outliers</dd>
      <dt>Scatter plot</dt><dd>each I/O as a dot</dd>
      <dt>Latency heat map</dt><dd>distribution over time</dd>
      <dt>Offset heat map</dt><dd>where on the disk I/O lands</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-12-disk-experiments.md %}">Experiments</a></h3>
    <dl>
      <dt><code>fio</code></dt><dd>the standard: <code>--direct=1</code>, iodepth, percentiles</dd>
      <dt><code>ioping</code></dt><dd>light latency test, safe in production</dd>
      <dt><code>hdparm -T</code></dt><dd>measures the buffer cache, not the disk</dd>
      <dt>Little's law</dt><dd>in flight = IOPS × latency</dd>
      <dt>Replay</dt><dd>fio <code>read_iolog</code> from blktrace</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/09-13-disk-tuning.md %}">Tuning</a></h3>
    <dl>
      <dt><code>/sys/block/DEV/queue/scheduler</code></dt><dd><code>none</code> for NVMe, <code>mq-deadline</code>/<code>bfq</code> for HDDs</dd>
      <dt><code>read_ahead_kb</code></dt><dd>bigger for streaming reads</dd>
      <dt><code>ionice -c 3</code></dt><dd>idle class; only bfq / mq-deadline enforce it</dd>
      <dt><code>io.max</code>, <code>io.weight</code></dt><dd>cgroup v2 limits and shares</dd>
      <dt>Write cache</dt><dd>needs a battery or flash backup</dd>
    </dl>
  </section>
</div>
