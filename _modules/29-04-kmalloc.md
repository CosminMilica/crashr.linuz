---
title: "kmalloc"
order: 4
level: memory
summary: "The everyday kernel allocator for small buffers: the kmalloc family, its size classes, the typed kzalloc_obj() helpers, and kvmalloc() for sizes that might be too big."
topics: ["kmalloc()", "kzalloc_obj()", "kvmalloc()", "size classes"]
takeaways:
  - "`kmalloc()` returns physically contiguous bytes from size-class slab caches, and you must always check for `NULL`."
  - "`kzalloc()` zero-fills and is the safe default; plain `kmalloc()` may hold old data, so never copy it to user space."
  - "Sizes round up to a class (100 bytes uses `kmalloc-128`), and `ksize()` tells you what you really got."
  - "Use `kmalloc_array()` or `kcalloc()` for arrays so `n * size` overflow fails cleanly."
  - "`kvmalloc()` falls back to `vmalloc()` for big sizes; free it with `kvfree()`, never hand it to DMA."
---

## malloc for the kernel

`kmalloc()` is what kernel code reaches for first when it needs a few bytes to a few kilobytes. It looks like user-space `malloc()` with one extra argument, the [GFP flags]({{ site.baseurl }}{% link _modules/29-05-gfp-flags.md %}), and one promise: the memory is **physically contiguous** (and so virtually contiguous too). Declarations are in `include/linux/slab.h`.

```c
/* simplified: allocate a buffer, check, free */
char *buf = kmalloc(256, GFP_KERNEL);
if (!buf)
	return -ENOMEM;          /* the kernel never assumes success */
/* ... use buf ... */
kfree(buf);
```

You must check for `NULL`. User space can often ignore a failed `malloc()`; the kernel can't ignore a failed allocation, because the caller might be holding locks or running in the middle of an I/O.

## The family

| Call | Does |
|---|---|
| `kmalloc(size, gfp)` | uninitialised memory: it holds whatever was there before, so never copy it to user space |
| `kzalloc(size, gfp)` | the same, zero-filled: the safe default |
| `kmalloc_array(n, size, gfp)`, `kcalloc(n, size, gfp)` | arrays; they fail cleanly if `n * size` would overflow (`kcalloc` also zeroes) |
| `krealloc(p, new_size, gfp)` | resize, keeping contents; may move the block. `krealloc_array()` for arrays |
| `kfree(p)` | free; `kfree(NULL)` is allowed and does nothing |
| `kfree_sensitive(p)` | zero first, then free: for keys and passwords |
| `ksize(p)` | how many bytes the block really has |

**Typed helpers.** The book wrote `kmalloc(sizeof(struct dog), GFP_KERNEL)`. Writing the type in `sizeof` by hand invites a mismatch. Since 7.0, you pass the variable or type and get a typed pointer back, with the size multiplication checked and `GFP_KERNEL` as the default flag:

```c
/* simplified from the helpers in include/linux/slab.h */
struct dog *d = kzalloc_obj(*d);            /* one object */
struct dog **herd = kzalloc_objs(*herd, n); /* array of n */
struct pack *p = kzalloc_flex(*p, dogs, n); /* struct + n trailing dogs[] */
```

`kmalloc_obj()`, `kmalloc_objs()` and `kmalloc_flex()` are the non-zeroing versions; the `kv` forms (below) exist too. The kernel's own documentation says most allocations in the tree now use `kzalloc_obj()`, so you'll see both styles in code.

## Size classes

`kmalloc()` does not call the page allocator for 100 bytes, which would waste almost a whole page. It rounds the size up to a **size class** and takes an object from a slab cache of that size; the caches are named in `/proc/slabinfo`:

