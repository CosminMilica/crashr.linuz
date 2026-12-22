---
title: "blk-mq"
order: 4
level: block-io
summary: "The multi-queue block layer: from submit_bio() through per-CPU software queues and hardware queues to the driver's queue_rq(), with tags, plugging and polling."
topics: ["blk-mq", "struct request", "tags", "NVMe"]
takeaways:
  - "The old one-queue-one-lock block layer broke on NVMe; blk-mq replaced it and is the only path today."
  - "Each CPU has a software staging queue (`blk_mq_ctx`) mapped onto the device's hardware queues (`blk_mq_hw_ctx`)."
  - "A SATA disk has one hardware queue; an NVMe drive can have one per CPU."
  - "Each `struct request` gets a tag from a per-queue pool; no free tag means the caller sleeps, bounded by `nr_requests`."
  - "Dispatch ends in the driver's `queue_rq()`; fast devices can use polling instead of interrupts."
---

## The whole stack

A `read()` on a file that isn't cached takes this road. Everything above the bio is the filesystem's business; everything from the bio down is the **block layer**:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 520" role="img" aria-label="The I/O stack from top to bottom: a process calls read or write, the VFS, the page cache, the filesystem, then the bio is built and submit_bio is called. The blk-mq layer has per-CPU software queues, which feed hardware queues, which call the driver's queue_rq. The driver talks to the device, and the completion interrupt travels back up to bio_endio.">
    <defs><marker id="bio-stack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="740" height="60" rx="10" />
    <rect class="band" x="0" y="80" width="740" height="200" rx="10" />
    <rect class="band" x="0" y="300" width="740" height="220" rx="10" />
    <text class="band-label" x="14" y="16">user space</text>
    <text class="band-label" x="14" y="96">above the block layer</text>
    <text class="band-label" x="14" y="316">block layer and below</text>
    <path class="edge" d="M370 50V108" marker-end="url(#bio-stack-head)" />
    <path class="edge" d="M370 142V168" marker-end="url(#bio-stack-head)" />
    <path class="edge" d="M370 202V228" marker-end="url(#bio-stack-head)" />
    <path class="edge" d="M370 262V338" marker-end="url(#bio-stack-head)" />
    <path class="edge" d="M370 378V398" marker-end="url(#bio-stack-head)" />
    <path class="edge" d="M370 438V458" marker-end="url(#bio-stack-head)" />
    <path class="edge" d="M500 478H520" marker-end="url(#bio-stack-head)" />
    <text class="edge-label" x="440" y="310">bio</text>
    <text class="edge-label" x="440" y="326">submit_bio()</text>
    <g class="node node--proc"><rect x="220" y="20" width="300" height="30" rx="8" /><text x="370" y="35">read() / write()</text></g>
    <g class="node node--call"><rect x="220" y="110" width="300" height="32" rx="8" /><text x="370" y="126">VFS and page cache</text></g>
    <g class="node node--call"><rect x="220" y="170" width="300" height="32" rx="8" /><text x="370" y="186">filesystem (iomap)</text></g>
    <g class="node node--call"><rect x="220" y="230" width="300" height="32" rx="8" /><text x="370" y="246">builds bios</text></g>
    <g class="node node--ok"><rect x="220" y="340" width="300" height="38" rx="8" /><text x="370" y="359">software queues, one per CPU</text></g>
    <g class="node node--ok"><rect x="220" y="400" width="300" height="38" rx="8" /><text x="370" y="419">hardware queues</text></g>
    <g class="node node--call"><rect x="220" y="460" width="280" height="38" rx="8" /><text x="360" y="479">driver: queue_rq()</text></g>
    <g class="node node--muted"><rect x="522" y="460" width="150" height="38" rx="8" /><text x="597" y="479">device</text></g>
  </svg>
  <figcaption>The completion interrupt walks back up the same road to <code>bio_endio()</code></figcaption>
</figure>

For the performance view of the same stack, see [The Linux block stack]({{ site.baseurl }}{% link _perf/09-07-linux-block-stack.md %}).

## Why one queue stopped working

