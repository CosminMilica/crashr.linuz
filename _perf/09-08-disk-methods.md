---
title: "Disk methods"
order: 8
level: disks
summary: "USE for disks and controllers, workload characterization, latency by layer, micro-benchmarks and sizing a storage system."
topics: ["USE method", "workload", "latency analysis", "scaling"]
takeaways:
  - "Check errors first, because RAID and mirrors keep working on a failing disk, just slowly."
  - "Linux reports statistics per disk, not per controller; add up disks per controller, and a flat total hints at a controller limit."
  - "Characterize the load by IOPS, throughput, I/O size, read/write ratio and random versus sequential."
  - "Measure latency at each layer; the layer where it jumps is where the time comes from."
  - "Size storage for a target utilization like 50%, not the disk's maximum, and remember a mirror doubles writes."
---

## Which method, in which order

Ten methods apply to disks. You rarely need all of them; this order finds most problems fastest:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 160" role="img" aria-label="The suggested order for disk analysis: one, the USE method; two, performance monitoring; three, workload characterization; four, latency analysis; then five, micro-benchmarking; six, static tuning; and seven, event tracing.">
    <defs><marker id="diskmeth-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M168 30H189" marker-end="url(#diskmeth-head)" />
    <path class="edge" d="M358 30H379" marker-end="url(#diskmeth-head)" />
    <path class="edge" d="M548 30H569" marker-end="url(#diskmeth-head)" />
    <path class="edge" d="M654 52V80H84V108" marker-end="url(#diskmeth-head)" />
    <path class="edge" d="M168 130H189" marker-end="url(#diskmeth-head)" />
    <path class="edge" d="M358 130H379" marker-end="url(#diskmeth-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="166" height="40" rx="8" /><text x="84" y="30">1 USE</text></g>
    <g class="node node--proc"><rect x="191" y="10" width="166" height="40" rx="8" /><text x="274" y="30">2 monitoring</text></g>
    <g class="node node--proc"><rect x="381" y="10" width="166" height="40" rx="8" /><text x="464" y="30">3 workload</text></g>
    <g class="node node--proc"><rect x="571" y="10" width="166" height="40" rx="8" /><text x="654" y="30">4 latency</text></g>
    <g class="node node--call"><rect x="1" y="110" width="166" height="40" rx="8" /><text x="84" y="130">5 micro-bench</text></g>
    <g class="node node--muted"><rect x="191" y="110" width="166" height="40" rx="8" /><text x="274" y="130">6 static</text></g>
    <g class="node node--proc"><rect x="381" y="110" width="166" height="40" rx="8" /><text x="464" y="130">7 tracing</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>observe <span class="flow-key flow-key--call"></span>experiment; grey: read the configuration</figcaption>
</figure>

The tools for each step are in the next modules. The **tools method** (run the usual tools, read their key columns) is a quick start, but it only finds what those tools happen to show:

| Tool | Look for |
|---|---|
| `iostat -xz 1` | busy disks (`%util` over ~60%), high `r_await` / `w_await`, unusual IOPS |
| `biotop`, `iotop` | which process issues the I/O |
| `biolatency` | the latency distribution: several modes, outliers (say, over 100 ms) |
| `biosnoop` | individual I/O |
| perf, bcc, bpftrace | the user and kernel stacks that caused the I/O |
| vendor tools | controller and drive internals |

## USE for disks and controllers

Check **errors first**: redundant setups (RAID, mirrors) keep working with a failing disk, just more slowly, so errors go unnoticed.

| | Disk device | Controller and transport |
|---|---|---|
| **Utilization** | time the device was busy: `%util` | throughput and IOPS compared with the controller's (or bus's) maximum |
| **Saturation** | I/O waiting in a queue: `aqu-sz`, `/proc/pressure/io` | I/O waiting because the controller is at its limit |
| **Errors** | `dmesg`, SMART data, `nvme smart-log`, `/sys/block/sdX/device/ioerr_cnt` | controller event logs (vendor tool) |

