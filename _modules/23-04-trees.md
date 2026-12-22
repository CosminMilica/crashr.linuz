---
title: "Trees"
order: 4
level: data-structures
summary: "Red-black trees as the kernel does them (you write the search and the insert), the cached leftmost node, augmented trees in the scheduler, and the maple tree that holds your VMAs."
topics: ["rbtree", "rb_root_cached", "maple tree", "augmented rbtree"]
takeaways:
  - "A red-black tree keeps every path within a factor of two of the others, so insert, search and erase are O(log n)."
  - "You write the search and insert loop yourself (`rb_link_node()`, `rb_insert_color()`), or use inlined `rb_add()` and `rb_find()`."
  - "`rb_root_cached` remembers the leftmost node, so `rb_first_cached()` is O(1); the scheduler uses it on every switch."
  - "An augmented tree keeps a subtree summary in each node, which lets EEVDF prune to the first eligible task."
  - "The maple tree is a B-tree of ranges with RCU reads and replaced the VMA rbtree; like lists, an rbtree needs your own lock."
---

## From BST to balanced

A binary search tree keeps items ordered: smaller on the left, larger on the right. Search, insert and delete cost the height of the tree, and a bad insertion order (1, 2, 3, ...) turns it into a list with height n. A **self-balancing** tree restricts the shape so the height stays about log2(n). The kernel's choice is the **red-black tree** (`include/linux/rbtree.h`). Each node is red or black, and a few rules keep every path from the root within a factor of two of every other:

| Rule | Effect |
|---|---|
| a node is red or black; the root is black | the starting point |
| a red node has only black children | no two reds in a row |
| every path to a leaf has the same number of black nodes | the longest path is at most twice the shortest |

Insertion adds a red leaf, then recolors and rotates up to restore the rules. That work is `rb_insert_color()` and `rb_erase()`, and it takes O(log n).

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="A red-black tree with seven nodes. The root 20 is black. Its children 10 and 30 are red. The children of 10 are 5 and 15, black. The children of 30 are 25 and 35, black. Every path from the root to the bottom passes through the same number of black nodes.">
    <defs><marker id="ds-rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M340 50L215 90" marker-end="url(#ds-rb-head)" />
    <path class="edge" d="M400 50L525 90" marker-end="url(#ds-rb-head)" />
    <path class="edge" d="M185 130L125 170" marker-end="url(#ds-rb-head)" />
    <path class="edge" d="M245 130L305 170" marker-end="url(#ds-rb-head)" />
    <path class="edge" d="M495 130L435 170" marker-end="url(#ds-rb-head)" />
    <path class="edge" d="M555 130L615 170" marker-end="url(#ds-rb-head)" />
    <g class="node node--muted"><rect x="330" y="10" width="80" height="40" rx="8" /><text x="370" y="30">20 B</text></g>
    <g class="node node--call"><rect x="170" y="90" width="90" height="40" rx="8" /><text x="215" y="110">10 R</text></g>
    <g class="node node--call"><rect x="480" y="90" width="90" height="40" rx="8" /><text x="525" y="110">30 R</text></g>
    <g class="node node--muted"><rect x="80" y="170" width="90" height="40" rx="8" /><text x="125" y="190">5 B</text></g>
    <g class="node node--muted"><rect x="260" y="170" width="90" height="40" rx="8" /><text x="305" y="190">15 B</text></g>
    <g class="node node--muted"><rect x="390" y="170" width="90" height="40" rx="8" /><text x="435" y="190">25 B</text></g>
    <g class="node node--muted"><rect x="570" y="170" width="90" height="40" rx="8" /><text x="615" y="190">35 B</text></g>
    <text class="edge-label" x="370" y="236">B = black (grey), R = red (amber): every path crosses 2 black nodes below the root</text>
  </svg>
  <figcaption>A valid red-black tree: red nodes never touch each other</figcaption>
</figure>

## You write the search and the insert

The kernel's rbtree has no `rb_find()` that fits every key and no generic insert: a generic one would need a comparison function called through a pointer on every step, and the kernel avoids that on hot paths. You write the walk. The node, `struct rb_node`, is embedded just like `list_head`, and `rb_entry()` is `container_of()`.

