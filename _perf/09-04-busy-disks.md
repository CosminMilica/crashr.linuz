---
title: "Busy disks"
order: 4
level: disks
summary: "Why IOPS alone mean little, commands that move no data, the traps in %util and iowait, saturation, and why disk I/O doesn't match application I/O."
topics: ["%util", "aqu-sz", "iowait", "/proc/pressure/io"]
takeaways:
  - "Always say what the IOPS are: random or sequential, size, read or write, buffered or direct, and queue depth."
  - "Flush, discard and write-zeroes move no data but keep the disk busy; big discard batches and frequent flushes cause spikes."
  - "`%util` only means at least one I/O in flight, so it is honest for one HDD and misleading for SSDs, NVMe and arrays."
  - "Measure saturation by queue length (`aqu-sz`) and judge by latency (`r_await`, `w_await`), not by 100% busy."
  - "Iowait is idle CPU time while tasks wait on disk; PSI (`/proc/pressure/io`) measures the time threads are really blocked."
---

## IOPS are not equal

An IOPS number on its own says little. 5,000 sequential IOPS on an HDD can be easier work than 1,000 random ones, and flash drives rate reads and writes, small and large, very differently. Always say what the IOPS are:

| Detail | Why it matters |
|---|---|
| random or sequential | seeks on HDDs, write cost on flash |
| I/O size | 4 KB and 1 MB I/O are different jobs |
| read or write | flash writes are slower and vary more |
| buffered or direct | buffered I/O may never reach the disk |
| I/O in parallel (queue depth) | fast devices only reach their rated IOPS with many I/O in flight |

Also ask what the workload needs. Random, small I/O is **latency-sensitive**: high IOPS help. Streaming is **throughput-sensitive**: fewer, larger I/O are better. Time-based metrics (latency, utilization) compare more fairly across devices than IOPS do.

## Commands that move no data

Disks also receive commands that carry no data, and they keep the disk busy while real I/O waits:

| Command | What it does | Who sends it on Linux |
|---|---|---|
| **flush** | write the disk's cache to the media | `fsync()`, filesystem journals |
| **discard** | mark blocks unused: TRIM (ATA), UNMAP (SCSI), Deallocate (NVMe) | `fstrim` (often `fstrim.timer`), or the `discard` mount option |
| **write zeroes** | zero a range without sending the zeros | `mkfs`, `blkdiscard -z` |

Recent `iostat -x` shows discards (`d/s`) and flushes (`f/s`) next to reads and writes. Big discard batches and frequent flushes are common sources of latency spikes.

## Utilization

**Utilization** is the share of an interval the disk was busy. On Linux, `%util` in `iostat -x` counts the time the device had **at least one I/O in flight**. That is accurate for a device that serves one I/O at a time, and misleading for anything that serves many in parallel:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 222" role="img" aria-label="Over the same interval, an HDD serves one I/O after another with no gap, so it shows 100 percent utilization and is really full. An NVMe SSD with four parallel lanes always has one I/O in flight in its first lane but the other lanes are nearly empty; it also shows 100 percent utilization, yet has lots of room left.">
    <rect class="band" x="0" y="4" width="720" height="64" rx="10" />
    <rect class="band" x="0" y="80" width="720" height="118" rx="10" />
    <text class="band-label" x="16" y="36">HDD</text>
    <text class="band-label" x="16" y="139">NVMe SSD</text>
    <g class="node node--call"><rect x="150" y="21" width="70" height="30" rx="5" /></g>
    <g class="node node--call"><rect x="224" y="21" width="70" height="30" rx="5" /></g>
    <g class="node node--call"><rect x="298" y="21" width="70" height="30" rx="5" /></g>
    <g class="node node--call"><rect x="372" y="21" width="70" height="30" rx="5" /></g>
    <g class="node node--call"><rect x="446" y="21" width="70" height="30" rx="5" /></g>
    <g class="node node--call"><rect x="520" y="21" width="70" height="30" rx="5" /></g>
    <text class="edge-label" x="655" y="32">%util 100%</text>
    <text class="edge-label" x="655" y="50">really full</text>
    <path class="edge" d="M150 101H590M150 127H590M150 153H590M150 179H590" style="stroke: var(--ink-700); stroke-width: 1" />
    <g class="node node--call"><rect x="150" y="92" width="70" height="18" rx="4" /></g>
    <g class="node node--call"><rect x="224" y="92" width="70" height="18" rx="4" /></g>
    <g class="node node--call"><rect x="298" y="92" width="70" height="18" rx="4" /></g>
    <g class="node node--call"><rect x="372" y="92" width="70" height="18" rx="4" /></g>
    <g class="node node--call"><rect x="446" y="92" width="70" height="18" rx="4" /></g>
    <g class="node node--call"><rect x="520" y="92" width="70" height="18" rx="4" /></g>
    <g class="node node--call"><rect x="260" y="118" width="70" height="18" rx="4" /></g>
    <g class="node node--call"><rect x="470" y="144" width="70" height="18" rx="4" /></g>
    <text class="edge-label" x="655" y="132">%util 100%</text>
    <text class="edge-label" x="655" y="150">mostly idle</text>
    <text class="edge-label" x="370" y="214">time →</text>
  </svg>
  <figcaption>%util only says "something was in flight", not "the device was full"</figcaption>
