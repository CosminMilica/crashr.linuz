---
title: "Slab in practice"
order: 8
level: memory
summary: "A cache for your own struct, then the three ways to watch caches live: /proc/slabinfo, slabtop and /sys/kernel/slab. How to debug slab bugs with slab_debug and KASAN."
topics: ["/proc/slabinfo", "slabtop", "slab_debug", "KASAN"]
takeaways:
  - "Create your private cache once at init and destroy it at exit, only after every object is freed."
  - "`/proc/slabinfo` (root), `slabtop` and `/sys/kernel/slab/NAME/` are the three windows on the caches."
  - "The gap between `active_objs` and `num_objs` is spare room, not a leak; a growing `SUnreclaim` is the leak warning."
  - "`slab_debug=FZPU,name` turns on checks for one cache: sanity, redzones, poisoning, user tracking."
  - "KASAN catches overflows and use-after-free but is for test kernels; `slab_debug` changes object layout."
---

## A cache for your own struct

Say a driver tracks every open request in a `struct req`, thousands per second. A `kmalloc(sizeof(struct req))` works, but it comes from a general `kmalloc-128` cache shared with everyone else. A private cache gives you your own line in `/proc/slabinfo`, your own debug switches, and a constructor if you want one.

```c
/* simplified: module init and exit, error handling trimmed */
struct req { u64 id; struct list_head node; u8 payload[40]; };

static struct kmem_cache *req_cache;

static int __init demo_init(void)
{
	req_cache = KMEM_CACHE(req, SLAB_HWCACHE_ALIGN | SLAB_ACCOUNT);
	return req_cache ? 0 : -ENOMEM;
}

static struct req *req_new(void)  { return kmem_cache_zalloc(req_cache, GFP_KERNEL); }
static void req_free(struct req *r) { kmem_cache_free(req_cache, r); }

static void __exit demo_exit(void) { kmem_cache_destroy(req_cache); }
```

Three rules:

- Create the cache once, at init, never per request. Creation is slow and takes a global lock.
- Destroy it in the exit path, and only after every object is freed. `kmem_cache_destroy()` warns if objects are left, and your module's code is gone by then anyway.
- Use `GFP_ATOMIC` for allocations in interrupt context or under a spin lock, `GFP_KERNEL` otherwise (the GFP flags module explains both).

Building and loading this means a kernel module: do it in your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})).

## Three windows on the caches

| Where | What it shows | Needs |
|---|---|---|
| `/proc/slabinfo` | one line per cache: active and total objects, object size, objects and pages per slab | root (mode `0400`) |
| `slabtop` | the same, sorted and refreshed like `top` | root, `procps` |
| `/sys/kernel/slab/<cache>/` | one small file per property: `object_size`, `slab_size`, `objs_per_slab`, `order`, `sheaf_capacity`, `partial`, `objects` | `CONFIG_SYSFS`, readable by all |

The header of `/proc/slabinfo` still has a **tunables** column group (`limit`, `batchcount`, `sharedfactor`). It is a leftover from the old SLAB allocator: SLUB prints zeros there, because those knobs no longer exist. Read the `<active_objs>`, `<num_objs>` and `<objsize>` columns and multiply them: that is the memory the cache holds.

Watch the difference between `active_objs` and `num_objs`. The gap is free objects sitting in slabs or sheaves. A cache with 57% in use, like `buffer_head` in the output below, is not leaking: it holds spare room that the next burst of allocations will use, and reclaim can hand it back.

Merged caches hide each other. Two caches of the same size and flags share one set of slabs, so a name can be missing from `/proc/slabinfo`. In `/sys/kernel/slab` the real cache has the name and the aliases are the `:0000xxx` entries. Boot with `slab_nomerge` to keep every cache separate while you investigate.

Whole-system numbers are in `/proc/meminfo`: `Slab` is the total, split into `SReclaimable` (caches the kernel can shrink under pressure, such as the dentry and inode caches) and `SUnreclaim` (everything else). A growing `SUnreclaim` is the first sign of a kernel memory leak. For per-tool views of this, the performance chapters have [Counting memory]({{ site.baseurl }}{% link _perf/07-03-counting-memory.md %}) and [Tracing memory]({{ site.baseurl }}{% link _perf/07-09-tracing-memory.md %}).

