---
title: "Choosing"
order: 5
level: data-structures
summary: "A decision table for the kernel's data structures, and Big-O in brief: why constants and cache behaviour matter as much as the exponent."
topics: ["hashtable", "rhashtable", "Big-O", "bitmap"]
takeaways:
  - "Pick by your top question: walk (`list_head`), key lookup (hash), ID to pointer (XArray), smallest (rbtree), range (maple)."
  - "`DEFINE_HASHTABLE()` has a fixed bucket count; `rhashtable` resizes under RCU readers when the count is unbounded."
  - "Big-O is an upper bound and Theta a tight one; O(1) is flat and O(log n) is about 20 steps for a million items."
  - "Cache misses cost hundreds of instructions, so a plain list can lose to wide nodes like the maple tree's."
  - "n is usually small, so measure hot paths: interrupt and spinlock code needs a bounded worst case, not just a good average."
---

## One question per structure

Pick by the question you will ask most often, not by the one that sounds most general.

| You mostly... | Use | Why | Header |
|---|---|---|---|
| walk everything, add and remove at the ends | `list_head` | O(1) add and delete, no allocation | `include/linux/list.h` |
| look up by key, fixed number of buckets | `hlist` + `DEFINE_HASHTABLE()` | tiny heads, O(1) average | `include/linux/hashtable.h` |
| look up by key, count changes a lot | `rhashtable` | resizes itself while readers run | `include/linux/rhashtable.h` |
| pass bytes or records from one context to another | `kfifo` | fixed ring, no lock for 1+1 | `include/linux/kfifo.h` |
| map small integers to pointers | XArray | sparse, RCU lookups, can pick free IDs | `include/linux/xarray.h` |
| keep items sorted, take the smallest | `rb_root_cached` | O(log n) insert, O(1) first | `include/linux/rbtree.h` |
| store non-overlapping ranges | maple tree | range keys, cache-friendly, RCU reads | `include/linux/maple_tree.h` |
| keep one flag per number | bitmap | 1 bit each, `find_first_bit()` | `include/linux/bitmap.h` |

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="A decision flow. Start: what do you look up by? Nothing, just walk: list. A small integer: XArray. An ordering: rbtree. An address or number range: maple tree. A hashable key: hash table, or rhashtable if the size changes a lot.">
    <defs><marker id="ds-ch-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M240 105L300 35" marker-end="url(#ds-ch-head)" />
    <path class="edge" d="M240 110L300 85" marker-end="url(#ds-ch-head)" />
    <path class="edge" d="M240 120L300 145" marker-end="url(#ds-ch-head)" />
    <path class="edge" d="M240 125L300 195" marker-end="url(#ds-ch-head)" />
    <g class="node node--call"><rect x="1" y="90" width="239" height="50" rx="8" /><text x="120" y="115">what is the key?</text></g>
    <g class="node node--ok"><rect x="301" y="15" width="438" height="40" rx="8" /><text x="520" y="35">no key, just walk: list</text></g>
    <g class="node node--ok"><rect x="301" y="65" width="438" height="40" rx="8" /><text x="520" y="85">small integer: XArray</text></g>
    <g class="node node--ok"><rect x="301" y="125" width="438" height="40" rx="8" /><text x="520" y="145">order or range: rbtree, maple</text></g>
    <g class="node node--ok"><rect x="301" y="175" width="438" height="40" rx="8" /><text x="520" y="195">hashable key: hashtable</text></g>
  </svg>
  <figcaption>Start from the key; the size and the access pattern settle the rest</figcaption>
</figure>

## Two hash tables

`include/linux/hashtable.h` gives you the simple one: `DEFINE_HASHTABLE(name, bits)` makes an array of `1 << bits` `hlist_head`s, `hash_add()` puts a node in the bucket for a key, and `hash_for_each_possible()` walks that one bucket. The size is fixed at compile time. If the table gets many more items than buckets, chains grow and lookups slow down.

`rhashtable` (`include/linux/rhashtable.h`, with `struct rhashtable_params` describing the key) grows and shrinks the table at run time, and does it while readers keep looking things up under RCU. It is the choice when the count is unbounded, as in networking tables and connection tracking. Its price is complexity: a parameters struct, `rhashtable_insert_fast()` and `rhashtable_lookup_fast()`, and more code to read.

## Big-O in brief

Big-O describes how cost grows with n, the number of items. It names an upper bound and ignores everything else.

| Notation | Meaning | Example here |
|---|---|---|
| O(1) | does not grow with n | `list_add()`, `kfifo_in()`, `rb_first_cached()` |
| O(log n) | grows slowly: 1,000,000 items is about 20 steps | rbtree insert, XArray lookup |
| O(n) | one step per item | a full `list_for_each_entry()` walk |
| O(n log n) | sorting | `list_sort()` |
| Θ(f) | a **tight** bound: both upper and lower | "a full list walk is Θ(n)" |

O gives an upper bound ("at most"), and Θ says "about exactly this much". Saying a binary search is O(n) is true and useless; Θ(log n) is the useful claim.

## Why the constants matter

Textbooks stop at the exponent. The kernel cannot, for three reasons.

- **Memory is slow.** A cache miss costs about as much as hundreds of simple instructions. A linked list is O(1) to insert, but each node is a separate allocation, so walking it can miss on every step. An array or a B-tree node reads many items per miss. That is the case for the maple tree, and for the XArray's 64-slot nodes.
- **n is usually small.** A list of 5 entries is faster than any tree. Complexity wins only when n is large, so do not reach for a tree because the textbook did.
- **The worst case is a bug.** Code that runs in an interrupt or under a spinlock must have a bounded cost. A resize that takes a long time on one unlucky insert (a normal hash table doubling) is why `rhashtable` resizes in the background.

So the rule: choose the structure that fits the question, measure it if the path is hot, and pay attention to locking and memory layout before the exponent.

## Try it

Count the pieces in the running kernel. Type names in BTF show which structures are built in; kernel function names show which ones are probable targets:

```
$ bpftool btf dump file /sys/kernel/btf/vmlinux | grep -cE "STRUCT '(rhashtable|xarray|maple_tree|rb_root_cached|__kfifo)'"
5
```

How many bits does the kernel's own CPU mask take? A bitmap is the way the kernel stores "which CPUs":

```
$ cat /sys/devices/system/cpu/online /sys/devices/system/cpu/possible
0-7
0-127
```

The kernel prints that bitmap with the range format of `bitmap_parselist()`. Reading a list like `0-7` is the user-space face of a bitmap.

> **Key idea:** choose by the question you ask most (walk, look up by key, take the smallest, find a range), and remember that the exponent is not the whole cost: cache misses, a small n, and a bounded worst case often decide.