```c
/* simplified: insert a job ordered by id; no duplicates */
struct rb_node **link = &root->rb_node, *parent = NULL;

while (*link) {
	struct job *j = rb_entry(*link, struct job, node);
	parent = *link;
	if (new->id < j->id)      link = &parent->rb_left;
	else if (new->id > j->id) link = &parent->rb_right;
	else                      return -EEXIST;
}
rb_link_node(&new->node, parent, link);   /* attach as a red leaf */
rb_insert_color(&new->node, root);        /* rebalance */
```

Lookup is the same loop that returns on a match. The tree also gives you `rb_first()`, `rb_last()`, `rb_next()`, `rb_prev()` for in-order walking, `rb_erase()` to delete, and `rb_replace_node()`. Newer kernels add small generic helpers that take a `less` callback and are inlined, so the compiler can see through it: `rb_add()`, `rb_find()`, `rb_find_add()`. Use them in new code; they give you the loop above without writing it by hand.

> **Note:** Like lists, an rbtree has no lock of its own. Hold your own lock around every insert and erase.

## Cached leftmost and augmented

The minimum of a tree is `rb_first()`: walk left until you can't. That is O(log n). A scheduler asks for it on every context switch, so the kernel offers `struct rb_root_cached` (`include/linux/rbtree_types.h`). It holds the normal root plus a pointer to the leftmost node, kept up to date by `rb_add_cached()` and `rb_erase_cached()`, and `rb_first_cached()` is O(1).

An **augmented** tree stores a summary of each subtree in the node, and `RB_DECLARE_CALLBACKS()` (`include/linux/rbtree_augmented.h`) generates the code that keeps it correct through rotations. The scheduler is the example in the tree: `kernel/sched/fair.c` keeps runnable tasks in `cfs_rq->tasks_timeline`, a cached rbtree ordered by deadline, and augments each node with the minimum `vruntime` in its subtree. That lets EEVDF find the first *eligible* task by pruning whole subtrees (the scheduler section covers the policy; here the point is the data structure). The book's scheduler chapter shows a plain tree ordered by `vruntime`; today it is the augmented one.

## The maple tree

Red-black trees are binary: each step touches one node in a different cache line. For address-space ranges, the kernel replaced the VMA rbtree (and a separate linked list) by the **maple tree**, a B-tree of ranges (`include/linux/maple_tree.h`). Each node holds several pivots and children in one 256-byte block, so a lookup takes a few wide, cache-friendly steps, and the tree can be read under RCU while a writer updates it.

| | rbtree | maple tree |
|---|---|---|
| shape | binary | many children per node |
| key | one value, you compare | ranges, `[first, last]` |
| search | you write it | `mtree_load()` does it |
| used for | scheduler, timers, epoll | process VMAs (`mm->mm_mt`) |

The easy API is `mtree_store_range()`, `mtree_load()` and `mtree_erase()`, with `DEFINE_MTREE()` for a static tree. `struct mm_struct` has a `mm_mt` field, and `vma_lookup()` and the `for_each_vma()` iterator walk it. See `Documentation/core-api/maple_tree.rst`.

## Try it

Every line of `/proc/PID/maps` is one VMA, and together they are the contents of that process's maple tree, in address order:

```
$ cat /proc/self/maps | head -4
55d4f5a0c000-55d4f5a10000 r--p 00000000 08:01 1310725  /usr/bin/cat
55d4f5a10000-55d4f5a15000 r-xp 00004000 08:01 1310725  /usr/bin/cat
55d4f5a15000-55d4f5a18000 r--p 00009000 08:01 1310725  /usr/bin/cat
55d4f5a18000-55d4f5a19000 rw-p 0000c000 08:01 1310725  /usr/bin/cat
```

Slabs for the maple tree and for VMAs:

```
$ sudo grep -E '^(maple_node|vm_area_struct) ' /proc/slabinfo | cut -c1-50
maple_node          2751   4928    256   64    4
vm_area_struct     14160  26945    192   85    4
```

To see which functions exist around these structures on your kernel, list the probe points (kprobes do not exist for inlined helpers such as `rb_first()`):

```
$ sudo bpftrace -l 'kprobe:vma_*' | head -3
kprobe:vma_adjust_trans_huge
kprobe:vma_alloc_anon_folio_pmd
kprobe:vma_alloc_zeroed_movable_folio
```

> **Key idea:** a red-black tree keeps ordered data in O(log n) but you write the search and insert loop; `rb_root_cached` makes the minimum O(1), and augmentation lets the scheduler prune subtrees. For ranges, such as VMAs, the kernel uses the cache-friendlier maple tree.