- **Virtual disks** (RAID volumes, cloud volumes, LVM) report a `%util` that says little about the physical disks behind them. A volume at 100% may still accept more work.
- Linux reports statistics **per disk, not per controller**. With one controller, add up the disks. With several, group the disks by controller first.
- Controllers rarely are the bottleneck. A hint that one is: total throughput or IOPS always flattens at the same value, whatever the workload.

## Monitoring

Two metrics, **per disk**, cover most of it:

- **Utilization:** 100% for several seconds is very likely a problem. Depending on the disk, even 60% can hurt, because queueing grows fast as a resource gets busier.
- **Response time:** the average per interval, better also the maximum or a percentile, best the full distribution (a histogram or heat map).

Per-disk matters: an average over all disks hides one slow or overloaded disk. If I/O limits are set with cgroups, collect when they throttle too: the limit, not the disk, may be the bottleneck. Add IOPS and throughput to plan capacity.

## Workload characterization

Describe the load, not the performance, with five attributes:

| Attribute | Example question |
|---|---|
| I/O rate (IOPS) | how many operations per second? |
| throughput | how many bytes per second? |
| I/O size | 4 KiB database pages, or 1 MiB streams? |
| read/write ratio | mostly reads, mostly writes? |
| random vs sequential | jumping around, or streaming through? |

Put together, a description reads like this:

> The data disk serves about 1,200 random reads per second of 16 KiB (19 MB/s, 90% reads). Every 30 seconds a checkpoint adds a 3-second burst of 64 KiB sequential writes at up to 9,000 IOPS and 560 MB/s.

Loads change from second to second (write flushes come in bursts), so record maximums as well as averages. More questions worth asking:

- **Who and why:** which processes, users, files? Which kernel code path issued the I/O?
- **Where:** how balanced is it across disks, controllers and buses?
- **What else:** errors? Non-data commands (flush, discard, TRIM)? How much is synchronous, with an application waiting on it?
- **Results:** how busy and how saturated is each disk, what are the average and maximum latency, are there outliers, are resource controls active?

**Event tracing** answers all of this per I/O (device, type, offset, size, issue and completion times, process), but costs overhead at high I/O rates. Never write the trace to the disk you trace: the trace's own writes pollute it.

## Latency analysis

Measure the latency of the same I/O at each layer of the stack. The layer where it appears is where it comes from:

<figure class="flow" style="--w: 750px">
  <svg viewBox="0 0 750 230" role="img" aria-label="Latency of two slow I/O measured at four layers. I/O A takes 58 milliseconds at the application, 57 at the file system, 56 at the block layer and 55 at the device, so the time comes from the device. I/O B takes 52 milliseconds at the application and 51 at the file system, but only 3 at the block layer and 3 at the device, so its time is added in the file system.">
    <text class="edge-label" x="300" y="16">I/O A</text>
    <text class="edge-label" x="590" y="16">I/O B</text>
    <g class="node node--muted"><rect x="1" y="30" width="160" height="40" rx="8" /><text x="81" y="50">application</text></g>
    <g class="node node--muted"><rect x="1" y="80" width="160" height="40" rx="8" /><text x="81" y="100">file system</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="160" height="40" rx="8" /><text x="81" y="150">block layer</text></g>
    <g class="node node--muted"><rect x="1" y="180" width="160" height="40" rx="8" /><text x="81" y="200">device</text></g>
    <g class="node node--call"><rect x="190" y="36" width="203" height="28" rx="4" /></g>
    <g class="node node--call"><rect x="190" y="86" width="200" height="28" rx="4" /></g>
    <g class="node node--call"><rect x="190" y="136" width="196" height="28" rx="4" /></g>
    <g class="node node--call"><rect x="190" y="186" width="193" height="28" rx="4" /></g>
    <text class="edge-label" x="422" y="55">58 ms</text>
    <text class="edge-label" x="419" y="105">57 ms</text>
    <text class="edge-label" x="415" y="155">56 ms</text>
    <text class="edge-label" x="412" y="205">55 ms</text>
    <g class="node node--call"><rect x="480" y="36" width="182" height="28" rx="4" /></g>
    <g class="node node--call"><rect x="480" y="86" width="179" height="28" rx="4" /></g>
    <g class="node node--ok"><rect x="480" y="136" width="11" height="28" rx="3" /></g>
    <g class="node node--ok"><rect x="480" y="186" width="11" height="28" rx="3" /></g>
    <text class="edge-label" x="691" y="55">52 ms</text>
    <text class="edge-label" x="688" y="105">51 ms</text>
    <text class="edge-label" x="518" y="155">3 ms</text>
    <text class="edge-label" x="518" y="205">3 ms</text>
  </svg>
  <figcaption>A is slow all the way down: blame the device. B gains its time in the file system</figcaption>
