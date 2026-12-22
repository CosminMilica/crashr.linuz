---
title: "GFP flags"
order: 5
level: memory
summary: "The gfp_t argument of every allocation: what GFP_KERNEL, GFP_ATOMIC, GFP_NOWAIT and friends allow, the modifiers, and the scoped NOIO/NOFS API."
topics: ["GFP_KERNEL", "GFP_ATOMIC", "__GFP_NOFAIL", "memalloc_nofs_save()"]
takeaways:
  - "GFP flags say which memory you want and whether the allocation may sleep and reclaim."
  - "`GFP_KERNEL` is the default in process context; `GFP_ATOMIC` or `GFP_NOWAIT` when you cannot sleep."
  - "`GFP_NOFS` and `GFP_NOIO` stop reclaim from re-entering the file system or block layer you are inside, which would deadlock."
  - "New code marks the section with `memalloc_nofs_save()` or `memalloc_noio_save()` and keeps plain `GFP_KERNEL` inside."
  - "Always check for `NULL`; only `__GFP_NOFAIL` is a promise, even if small `GFP_KERNEL` allocations rarely fail."
---

## What the flags decide

Every allocation in the last lessons took a `gfp_t` argument ("get free pages"). It tells the allocator three things (`include/linux/gfp_types.h`):

| Question | Flag family |
|---|---|
| **Which memory?** | zone modifiers: `__GFP_DMA`, `__GFP_DMA32`, `__GFP_HIGHMEM`, `__GFP_MOVABLE` |
| **How hard may you try?** | action flags: `__GFP_DIRECT_RECLAIM`, `__GFP_KSWAPD_RECLAIM`, `__GFP_IO`, `__GFP_FS`, `__GFP_NORETRY`, `__GFP_RETRY_MAYFAIL`, `__GFP_NOFAIL` |
| **What happens to the result?** | `__GFP_ZERO`, `__GFP_NOWARN`, `__GFP_ACCOUNT`, `__GFP_COMP` |

You rarely write the low-level bits. You use one of the ready-made combinations. The reclaim bits are the heart of it, because they decide whether the allocation may **sleep**:

- `__GFP_DIRECT_RECLAIM`: the caller may sleep and reclaim memory itself (write back dirty pages, shrink caches).
- `__GFP_KSWAPD_RECLAIM`: the caller may wake the background thread `kswapd`, which does not sleep the caller.
- `__GFP_IO`: may start disk I/O to free memory. `__GFP_FS`: may call into file-system code to free memory.

## The common combinations

| Flag | Means (from `gfp_types.h`) | Use when |
|---|---|---|
| `GFP_KERNEL` | direct and kswapd reclaim, IO, FS | the default: process context, may sleep, no locks that reclaim might need |
| `GFP_ATOMIC` | `__GFP_HIGH` + kswapd reclaim: no sleeping, may dip into the emergency reserve | interrupt handlers, code under a spin lock, when you can't wait and failure would hurt |
| `GFP_NOWAIT` | kswapd reclaim, no warning: no sleeping, no reserve | can't sleep, but have a fallback; fails more easily than ATOMIC |
| `GFP_NOIO` | reclaim, no IO | called from the block layer: reclaim must not start I/O that waits for you |
| `GFP_NOFS` | reclaim and IO, no FS | called from a file system: reclaim must not re-enter it |
| `GFP_USER` | `GFP_KERNEL` plus a cpuset check | memory for user space that the kernel also reads |
| `GFP_HIGHUSER_MOVABLE` | `GFP_USER` + highmem + movable | user pages and page cache: the allocator may place them in `ZONE_MOVABLE` |
| `GFP_KERNEL_ACCOUNT` | `GFP_KERNEL` charged to the caller's memory cgroup | memory a user can cause the kernel to allocate |

The book calls the "may sleep" flag `__GFP_WAIT`. It's gone: the split into `__GFP_DIRECT_RECLAIM` and `__GFP_KSWAPD_RECLAIM` replaced it, and `GFP_ATOMIC` now *does* wake `kswapd`.