## When it goes wrong

Slab bugs are memory bugs: writing past the end of an object, using it after free, freeing it twice. The result is corruption in a *neighbouring* object that crashes much later. SLUB can check for these, but only if you ask:

| Tool | Catches | Cost |
|---|---|---|
| `slab_debug=` boot option | overflow into the redzone, use of freed (poisoned) memory, double free, with the allocation and free call stacks | moderate; can be limited to one cache |
| KASAN (`CONFIG_KASAN`) | out-of-bounds and use-after-free on every access, in every allocator | high; for test kernels |
| `kmemleak` (`CONFIG_DEBUG_KMEMLEAK`) | objects nobody points to any more | moderate |

`slab_debug` takes one letter per check, optionally followed by cache names (`Documentation/admin-guide/mm/slab.rst`):

| Letter | Check |
|---|---|
| `F` | sanity checks on slab metadata |
| `Z` | red zones: guard bytes around each object |
| `P` | poisoning: fill free objects with a known pattern |
| `U` | user tracking: remember who allocated and freed each object |

```
slab_debug=FZPU,req             # all checks, only the "req" cache
slab_debug=P,kmalloc-*,dentry   # poison two groups
```

On a bug, the kernel prints a `BUG:` line naming the cache, the damaged bytes (`Redzone`, `Object`, `Padding`) and the two stacks. With `CONFIG_SLUB_DEBUG` the stacks of live objects are also in debugfs, `/sys/kernel/debug/slab/<cache>/alloc_traces`, which answers "who allocated all these?". The book's `alloc_calls` and `free_calls` files in `/sys/kernel/slab` are gone; debugfs replaced them.

> **Note:** `slab_debug` changes the cache: objects grow by the redzone and tracking data. A bug that depends on exact object size or layout can hide when you turn it on.

## Try it

```
$ sudo head -4 /proc/slabinfo
slabinfo - version: 2.1
# name            <active_objs> <num_objs> <objsize> <objperslab> <pagesperslab> : tunables <limit> <batchcount> <sharedfactor> : slabdata <active_slabs> <num_slabs> <sharedavail>
ext4_groupinfo_4k   3720   3745    152  107    4 : tunables    0    0    0 : slabdata     35     35      0
fakeowner_inode   136584 136597    704   23    4 : tunables    0    0    0 : slabdata   5939   5939      0
```

The biggest caches by size, with `slabtop` (`-o` prints once; `-s c` sorts by cache size):

```
$ sudo slabtop -o -s c | sed -n 7,10p
  OBJS ACTIVE  USE OBJ SIZE  SLABS OBJ/SLAB CACHE SIZE NAME
3762440 3536359  93%    0.19K  44264       85    708224K dentry
 563934  556704  98%    1.10K  19446       29    622272K ext4_inode_cache
1512381  872580  57%    0.10K   9633      157    154128K buffer_head
```

Totals, and which tracepoint tells you who allocates right now (the field is `name`):

```
$ grep -E 'Slab|SReclaimable|SUnreclaim' /proc/meminfo
Slab:            2283392 kB
SReclaimable:    2025024 kB
SUnreclaim:       258368 kB
$ sudo bpftrace -e 'tracepoint:kmem:kmem_cache_alloc { @[str(args->name)] = count(); } interval:s:2 { exit(); }' | tail -3
@[names_cache]: 8140
@[maple_node]: 8751
@[vm_area_struct]: 11137
```

`names_cache` is the buffer for path names, one per `open()`; `maple_node` and `vm_area_struct` come from mapping memory.

> **Key idea:** make a private cache for a hot struct with `KMEM_CACHE()`, and watch every cache through `/proc/slabinfo`, `slabtop` and `/sys/kernel/slab`. For memory bugs, boot with `slab_debug=` on the suspect cache first; KASAN when you can afford it.