</figure>

- If the latency at the disk matches the latency the application sees, the disk is the cause: focus there.
- If not, like I/O B, look at the layer where the time jumps (file system locks, queueing, extra metadata reads).
- Layers can **split or merge** I/O: one file system read may become several disk I/O, or none. Count and size differ between layers.

Per-interval averages hide this. Use distributions (histograms, heat maps) or per-I/O traces to follow outliers through the stack.

## Static tuning

Check the configuration before you measure anything. A slow storage system is often a fast one set up for a different job.

| Area | Questions |
|---|---|
| disks | how many, which type (HDD, SMR, SATA SSD, NVMe), which size, which firmware? |
| controllers | how many, which interface, which PCIe slot and link width, how many disks each, which firmware? |
| RAID | which level, stripe width, write-back cache, battery or flash backup and its health? |
| paths | is multipathing set up? |
| OS | driver version, known bugs, I/O scheduler, cgroup I/O limits? |
| memory | how much RAM, how much of it is page cache? |

Drivers and firmware have performance bugs too; vendor updates fix them.

## Cache tuning

Caches exist at every layer: application, page cache, controller, and on the drive. Find out which exist, check they are on and working, measure how well (hit rate), then tune the workload to the cache and the cache to the workload. The file systems section covers the page cache.

## Resource controls

Linux can limit or share disk I/O between groups of processes with **cgroups**: fixed IOPS or bandwidth limits, or proportional weights. See [Disk tuning]({{ site.baseurl }}{% link _perf/09-13-disk-tuning.md %}) and, for the basics, [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}).

## Micro-benchmarking

Test the **device** (for example `/dev/nvme0n1` with direct I/O), not a file system: you want to skip caching, buffering, splitting and merging. Vary one factor at a time:

| Factor | Range |
|---|---|
| direction | read or write |
| pattern | random or sequential |
| offset range | the whole disk, or a narrow range (catches the on-disk cache) |
| I/O size | 4 KiB (the smallest on most current disks) to 1 MiB |
| concurrency | I/O in flight (queue depth), number of threads |
| devices | one disk, or many at once to find controller and bus limits |

| To find | Workload |
|---|---|
| maximum throughput | sequential reads of 128 KiB to 1 MiB |
| maximum IOPS | 4 KiB reads at a fixed offset (served from the disk cache) |
| maximum random IOPS | 4 KiB reads at random offsets |
| latency profile | sequential reads at 4, 8, 16 KiB... and random reads over the whole disk, the start only, the end only |
| controller limits | the same tests on one disk, then two, then more, until the total stops growing |

Repeat for writes, on a disk you can wipe.

## Scaling

Tuning stops at the device's limits. Past them, add hardware:

1. Set the target: IOPS and throughput. For a running system, scale today's numbers by the expected growth in users. A cache that does not grow with them sends a larger share to disk.
2. Count the disks, including RAID overhead (a mirror doubles writes). Size each disk for a **target utilization**, say 50%, not its maximum, or queueing starts on day one.
3. Count the controllers.
4. Check the buses and links (SAS, PCIe, network for remote storage).
5. Count the CPU cost per I/O and the CPUs it needs.

Example: you need 60,000 random 4 KiB reads per second, and one SSD measured 80,000 at acceptable latency. At a 50% target each SSD gives 40,000, so you need 2. Were they 60,000 writes to a mirror, every write would land on both disks of a pair, and you would need twice as many.

Use micro-benchmarks for each disk's real limits, and workload characterization for the I/O sizes and patterns that matter.

> **Key idea:** start with USE per disk and per controller, describe the workload by rate, size, ratio and pattern, and follow slow I/O down the stack to the layer where its time appears. Size storage for a target utilization, never for the disk's maximum.