Modifiers add to those, joined with `|`:

| Modifier | Effect |
|---|---|
| `__GFP_ZERO` | return zeroed memory (what `kzalloc()` adds) |
| `__GFP_NOWARN` | stay quiet on failure: use it when you have a fallback and the "page allocation failure" splat would only spook admins |
| `__GFP_RETRY_MAYFAIL` | try hard, loop on reclaim while it makes progress, but still fail rather than invoke the OOM killer |
| `__GFP_NORETRY` | give up quickly; failure is cheap for you |
| `__GFP_NOFAIL` | loop until it succeeds; never returns `NULL`. Needs a sleeping context. For a few places that really can't handle failure, and bad for orders above 1; prefer `kvmalloc()` |

> **Note:** by default a small `GFP_KERNEL` allocation (order 3 or less) is almost "no-fail": the allocator retries, and in the worst case wakes the OOM killer. Don't count on it. Check for `NULL` anyway; only `__GFP_NOFAIL` is a promise.

## Pick by context

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="Decision flow. Can this code sleep? If no, use GFP_NOWAIT if you have a fallback, otherwise GFP_ATOMIC. If yes, are you in a file system or block-layer path where reclaim could recurse? If yes, use a scoped memalloc_nofs_save or memalloc_noio_save and then GFP_KERNEL inside. If no, use plain GFP_KERNEL.">
    <defs><marker id="gf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 45H299" marker-end="url(#gf-head)" />
    <path class="edge" d="M531 25H579" marker-end="url(#gf-head)" />
    <path class="edge" d="M531 70H579" marker-end="url(#gf-head)" />
    <path class="edge" d="M120 67V138" marker-end="url(#gf-head)" />
    <path class="edge" d="M241 160H299" marker-end="url(#gf-head)" />
    <path class="edge" d="M531 160H579" marker-end="url(#gf-head)" />
    <path class="edge" d="M120 183V212H299" marker-end="url(#gf-head)" />
    <text class="edge-label" x="270" y="36">no</text>
    <text class="edge-label" x="555" y="18">yes</text>
    <text class="edge-label" x="555" y="63">no</text>
    <text class="edge-label" x="134" y="108">yes</text>
    <text class="edge-label" x="270" y="152">yes</text>
    <text class="edge-label" x="134" y="204">no</text>
    <g class="node node--proc"><rect x="1" y="25" width="240" height="42" rx="8" /><text x="121" y="46">can it sleep?</text></g>
    <g class="node node--muted"><rect x="301" y="25" width="230" height="42" rx="8" /><text x="416" y="46">have a fallback?</text></g>
    <g class="node node--ok"><rect x="581" y="5" width="158" height="38" rx="8" /><text x="660" y="24">GFP_NOWAIT</text></g>
    <g class="node node--ok"><rect x="581" y="50" width="158" height="38" rx="8" /><text x="660" y="69">GFP_ATOMIC</text></g>
    <g class="node node--proc"><rect x="1" y="140" width="240" height="42" rx="8" /><text x="121" y="161">in a fs or I/O path?</text></g>
    <g class="node node--call"><rect x="301" y="140" width="230" height="42" rx="8" /><text x="416" y="161">scoped nofs/noio</text></g>
    <g class="node node--ok"><rect x="581" y="140" width="158" height="42" rx="8" /><text x="660" y="161">GFP_KERNEL</text></g>
    <g class="node node--ok"><rect x="301" y="195" width="230" height="38" rx="8" /><text x="416" y="214">GFP_KERNEL</text></g>
  </svg>
  <figcaption>Start at the left: sleeping rules everything else</figcaption>
</figure>