The book's block layer had **one request queue per device**, protected by one lock. A bio was merged into a request there, the request was sorted and handed to the driver. That was fine for a disk that does a few hundred operations a second. An NVMe drive does a million: the single lock and the cache lines bouncing between CPUs became the bottleneck, before the hardware was.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="Left, the old design: four CPUs all feed one request queue with one lock, which feeds one driver. Right, blk-mq: four CPUs each feed their own software queue, and the software queues feed two hardware queues, each of which feeds the driver.">
    <defs><marker id="bio-mqold-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="14">old: one queue, one lock</text>
    <text class="edge-label" x="540" y="14">blk-mq: queues per CPU and per device</text>
    <path class="edge" d="M67 50C90 50 92 105 112 105" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M67 100C90 100 92 118 112 118" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M67 150C90 150 92 132 112 132" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M67 200C90 200 92 145 112 145" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M253 125H274" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M410 50H440" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M410 100H440" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M410 150H440" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M410 200H440" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M580 50C610 50 610 75 640 75" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M580 100C610 100 610 75 640 75" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M580 150C610 150 610 175 640 175" marker-end="url(#bio-mqold-head)" />
    <path class="edge" d="M580 200C610 200 610 175 640 175" marker-end="url(#bio-mqold-head)" />
    <g class="node node--proc"><rect x="1" y="35" width="66" height="30" rx="8" /><text x="34" y="50">CPU 0</text></g>
    <g class="node node--proc"><rect x="1" y="85" width="66" height="30" rx="8" /><text x="34" y="100">CPU 1</text></g>
    <g class="node node--proc"><rect x="1" y="135" width="66" height="30" rx="8" /><text x="34" y="150">CPU 2</text></g>
    <g class="node node--proc"><rect x="1" y="185" width="66" height="30" rx="8" /><text x="34" y="200">CPU 3</text></g>
    <g class="node node--muted"><rect x="113" y="100" width="140" height="50" rx="8" /><text x="183" y="125">request queue</text></g>
    <g class="node node--muted"><rect x="276" y="100" width="70" height="50" rx="8" /><text x="311" y="125">driver</text></g>
    <g class="node node--proc"><rect x="360" y="35" width="50" height="30" rx="8" /><text x="385" y="50">C0</text></g>
    <g class="node node--proc"><rect x="360" y="85" width="50" height="30" rx="8" /><text x="385" y="100">C1</text></g>
    <g class="node node--proc"><rect x="360" y="135" width="50" height="30" rx="8" /><text x="385" y="150">C2</text></g>
    <g class="node node--proc"><rect x="360" y="185" width="50" height="30" rx="8" /><text x="385" y="200">C3</text></g>
    <g class="node node--ok"><rect x="442" y="35" width="138" height="30" rx="8" /><text x="511" y="50">sw queue 0</text></g>
    <g class="node node--ok"><rect x="442" y="85" width="138" height="30" rx="8" /><text x="511" y="100">sw queue 1</text></g>
    <g class="node node--ok"><rect x="442" y="135" width="138" height="30" rx="8" /><text x="511" y="150">sw queue 2</text></g>
    <g class="node node--ok"><rect x="442" y="185" width="138" height="30" rx="8" /><text x="511" y="200">sw queue 3</text></g>
    <g class="node node--call"><rect x="642" y="55" width="97" height="40" rx="8" /><text x="690" y="75">hw queue 0</text></g>
    <g class="node node--call"><rect x="642" y="155" width="97" height="40" rx="8" /><text x="690" y="175">hw queue 1</text></g>
  </svg>
  <figcaption>No shared lock on the common path; each CPU stages its own I/O</figcaption>
</figure>

The fix is **blk-mq** (`block/blk-mq.c`, `include/linux/blk-mq.h`, `Documentation/block/blk-mq.rst`). It is now the only path. The old single-queue code and all its schedulers are gone (next lesson).

## Two levels of queues

| Level | Structure | What it is |
|---|---|---|
| **software staging queue** | `struct blk_mq_ctx` (`block/blk-mq.h`) | one per CPU; a lock and a list of requests, so CPUs don't fight |
| **hardware dispatch queue** | `struct blk_mq_hw_ctx` | one per hardware queue the device offers; holds requests ready for the driver, plus a `dispatch` list for ones the device refused |

The mapping CPU to hardware queue is made at setup (`block/blk-mq-cpumap.c`) so that each hardware queue serves a group of nearby CPUs. A device with 64 queues and 64 CPUs gets one queue per CPU. A SATA disk has one queue: all CPUs map to it, and only the software queues remain separate.

Both are visible: `/sys/block/<dev>/mq/<n>/` is one hardware queue, with `cpu_list` and `nr_tags`.

## From submit_bio to the driver

`submit_bio()` leads to `blk_mq_submit_bio()`. In short:

1. **Merge.** Try to attach the bio to a request this task already holds in its plug, or one in the queue. Success: done, no new request.
2. **Get a tag and a request.** `struct request` (`include/linux/blk-mq.h`) comes from a pool preallocated per queue; its `tag` is a small integer that is also what the device uses to identify the command. No free tag: the caller sleeps (the queue is full; that's `nr_requests`).
3. **Plug or send.** Inside a plug (`blk_start_plug()` / `blk_finish_plug()`, held by the caller) the request waits in a task-private list, so related I/Os leave together. Outside one, or when the plug is flushed, the request goes on.
4. **Insert.** With no scheduler, the request goes straight to the hardware queue and is issued at once. With a scheduler it goes to the scheduler's queues instead, and the scheduler later chooses what to dispatch.
5. **Dispatch.** `blk_mq_dispatch_rq_list()` calls the driver's `queue_rq()` (field of `struct blk_mq_ops`). If the device is full, the request waits on `hctx->dispatch` and the queue is re-run when the device frees up.

```c
/* a block driver's side, simplified (struct blk_mq_ops) */
static blk_status_t my_queue_rq(struct blk_mq_hw_ctx *hctx,
                                const struct blk_mq_queue_data *bd)
{
    struct request *rq = bd->rq;
    blk_mq_start_request(rq);        /* start the timeout clock */
    send_to_hardware(rq, rq->tag);   /* tag identifies the command */
    return BLK_STS_OK;               /* BLK_STS_RESOURCE: try again later */
}
```

A real example: `nvme_queue_rq()` in `drivers/nvme/host/pci.c` writes a command into an NVMe submission queue and rings a doorbell. The drive replies in a completion queue and raises an interrupt; the handler finds the request by tag and ends it, which calls `bio_endio()` on the bios.

## Polling

Interrupts cost. For very fast devices, a caller can ask to **poll** for the completion instead: `io_uring` with `IORING_SETUP_IOPOLL` does this, and the NVMe driver can reserve separate poll queues (`HCTX_TYPE_POLL`). The `bi_cookie` in the bio says which queue to poll.

## Try it

A real NVMe drive has many hardware queues, a virtio or SATA disk often one. This virtual disk (on a 14-CPU VM) has one, and every CPU's software queue (the `cpuN` directories) feeds it:

```
$ ls /sys/block/vda/mq/ /sys/block/vda/mq/0
/sys/block/vda/mq/:
0

/sys/block/vda/mq/0:
cpu0  cpu1  cpu10  cpu11  cpu12  cpu13  cpu2  ...  cpu9  cpu_list  nr_reserved_tags  nr_tags
$ cat /sys/block/vda/mq/0/cpu_list /sys/block/vda/mq/0/nr_tags
0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13
256
```

On an NVMe drive `ls /sys/block/nvme0n1/mq/` lists one directory per hardware queue, each with its own `cpu_list`.

Watch requests leave the block layer for the driver, by type:

```
$ sudo bpftrace -e 'tracepoint:block:block_rq_issue { @[args->rwbs] = count(); }'
Attaching 1 probe...
^C
@[FF]: 2
@[W]: 17
@[WS]: 40
```

To follow single requests through their lifecycle (insert, issue, complete), use `blktrace` or `biolatency` as in [Disk tracing]({{ site.baseurl }}{% link _perf/09-10-disk-tracing.md %}); both need root and a real disk, so in a container you only see the virtual one.

> **Key idea:** blk-mq gives every CPU its own software queue and maps them onto the device's hardware queues, so I/O flows to the driver's `queue_rq()` without a shared lock; a tag per request ties it to the command the hardware is running.
