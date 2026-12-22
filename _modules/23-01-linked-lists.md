---
title: "Linked lists"
order: 1
level: data-structures
summary: "The kernel's intrusive circular list: list_head embedded in your struct, container_of to get back, the add/del/move/splice calls, safe iteration, and hlist for hash buckets."
topics: ["list_head", "container_of()", "hlist", "list_for_each_entry()"]
takeaways:
  - "Your struct holds a `struct list_head` field and the list links those fields in a ring; one struct can sit on several lists."
  - "`container_of(ptr, type, member)` turns a node back into its owner; the macro's third argument is a field name, not a type."
  - "`list_add()` inserts after the head (stack order), `list_add_tail()` before it (queue order); all list calls are O(1)."
  - "Use `list_for_each_entry_safe()` when the loop body removes or frees the current entry."
  - "Lists have no locking, so add your own lock (or `_rcu` variants); `hlist` has a one-pointer head for big hash tables."
---

## The list lives inside your struct

A textbook list allocates a node that holds a pointer to your data. The kernel does it the other way round: your structure holds the node. You embed a `struct list_head` as a field, and the list links those fields together. No extra allocation, and one structure can sit on several lists at once, one `list_head` per list.

```c
struct list_head {
	struct list_head *next, *prev;
};

struct job {
	int id;
	struct list_head queue;   /* links this job into a list */
};
```

The definition is in `include/linux/types.h`, and every helper is in `include/linux/list.h`. The list is **circular and doubly linked**. A separate `list_head` serves as the head; an empty list is a head that points at itself. There is no NULL at either end, so insertion and removal never need special cases for "first" or "last".

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="A list head and two job structures, each holding a list_head field, linked in a ring by next pointers going right and prev pointers going left. An arrow from the queue field of the second job back to the start of the job structure is labeled container_of.">
    <defs><marker id="ds-list-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H229" marker-end="url(#ds-list-head)" />
    <path class="edge" d="M381 40H509" marker-end="url(#ds-list-head)" />
    <path class="edge" d="M569 96V120H61V84" marker-end="url(#ds-list-head)" />
    <path class="edge" d="M229 70H121" marker-end="url(#ds-list-head)" />
    <path class="edge" d="M509 70H381" marker-end="url(#ds-list-head)" />
    <path class="edge" d="M270 150V100" marker-end="url(#ds-list-head)" />
    <text class="edge-label" x="175" y="32">next</text>
    <text class="edge-label" x="175" y="86">prev</text>
    <text class="edge-label" x="445" y="32">next</text>
    <text class="edge-label" x="445" y="86">prev</text>
    <text class="edge-label" x="270" y="170">container_of(p, struct job, queue): back to job A</text>
    <g class="node node--call"><rect x="1" y="10" width="120" height="70" rx="8" /><text x="61" y="45">LIST_HEAD</text></g>
    <g class="node node--proc"><rect x="231" y="10" width="150" height="40" rx="8" /><text x="306" y="30">job A: id</text></g>
    <g class="node node--ok"><rect x="231" y="52" width="150" height="40" rx="8" /><text x="306" y="72">queue</text></g>
    <g class="node node--proc"><rect x="511" y="10" width="150" height="40" rx="8" /><text x="586" y="30">job B: id</text></g>
    <g class="node node--ok"><rect x="511" y="52" width="150" height="40" rx="8" /><text x="586" y="72">queue</text></g>
  </svg>
  <figcaption>A ring of embedded nodes; the head is just another <code>list_head</code></figcaption>
</figure>

## From the node back to the struct

Iterating hands you a pointer to a `list_head`. You want the `job` that contains it. `container_of(ptr, type, member)` (`include/linux/container_of.h`) subtracts the field's offset from the pointer, which the compiler knows. `list_entry()` is the same macro under a list-flavoured name.

```c
/* simplified: what list_entry() boils down to */
struct job *j = container_of(node, struct job, queue);
```