| Context | Use |
|---|---|
| system call, ioctl, open, read: process context | `GFP_KERNEL`, or `GFP_KERNEL_ACCOUNT` if user-triggered |
| interrupt handler, softirq, tasklet; under a spin lock | `GFP_ATOMIC` (or `GFP_NOWAIT` plus a fallback) |
| allocating a user's page or page-cache page | `GFP_HIGHUSER_MOVABLE` |
| memory for a device that can't reach all RAM | add `__GFP_DMA32` (or use the DMA API: `dma_alloc_coherent()`) |
| a file system path that holds fs locks | `GFP_NOFS`, better: the scoped API |
| the block layer, a storage driver | `GFP_NOIO`, better: the scoped API |

Why the NOIO and NOFS flags exist: suppose a file system holds a lock and calls `kmalloc(GFP_KERNEL)`. Memory is low, so the allocator tries to write back dirty pages, which calls into the same file system, which wants the lock. Deadlock. `GFP_NOFS` forbids that re-entry.

## The scoped API

Passing the flag works, but every allocation inside the section must carry it, including those made by helpers you call. The newer rule is to mark the **section** instead (`include/linux/sched/mm.h`):

```c
/* simplified: everything allocated in here behaves as GFP_NOFS */
unsigned int flags = memalloc_nofs_save();
/* ... take the fs lock, call anything that allocates ... */
memalloc_nofs_restore(flags);
```

`memalloc_noio_save()` and `memalloc_noio_restore()` do the same for I/O. They set a bit on `current` (`PF_MEMALLOC_NOFS` or `PF_MEMALLOC_NOIO`), and the allocator drops `__GFP_FS` or `__GFP_IO` from every request while it is set. The kernel's own guide, `Documentation/core-api/memory-allocation.rst`, prefers this over the plain flags, so new code should too: inside the scope, plain `GFP_KERNEL` is fine.

## Try it

The `kmalloc` tracepoint prints the flags of every allocation, decoded into names. As root, turn it on, read a few lines, turn it off (it is very chatty):

```
# cd /sys/kernel/tracing
# echo 1 > events/kmem/kmalloc/enable; head -n 3 trace_pipe; echo 0 > events/kmem/kmalloc/enable
 systemd-1  [002] ..... 18452.1011: kmalloc: call_site=seq_buf_alloc+0x2a/0x70 ptr=0xffff8c1d4a2b8000 bytes_req=4096 bytes_alloc=4096 gfp_flags=GFP_KERNEL_ACCOUNT|__GFP_NOWARN|__GFP_NORETRY node=-1 accounted=true
   sshd-902  [001] ..... 18452.1013: kmalloc: call_site=alloc_skb_with_frags+0x5a/0x1e0 ptr=0xffff8c1d4a2c1200 bytes_req=640 bytes_alloc=1024 gfp_flags=GFP_ATOMIC|__GFP_NOWARN node=-1 accounted=false
   sshd-902  [001] ..... 18452.1014: kmalloc: call_site=security_inode_alloc+0x1d/0x60 ptr=0xffff8c1d44f00300 bytes_req=64 bytes_alloc=64 gfp_flags=GFP_KERNEL|__GFP_ZERO node=-1 accounted=false
```

Which flag sets does a busy system use most? With `bpftrace` the key is the numeric mask; the tracepoint above decodes it:

```
# bpftrace -e 'tracepoint:kmem:kmalloc { @[args->gfp_flags] = count(); }'
Attaching 1 probe...
^C
@[3264]: 1450
@[3520]: 8902
```

Memory with `__GFP_ACCOUNT` comes from the `kmalloc-cg-*` copies of the caches, which `/proc/slabinfo` lists next to the plain ones (root needed). The numbers are examples:

```
$ sudo grep -E '^kmalloc-(cg-)?256 ' /proc/slabinfo | cut -c1-60
kmalloc-cg-256      2400   2400    256   32    2 : tunables
kmalloc-256         3120   3360    256   32    2 : tunables
```

> **Key idea:** the GFP flags say which memory you want and how long you are willing to wait for it. Ask first whether you may sleep: `GFP_KERNEL` if yes, `GFP_ATOMIC` or `GFP_NOWAIT` if not. In file-system and block code, mark the section with `memalloc_nofs_save()` or `memalloc_noio_save()` and keep using `GFP_KERNEL` inside.
