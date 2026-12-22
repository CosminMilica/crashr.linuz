---
title: "Slab caches"
order: 7
level: memory
summary: "Why the kernel keeps caches of ready-made objects, how SLUB organises them today (per-CPU sheaves, a barn, partial slabs), and the kmem_cache API."
topics: ["kmem_cache", "SLUB", "kmem_cache_create()", "sheaves"]
takeaways:
  - "A slab cache is a pool of ready-made, equal-sized objects of one type, so allocation wastes no page and runs fast."
  - "Slabs are full, partial or empty; allocation prefers partial ones and asks the page allocator only as a last resort."
  - "SLUB is the only allocator today: per-CPU sheaves, a per-node barn, then partial slabs."
  - "`KMEM_CACHE(struct, flags)` is the usual way to create a cache; `kmem_cache_destroy()` needs every object freed first."
  - "Same-size caches merge, which saves memory; `slab_nomerge` turns it off for hardening."
---

## Why caches of objects

The kernel allocates the same few structures over and over: a `task_struct` on every fork, a `dentry` on every path lookup, an `inode`, a `vm_area_struct` on every `mmap()`. Asking the page allocator for a whole page each time would waste almost all of it, and setting up the structure each time would waste cycles.

So the kernel keeps one **object cache** per type. A cache holds a pool of equal-sized objects that are already carved out of pages. Allocating means taking one from the pool; freeing means putting it back. The pool grows and shrinks with demand, and the memory system can ask all caches to give pages back when RAM is short. That last part is what a plain free list in a driver can't do.

| What you gain | How |
|---|---|
| no waste | many objects share one page (or a few) |
| speed | take and return an object, no page allocation |
| less fragmentation | objects of one size never split a page into odd holes |
| cache friendliness | recently freed objects are reused first, so they are still warm in the CPU cache |
| control | one cache per type: you can count it, align it, limit it, or debug just that type |

## The book's design, and SLUB today

The book describes the **slab layer**: each cache owns a set of *slabs*, one or more contiguous pages cut into objects. A slab is **full**, **partial** or **empty**. Allocation prefers partial slabs, then empty ones, and only then asks the page allocator for a new slab.

The idea survived. The code did not stay the same. The tree used to hold three implementations (SLAB, SLUB, SLOB). Today there is one: `mm/Kconfig` defines `SLUB` as `def_bool y`, and the old two are gone from newer kernels. `CONFIG_SLUB_TINY` keeps a small-footprint mode for tiny systems. The implementation is `mm/slub.c`.

SLUB changed the middle of the design too. Older SLUB gave each CPU one "current" slab. In this tree that structure is gone. Each CPU holds two small arrays of free objects called **sheaves** (`struct slub_percpu_sheaves`: `main` and `spare`). Allocation pops from `main`; free pushes to it. Every NUMA node has a shared **barn** (`struct node_barn`) where CPUs swap an empty sheaf for a full one. Only when the barn has nothing does SLUB go to the node's **partial list** (`struct kmem_cache_node`) or allocate a fresh slab.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 260" role="img" aria-label="A kmem_cache has per-CPU sheaves for CPU 0 and CPU 1. The CPUs swap sheaves with a per-node barn. When the barn cannot help, SLUB takes objects from the node's partial slab list. Slabs are made of pages from the page allocator.">
    <defs><marker id="mm-slab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 100C170 100 170 50 188 50" marker-end="url(#mm-slab-head)" />
    <path class="edge" d="M151 120C170 120 170 190 188 190" marker-end="url(#mm-slab-head)" />
    <path class="edge" d="M368 50C395 50 395 100 418 100" marker-end="url(#mm-slab-head)" />
    <path class="edge" d="M368 190C395 190 395 120 418 120" marker-end="url(#mm-slab-head)" />
    <path class="edge" d="M548 110H588" marker-end="url(#mm-slab-head)" />
    <path class="edge" d="M664 130V168" marker-end="url(#mm-slab-head)" />
    <text class="edge-label" x="470" y="40">swap full/empty sheaf</text>
    <text class="edge-label" x="569" y="82">refill</text>
    <text class="edge-label" x="704" y="154">new slab</text>
    <g class="node node--proc"><rect x="1" y="90" width="150" height="40" rx="8" /><text x="76" y="110">kmem_cache</text></g>
    <g class="node node--call"><rect x="190" y="30" width="178" height="40" rx="8" /><text x="279" y="50">CPU 0: main, spare</text></g>
    <g class="node node--call"><rect x="190" y="170" width="178" height="40" rx="8" /><text x="279" y="190">CPU 1: main, spare</text></g>
    <g class="node node--call"><rect x="420" y="90" width="128" height="40" rx="8" /><text x="484" y="110">node barn</text></g>
    <g class="node node--ok"><rect x="590" y="90" width="149" height="40" rx="8" /><text x="664" y="110">partial slabs</text></g>
    <g class="node node--muted"><rect x="520" y="170" width="219" height="40" rx="8" /><text x="629" y="190">pages from the buddy</text></g>
  </svg>
  <figcaption>The fast path never leaves the CPU's own sheaf; the slower levels are only used to refill or drain it</figcaption>