</figure>

| Case | What `%util` hides |
|---|---|
| SSD, NVMe | many I/O in parallel: 100% can mean a fraction of capacity. The `sysstat` manual itself says so |
| virtual disk over several disks (RAID, array, cloud volume) | 100% can mean one disk busy while the others idle |
| write-back cache in front | writes complete at once, so the device looks idle while the disks behind it work |
| controller housekeeping | a RAID rebuild or patrol read keeps disks busy with no I/O the OS can see |
| long interval | a 10-second burst of write flushing hides inside a 60-second average |

For a single HDD, `%util` is honest, and problems start well before 100%: with one server, queueing delay climbs steeply from around 60% busy. For everything else, judge by latency (`r_await`, `w_await`) and queue length. Either way, check whether the application actually waits on that I/O before blaming the disk. For software RAID and LVM, the OS still sees the member disks: look at those too.

## Saturation

**Saturation** is work queued beyond what the device can serve. Measure it as the average number of I/O queued and in flight: `aqu-sz` in `iostat -x`. A disk at 100% busy can have no queue at all or a long one; the queue tells you how much it hurts.

> **Note:** a disk 50% busy over an interval may have been 100% busy for half of it, with I/O queueing the whole time. Any interval average can hide this. When you need to know exactly what happened, trace the individual I/O.

## I/O wait

**I/O wait** (`wa` in `vmstat` and `top`, `%iowait` in `mpstat`) is time a CPU was **idle** while some task was blocked on disk I/O. It splits idle time into "nothing to do" and "waiting for the disk". It is one of the most misread metrics:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 196" role="img" aria-label="Before: an application thread is blocked on disk I/O and the CPU is idle, so iowait is high. After a CPU-hungry process is added: the thread is still blocked on the same disk I/O, but the CPU now runs the hog, so iowait drops to zero.">
    <rect class="band" x="0" y="4" width="720" height="88" rx="10" />
    <rect class="band" x="0" y="104" width="720" height="88" rx="10" />
    <text class="band-label" x="16" y="48">Before</text>
    <text class="band-label" x="16" y="148">Hog added</text>
    <g class="node node--call"><rect x="150" y="14" width="410" height="30" rx="6" /><text x="355" y="29">app: blocked on disk</text></g>
    <g class="node node--muted"><rect x="150" y="52" width="410" height="30" rx="6" /><text x="355" y="67">CPU: idle</text></g>
    <g class="node node--call"><rect x="150" y="114" width="410" height="30" rx="6" /><text x="355" y="129">app: blocked on disk</text></g>
    <g class="node node--proc"><rect x="150" y="152" width="410" height="30" rx="6" /><text x="355" y="167">CPU: runs the hog</text></g>
    <text class="edge-label" x="640" y="52">iowait high</text>
    <text class="edge-label" x="640" y="152">iowait 0%</text>
  </svg>
  <figcaption>The disk and the waiting application are the same in both rows; only the CPU changed</figcaption>
</figure>

The reverse also happens: upgrade to a more CPU-efficient version of an application and iowait goes **up**, though the disks are unchanged. Still, high iowait reliably flags one case: disks busy, CPUs idle.

What you really want is the time **threads** spend blocked on disk I/O, whatever the CPUs are doing:

| Scope | Where |
|---|---|
| system | **PSI** (pressure stall information, kernel 4.20+): `/proc/pressure/io` |
| cgroup | `io.pressure` in the cgroup's directory (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})) |
| per process | `pidstat -d`: the `iodelay` column (needs delay accounting enabled) |

```
$ cat /proc/pressure/io
some avg10=14.20 avg60=9.85 avg300=4.11 total=812730441
full avg10=11.02 avg60=7.40 avg300=3.06 total=640118227
```

`some` is the share of time at least one task was stalled on I/O; `full` is the share when all non-idle tasks were stalled at once. Here, over the last 10 seconds, everything was stuck on I/O 11% of the time.

## Synchronous or asynchronous

A slow disk only hurts if someone is waiting for it. Often nobody is:

| Mechanism | Why the application doesn't wait |
|---|---|
| write-back caching | `write()` returns once data is in the page cache; the disk write happens later |
| read-ahead, prefetch | the kernel reads the next blocks before they are asked for |
| I/O worker threads | the app hands I/O to a background thread and keeps serving requests |
| async APIs | `io_uring` (kernel 5.1+) or Linux AIO: submit now, collect completions later |

So high disk latency is a lead, not a verdict: confirm that the application's request path blocks on it.

## Disk I/O versus application I/O

The I/O the disk sees is the end result of many kernel layers, so its rate and size rarely match what the application issued:

| Reason | Effect on disk I/O |
|---|---|
| filesystem | adds metadata and journal writes, reads ahead, absorbs reads in its cache, delays and combines writes |
| memory pressure | paging and swapping add I/O the application never asked for |
| block layer, drivers | merge neighboring I/O, split large ones, round sizes up |
| RAID | writes mirror copies and parity, may verify reads |

> **Key idea:** IOPS need context, `%util` is only trustworthy for a device that does one thing at a time, and iowait depends on what the CPUs are doing. Judge disks by latency and queue length, and judge their impact by how long application threads are blocked on them.
