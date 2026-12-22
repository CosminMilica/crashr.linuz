---
title: "Questions to ask"
order: 6
level: benchmarking
summary: "A checklist for someone else's benchmark result: general, CPU and memory, storage, and network questions."
topics: ["vendor benchmarks", "disclosure", "working set"]
takeaways:
  - "With someone else's result, first ask whether it relates to your production workload."
  - "Ask what the system cost, how long it ran, and the standard deviation and percentiles, not just the peak."
  - "Ask what the limiting factor was; if nobody knows, nobody analyzed it."
  - "For CPU and storage, ask about governor, mitigations, working set size and where data was cached."
  - "In the cloud, ask about instance type, burst credits and provisioned IOPS limits."
---

## Reading someone else's result

When a vendor, a colleague or a blog hands you a benchmark result, you usually can't analyze the run yourself. You can still ask questions until you know what was really measured, how realistic it is, and whether it repeats. A result with its details looks like this:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>1.2M IOPS</code><small>result</small></span>
    <span class="part part--plain"><code> · </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>4 KiB randread</code><small>operation</small></span>
    <span class="part part--plain"><code> · </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>QD 128</code><small>concurrency</small></span>
    <span class="part part--plain"><code> · </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>8× NVMe RAID 0</code><small>system</small></span>
    <span class="part part--plain"><code> · </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>peak, 30 s</code><small>how measured</small></span>
  </div>
  <figcaption>Without everything after the first part, the number tells you very little</figcaption>
</figure>

For industry benchmarks, many answers are in the full disclosure report.

## General

| Ask | Why it matters |
|---|---|
| Does it relate to my production workload? | otherwise nothing else matters |
| What was the system under test, and what does it cost? | a configuration nobody can buy is an upper bound, not a forecast |
| One system, or a cluster? | per-node numbers may be far lower |
| How were the benchmark clients configured? | weak clients cap the result |
| How long did it run? How many results? | short single runs hide perturbations |
| Average or peak? What are the standard deviation and percentiles? | a peak says nothing about normal behavior |
| What was the limiting factor? | if nobody knows, nobody analyzed it |
| What was the success/error ratio? | errors skew results, up or down |
| Which operation attributes, and why? | sizes, mixes and patterns must match your workload |
| Does it simulate variance, or a steady average? | bursts cause real problems |
| Was it confirmed with other tools? (show the output) | the tool may not test what it claims |
| What is the error margin? Is it reproducible? | a difference inside the margin is no difference |

## CPU and memory

| Ask | Why it matters |
|---|---|
| Which processors? Overclocked, custom cooling? | consumer tuning doesn't reach production |
| Cores or hyperthreads? Any CPUs disabled? | changes what "per CPU" means |
| How busy was the system overall? | an idle system turbo-boosts its single busy core higher |
| How much memory, of what type, in how many DIMMs and slots? | memory channels set bandwidth |
| Custom BIOS or firmware settings? Frequency governor? | `performance` vs `powersave` alone moves results |
| Kernel version and CPU vulnerability mitigations? | mitigations can cost a lot on syscall-heavy tests |

## Storage

| Ask | Why it matters |
|---|---|
| Which devices: how many, type, protocol, RAID level, cache size, write-back or write-through? | a write-back cache can hide the disks entirely |
| Which file system, how many, with what options (journaling, mount options, tuning)? | each changes the I/O path |
| What was the working set size? | it decides between cache and disk |
| How much of it was cached, and where (page cache, controller, device)? | cached results are memory speed |
| How many files were accessed? | metadata cost differs with one file vs millions |

## Network

| Ask | Why it matters |
|---|---|
| How many interfaces, of what type and speed, configured how? | bonded links raise the total ceiling, but not per connection |
| What was the topology between client and server? | hops, switches and contention |
| Which protocols and socket options? | TCP vs UDP, buffer sizes, `TCP_NODELAY` |
| Which network stack tunables were changed? | congestion control, ring sizes, offloads |

## Cloud

The book's list predates most cloud testing. When the result comes from a cloud instance, also ask:

| Ask | Why it matters |
|---|---|
| Which instance type and region? How many instances were tried? | hosts differ; one instance is one sample |
| Burstable CPU, disk or network credits? | a 30-second test may run entirely on credits |
| Were provisioned IOPS or bandwidth limits involved? | the limiter may be a quota, not hardware |

> **Key idea:** a benchmark result without its configuration, duration, distribution and limiter is a claim, not data. Ask until you could reproduce it.