</figure>

Slabs with free objects sit on the partial list. A slab that fills up is not tracked on a list (except when debugging is on); when you free an object into it, it shows up on the partial list again. A slab that becomes empty is returned to the page allocator. The old "empty slabs" list is gone.

## Cache merging

Two caches with the same object size and compatible flags are **merged**: they share one set of slabs under one name. This saves memory. It also lets a heap overflow in one type hit objects of another, so hardened systems turn it off with the `slab_nomerge` boot parameter (`CONFIG_SLAB_MERGE_DEFAULT` sets the default). Merged names are aliases, which is why `/sys/kernel/slab` lists entries like `:0000008`.

## The API

The book's `kmem_cache_create()` takes five arguments. The current one takes four and an optional struct for the rarer settings (`include/linux/slab.h`). The old five-argument form still compiles: the macro picks the variant by the type of the third argument.

```c
struct foo { u64 id; struct list_head node; char name[32]; };

/* simplified: error handling trimmed */
static struct kmem_cache *foo_cache;

foo_cache = KMEM_CACHE(foo, SLAB_HWCACHE_ALIGN | SLAB_ACCOUNT);
struct foo *f = kmem_cache_zalloc(foo_cache, GFP_KERNEL);
kmem_cache_free(foo_cache, f);
kmem_cache_destroy(foo_cache);   /* all objects must be freed first */
```

| Call | Does |
|---|---|
| `KMEM_CACHE(struct, flags)` | creates a cache named after the struct, sized and aligned for it; the shortcut most code uses |
| `kmem_cache_create(name, size, args, flags)` | the general form; `args` is a `struct kmem_cache_args` (or `NULL`) with `align`, `ctor`, `usersize`, `sheaf_capacity`... |
| `kmem_cache_alloc(cache, gfp)` | one object; `kmem_cache_zalloc()` adds `__GFP_ZERO` |
| `kmem_cache_free(cache, obj)` | gives it back |
| `kmem_cache_destroy(cache)` | removes the cache; objects still allocated are a bug |

The `gfp` argument is the same set of flags as for `kmalloc()` (see the GFP flags module in this section). The kernel's own `task_struct` cache is made this way in `kernel/fork.c`, through `kmem_cache_create_usercopy()`.

Flags worth knowing:

| Flag | Meaning |
|---|---|
| `SLAB_HWCACHE_ALIGN` | start each object on a CPU cache line, so two CPUs never share a line by accident; costs some padding |
| `SLAB_ACCOUNT` | charge the memory to the cgroup that allocated it |
| `SLAB_PANIC` | panic if creation fails; only for boot-time caches |
| `SLAB_TYPESAFE_BY_RCU` | freed slab *pages* wait an RCU grace period, but freed *objects* are reused at once |

> **Note:** `SLAB_TYPESAFE_BY_RCU` is a trap. A reader holding `rcu_read_lock()` may find the memory turned into a different object of the same type. It must take a reference and re-check the key. The [RCU module]({{ site.baseurl }}{% link _modules/27-11-rcu.md %}) covers the read side.

## Try it

SLUB is the only allocator, and its config says so:

```
$ zcat /proc/config.gz | grep -E 'CONFIG_SLUB=|SLAB_MERGE'
CONFIG_SLUB=y
CONFIG_SLAB_MERGE_DEFAULT=y
```

Each cache has a directory in `/sys/kernel/slab` (needs `CONFIG_SYSFS`). The `sheaf_capacity` file is the per-CPU array size:

```
$ ls /sys/kernel/slab | grep -v '^:' | head -3
AF_VSOCK
PING
PINGv6
$ cd /sys/kernel/slab/task_struct && grep . object_size objs_per_slab order sheaf_capacity
object_size:3904
objs_per_slab:8
order:3
sheaf_capacity:12
```

(`task_struct` is bigger or smaller depending on architecture and config.) Eight objects of 3904 bytes in an order-3 slab means each slab is 2^3 = 8 pages: the page allocator's order, put to use.

> **Key idea:** a slab cache keeps equal-sized, ready-to-use objects of one type, so the kernel allocates them quickly and without waste. Today that is SLUB only: per-CPU sheaves, a per-node barn, partial slabs, and fresh pages as the last resort.
