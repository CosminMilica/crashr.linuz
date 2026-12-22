---
title: "ID maps"
order: 3
level: data-structures
summary: "Handing out small integer IDs and mapping them back to pointers: the book's idr, and the XArray and IDA that replaced it."
topics: ["idr", "XArray", "ida_alloc()", "radix tree"]
takeaways:
  - "To turn small integers into pointers, use an XArray: `xa_alloc()`, `xa_load()` and `xa_erase()`."
  - "`idr` is now a thin wrapper over the XArray and deprecated for new code; `xa_alloc()` takes a `gfp_t`, so no `idr_pre_get()`."
  - "The XArray is a sparse tree of 64-slot nodes, so memory follows what you store; `xa_load()` is safe locklessly under RCU."
  - "A stored `NULL` looks like an empty slot and pointers must be 4-byte aligned; use `xa_mk_value()` for small integers."
  - "If you only need numbers, use an IDA: `ida_alloc()` gives the lowest free ID, or `-ENOSPC`."
---

## The problem

File descriptors, PIDs, device numbers, SCSI tags: the kernel keeps handing out small integers that user space gives back later. You need two things. First, pick a free number. Second, turn the number into a pointer quickly. A plain array is fast but wastes memory when IDs are sparse; a hash table is fine but has no "give me the lowest free ID".

The book solves it with `idr`: `idr_get_new()` after a separate `idr_pre_get()` step, because inserts might need memory that cannot be allocated under a lock. That two-step API is long gone. Today `idr` is a thin wrapper, and the thing doing the work is the XArray.

## idr is now a thin layer

`struct idr` in `include/linux/idr.h` has a field named `idr_rt`, whose type is `struct radix_tree_root`. In `include/linux/radix-tree.h`, that name is a macro: `#define radix_tree_root xarray`. So an idr *is* an `xarray`. The old radix tree code has been replaced, and the docs (`Documentation/core-api/idr.rst`) say outright that the IDR interface is deprecated and new code should use the XArray.

| You need | Use | Header |
|---|---|---|
| ID plus pointer, new code | **XArray** with `xa_alloc()` | `include/linux/xarray.h` |
| only a free ID, no pointer | **IDA**: `ida_alloc()` / `ida_free()` | `include/linux/idr.h` |
| existing code you maintain | `idr_alloc()`, `idr_find()`, `idr_remove()` | `include/linux/idr.h` |

PID allocation (`kernel/pid.c`) still uses an idr per PID namespace, and it calls `idr_alloc_cyclic()`, which hands out the next free number after the last one used and wraps around only at the top.

## The XArray

An XArray is a sparse array of pointers, indexed by an `unsigned long`. It is a tree in which each node has 64 slots (`XA_CHUNK_SHIFT` is 6; 4 on tiny `CONFIG_BASE_SMALL` kernels). Six bits of the index choose the slot at each level, top bits first. The tree grows a level only when you store an index too big for the current height, so small indexes stay shallow.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="The xa_head of an XArray points to a top node with 64 slots. Slot 0 points to a second-level node, whose slots point to the stored entries. Index 130 is split into three groups of six bits, which are 0, 2 and 2, one group for each level; the path from the top node through slot 2 and then slot 2 reaches the entry. Other slots hold NULL.">
    <defs><marker id="ds-xa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H190" marker-end="url(#ds-xa-head)" />
    <path class="edge" d="M340 40H390" marker-end="url(#ds-xa-head)" />
    <path class="edge" d="M540 40H590" marker-end="url(#ds-xa-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">xa_head</text></g>
    <g class="node node--call"><rect x="191" y="20" width="150" height="40" rx="8" /><text x="266" y="40">node, 64 slots</text></g>
    <g class="node node--call"><rect x="391" y="20" width="150" height="40" rx="8" /><text x="466" y="40">node, 64 slots</text></g>
    <g class="node node--ok"><rect x="591" y="20" width="148" height="40" rx="8" /><text x="665" y="40">your pointer</text></g>
    <text class="edge-label" x="266" y="90">bits 11..6 of the index</text>
    <text class="edge-label" x="466" y="90">bits 5..0 of the index</text>
    <text class="edge-label" x="365" y="140">index 130 = 0b10 000010: slot 2 at the top, slot 2 below it</text>
    <text class="edge-label" x="365" y="170">unused slots hold NULL and cost nothing but their 8 bytes</text>
    <text class="edge-label" x="365" y="200">lookups walk down; one level needs just one jump</text>
  </svg>
  <figcaption>The index is cut into 6-bit digits, like a very wide trie</figcaption>
</figure>

Why a tree instead of a flat array? Memory follows what you store: a few IDs near 0 fit in one node, and a handful of scattered large values need only a few nodes. `xa_load()` is safe to call locklessly under RCU. Writers use the array's built-in spinlock (`xa_lock()`), and the calls below take it for you.

```c
/* simplified: a table of sessions with kernel-chosen IDs */
DEFINE_XARRAY_ALLOC(sessions);          /* flag: can allocate IDs */
u32 id;

err = xa_alloc(&sessions, &id, s, xa_limit_32b, GFP_KERNEL);
if (err)                                /* -ENOMEM, or -EBUSY: no free ID */
	return err;
s = xa_load(&sessions, id);             /* NULL if absent */
xa_erase(&sessions, id);                /* returns the old pointer */
```

There is no `idr_pre_get()` step: `xa_alloc()` takes a `gfp_t` and handles the allocation itself, dropping the lock to allocate if it has to. `xa_limit_32b`, `xa_limit_31b` and `xa_limit_16b` set the range, or write your own with `XA_LIMIT(min, max)`. `xa_store()` puts an entry at an index you choose. `xa_for_each()` walks the present entries in index order. Entries can also carry marks (`xa_set_mark()`), which let you find "all dirty pages" without a separate list; the page cache uses that.

> **Note:** The XArray stores pointers, so a stored `NULL` is the same as an empty slot. Pointers must be at least 4-byte aligned, since the low bits mark internal entries. To store a small integer use `xa_mk_value()`.

## IDA: only the numbers

If you don't need a pointer, an IDA is much smaller. It keeps one bit per ID, in an XArray of bitmaps:

```c
DEFINE_IDA(minor_ids);

int minor = ida_alloc(&minor_ids, GFP_KERNEL);   /* lowest free, >= 0 */
int cap   = ida_alloc_max(&minor_ids, 255, GFP_KERNEL);
ida_free(&minor_ids, minor);
```

`ida_alloc()` returns the smallest free ID, or `-ENOSPC` if none is left. Drivers use it for device numbers, for example `drivers/fwctl/main.c`.

## Try it

PIDs come from an idr per PID namespace, and the cyclic rule is visible: after a process exits, its number is not reused at once, because the allocator keeps moving forward. Start two short processes and compare:

```
$ sh -c 'echo $$'; sh -c 'echo $$'
48211
48212
```

Consecutive, not recycled. The slab caches of the structures behind these maps show how much they are used. Root is needed to read `/proc/slabinfo`:

```
$ sudo grep -E '^(radix_tree_node|maple_node) ' /proc/slabinfo | cut -c1-50
radix_tree_node   223019 224756    584   28    4
maple_node          2751   4928    256   64    4
```

`radix_tree_node` is the node cache of the XArray (the name is a leftover from the old radix tree). Node size 584 bytes: 64 slots of 8 bytes plus header.

> **Key idea:** to map small integers to pointers, use an XArray (`xa_alloc()`, `xa_load()`, `xa_erase()`); to hand out numbers only, use an IDA. The old `idr` is now a wrapper over the same code, kept for existing callers.