| Request | Served from | Memory used |
|---|---|---|
| 1 to 8 bytes | `kmalloc-8` (where the architecture allows it; others start at 16, 32 or 64) | 8 |
| 100 bytes | `kmalloc-128` | 128 |
| 200 bytes | `kmalloc-256` | 256 |
| 4 KiB + 1 | `kmalloc-8k` | 8 KiB |
| above 8 KiB (4 KiB pages) | the page allocator directly (a block of whole pages) | rounded up to 2^order pages |

The classes are powers of two, plus 96 and 192 to cut the waste in the middle. So the waste is at most about a third, and `ksize()` tells you how much you really got. The slab layer, which makes these caches work, is the next lesson of this section; for now treat each cache as a pool of equal-sized objects.

The largest request is `KMALLOC_MAX_SIZE`, tied to `MAX_PAGE_ORDER`: 4 MiB with 4 KiB pages. In practice, ask for much less. A request of 32 KiB or more of *contiguous* memory can fail on a machine that has been up for weeks, because of the fragmentation you saw in [The page allocator]({{ site.baseurl }}{% link _modules/29-03-the-page-allocator.md %}).

Newer kernels split the classes further. Besides `kmalloc-64` you may see `kmalloc-cg-64` (allocations charged to a memory cgroup, from `GFP_KERNEL_ACCOUNT`), `kmalloc-rcl-64` (reclaimable memory) and `dma-kmalloc-64` (`GFP_DMA`). The reason is memory accounting and keeping reclaimable objects apart.

## kvmalloc: when the size is not known to fit

Some tables grow with the workload: a hash table for a million entries, a buffer sized from user input. For these, `kmalloc()` might fail on size alone. **`kvmalloc()`** tries `kmalloc()` first and, if that fails and the request is bigger than a page, falls back to `vmalloc()` (the lesson after next). The result may be physically scattered, so:

| Rule | Why |
|---|---|
| free with **`kvfree()`**, never `kfree()` or `vfree()` | it works out which allocator the address came from |
| never hand the memory to a device for DMA | not physically contiguous |
| `kvzalloc()`, `kvmalloc_array()`, `kvcalloc()` and the `kvmalloc_obj()` family exist | same shapes as `kmalloc()` |

This is the book's gap: it lists only `kmalloc()` and `vmalloc()` and tells you to choose. `kvmalloc()` is the usual answer when you can't tell. The code is `__kvmalloc_node_noprof()` in `mm/slub.c`.

> **Note:** `kmalloc()` with a size known at compile time is resolved at build time to the right cache, so a constant-size call is nearly free. A variable size has to look up its class at run time.

## Try it

Memory held by the slab layer and kernel stacks, from `/proc/meminfo`:

```
$ grep -E 'MemTotal|MemFree|Slab|SUnreclaim' /proc/meminfo
MemTotal:       16318464 kB
MemFree:         1412152 kB
Slab:            2283632 kB
SUnreclaim:       418244 kB
```

Which `kmalloc` sizes are in use (root; names and counts will differ):

```
$ sudo grep -E '^kmalloc-(64|128|256) ' /proc/slabinfo
kmalloc-256         3120   3360    256   32    2 : tunables    0    0    0 : slabdata    105    105      0
kmalloc-128        11302  11424    128   32    1 : tunables    0    0    0 : slabdata    357    357      0
kmalloc-64         14080  14080     64   64    1 : tunables    0    0    0 : slabdata    220    220      0
```

As root, with `bpftrace` installed, count what size classes the kernel really hands out (`bytes_alloc` is the rounded size, `bytes_req` what the caller asked for):

```
# bpftrace -e 'tracepoint:kmem:kmalloc { @[args->bytes_alloc] = count(); }'
Attaching 1 probe...
^C
@[512]: 201
@[96]: 487
@[64]: 1032
@[128]: 1546
```

> **Key idea:** `kmalloc()` gives you physically contiguous bytes from a set of size-class caches, and you must check for `NULL`. Prefer the zeroing, typed forms (`kzalloc_obj()`), free with `kfree()`, and use `kvmalloc()` with `kvfree()` when the size could be too big to find in one piece.