The macro also checks, at compile time, that `ptr` really has the type of `member`. You will see `container_of()` far beyond lists: whenever a callback gets a pointer to an embedded field, it recovers the owner this way (work items, timers, `kobject`s).

## The calls you need

| Call | Effect |
|---|---|
| `LIST_HEAD(name)` / `INIT_LIST_HEAD(&h)` | define or initialize an empty list |
| `list_add(&n, &h)` | insert right after the head: stack order |
| `list_add_tail(&n, &h)` | insert just before the head: queue order |
| `list_del(&n)` | unlink; the node's pointers are poisoned, do not reuse it |
| `list_del_init(&n)` | unlink and re-initialize, so `list_empty(&n)` is true |
| `list_move(&n, &h)` / `list_move_tail()` | unlink and insert elsewhere in one call |
| `list_empty(&h)` | true if the list has no entries |
| <code>list_splice(&a, &h)</code>, <code>list_splice_init()</code> | join list `a` into `h` in O(1); the `_init` form also empties `a` |

All of these are O(1) and need no list traversal; `list_del()` doesn't even need the head, since a node knows both its neighbours. `list_del()` writes the special values `LIST_POISON1` and `LIST_POISON2` into the removed node on purpose, so a use-after-delete crashes quickly.

## Walking a list

```c
struct job *j, *tmp;

list_for_each_entry(j, &queue_head, queue)        /* read only */
	pr_info("job %d\n", j->id);

list_for_each_entry_safe(j, tmp, &queue_head, queue) {
	list_del(&j->queue);                      /* removing: use _safe */
	kfree(j);
}
```

The third argument to the macro is the **field name**, not the type: the macro needs it to do the `container_of()` for you. The `_safe` form saves the next node in `tmp` before the loop body runs, so the body may free the current one. `_reverse` walks backwards. For a one-off use there are `list_first_entry()` and `list_first_entry_or_null()`.

> **Note:** There is no locking in any of this. The list is plain pointers, so two CPUs adding to the same list will corrupt it. Protect it with a lock (see the locking section). The RCU variants, `list_add_rcu()` and `list_for_each_entry_rcu()` in `include/linux/rculist.h`, let readers run without a lock while a writer holds one.

## hlist: half the head

A hash table with 1024 buckets would need 1024 list heads. At 16 bytes each, that is a lot of memory for mostly empty buckets. `struct hlist_head` holds one pointer only, `first`. Its nodes, `struct hlist_node`, hold `next` and a `pprev` that points at *whichever pointer points at me* (so removal can fix up the head without knowing it). Cost: no cheap access to the tail, so no queue. Use `hlist_add_head()`, `hlist_del()` and `hlist_for_each_entry()`. The ready-made table in `include/linux/hashtable.h` is built on these (see the "Choosing" lesson).

## Try it

The kernel's own debug info describes the type. `bpftool` reads it from BTF:

```
$ bpftool btf dump file /sys/kernel/btf/vmlinux | grep -A3 "STRUCT 'list_head'"
[111591] STRUCT 'list_head' size=16 vlen=2
	'next' type_id=22 bits_offset=0
	'prev' type_id=22 bits_offset=64
```

Two pointers, 16 bytes on a 64-bit machine. Many slab caches hold objects that are linked on lists; as root, look at a few of them (the type ID in the first line will differ on your kernel):

```
$ sudo grep -E '^(task_struct|vm_area_struct|kernfs_node_cache) ' /proc/slabinfo | cut -c1-48
task_struct         1248   1648   3904    8    8
vm_area_struct     14160  26945    192   85    4
kernfs_node_cache  43440  46200    136  120    4
```

Each of those structures carries several `list_head` fields.

> **Key idea:** the kernel embeds a `list_head` in your struct and links those fields into a circular ring; `container_of()` turns a node back into its owner. All operations are O(1) and unlocked, so you supply the locking.
