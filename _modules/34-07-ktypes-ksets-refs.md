---
title: "Ktypes, ksets & refs"
order: 7
level: devices-and-modules
summary: "What a kobject needs to be useful: a ktype for behaviour, a kset to group it, and a reference count that decides when it dies."
topics: ["kobj_type", "kset", "kref", "get_device()"]
takeaways:
  - "The ktype is the class (`release`, `sysfs_ops`, `default_groups`); the kset is the collection that decides uevents."
  - "`kobject_init_and_add()` does init and add together; if it fails, drop the reference with `kobject_put()`, never `kfree()`."
  - "`kobject_add()` sends no `add` uevent for a bare kobject, so call `kobject_uevent(kobj, KOBJ_ADD)` yourself."
  - "Take a reference with get before you hand a pointer over; the last put calls `release`, which must free the memory."
  - "Use `kref_get_unless_zero()` for an object that may already be dying."
---

## A kobject alone does little

The [Device model]({{ site.baseurl }}{% link _modules/34-06-device-model.md %}) module showed the kobject as a name, a parent and a count. Two more pointers give it meaning:

| Field | Type | Role |
|---|---|---|
| `ktype` | `const struct kobj_type *` | **how this kind of object behaves**: how to free it, how sysfs reads its files |
| `kset` | `struct kset *` | **which collection it is in**: a group of kobjects, and the place where uevents are decided |

Think of the ktype as the class of an object in an object-oriented language, and the kobject as the instance. All `struct device` objects share one ktype (`device_ktype`); a different kind of object brings its own.

## The ktype

`struct kobj_type` in `include/linux/kobject.h` has three fields you will meet again and again:

| Field | What it does |
|---|---|
| `release` | the destructor: called when the last reference is dropped; **it must free the memory** |
| `sysfs_ops` | `show()` and `store()` entry points: sysfs calls them when a file is read or written |
| `default_groups` | the attribute files every object of this type gets when it is added |

The book lists `default_attrs` here. Today it is `default_groups`, arrays of attribute groups; the sysfs module explains why. A few more optional callbacks (`namespace`, `get_ownership`) help with network namespaces and file ownership.

## The kset

A `struct kset` is a **collection of kobjects**, usually of the same sort. It is a kobject itself (the field is `kobj`), so it shows up as a directory, and the members show up inside it. `/sys/bus/pci/devices` and `/sys/module` are ksets.

The kset also owns `uevent_ops`, a `struct kset_uevent_ops` with three hooks: `filter` (should this member send events at all?), `name` (which subsystem name goes in the event) and `uevent` (add extra variables). That is how the device model decides what udev hears: see the Uevents module.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="A kset contains a list of kobjects. Each kobject points back to its kset and parent, and to one ktype. The ktype supplies release, sysfs_ops and default_groups. The kobject embeds a kref counter and is embedded in a bigger structure.">
    <defs><marker id="kk-rel-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 60H268" marker-end="url(#kk-rel-head)" />
    <path class="edge" d="M268 100H190" marker-end="url(#kk-rel-head)" />
    <path class="edge" d="M470 80H548" marker-end="url(#kk-rel-head)" />
    <path class="edge" d="M369 120V168" marker-end="url(#kk-rel-head)" />
    <text class="edge-label" x="229" y="50">list of</text>
    <text class="edge-label" x="229" y="118">kset</text>
    <text class="edge-label" x="509" y="70">ktype</text>
    <text class="edge-label" x="420" y="150">embedded in</text>
    <g class="node node--call"><rect x="20" y="40" width="170" height="80" rx="8" /><text x="105" y="70">struct kset</text><text x="105" y="94">+ uevent_ops</text></g>
    <g class="node node--proc"><rect x="270" y="40" width="200" height="80" rx="8" /><text x="370" y="68">struct kobject</text><text x="370" y="92">name, parent, kref</text></g>
    <g class="node node--ok"><rect x="550" y="30" width="170" height="100" rx="8" /><text x="635" y="49">kobj_type</text><text x="635" y="73">release</text><text x="635" y="93">sysfs_ops</text><text x="635" y="113">default_groups</text></g>
    <g class="node node--muted"><rect x="270" y="170" width="200" height="60" rx="8" /><text x="370" y="192">struct device,</text><text x="370" y="214">or your own struct</text></g>
  </svg>
  <figcaption>The kobject points to its kset and ktype; the ktype is shared by every object of that kind</figcaption>
</figure>

## Making and adding

| Function | Does |
|---|---|
| `kobject_init(kobj, ktype)` | zero the state, set `kref` to 1, store the ktype |
| `kobject_add(kobj, parent, fmt, ...)` | name it, link it under `parent` (or its kset), create the sysfs directory |
| `kobject_init_and_add(kobj, ktype, parent, fmt, ...)` | both of the above: what you normally call |
| `kobject_create_and_add(name, parent)` | allocate a bare kobject with a default ktype: for a plain directory in `/sys/kernel` |
| `kobject_del(kobj)` | remove from sysfs and the tree, but keep the memory |

> **Note:** `kobject_add()` does not send the `add` uevent. For a `struct device`, `device_add()` sends it. If you add a bare kobject, call `kobject_uevent(kobj, KOBJ_ADD)` yourself when it is ready. Also: if `kobject_init_and_add()` fails, you still own a reference. Release it with `kobject_put()`, never `kfree()`.

## Reference counting

Who frees an object that three drivers and sysfs all hold? Nobody frees it by hand. Each holder takes a **reference**; the last one to let go triggers `release`.

| Level | Take | Drop |
|---|---|---|
| kobject | `kobject_get(kobj)` | `kobject_put(kobj)` |
| device | `get_device(dev)` | `put_device(dev)` |
| plain object | `kref_get(&obj->kref)` | `kref_put(&obj->kref, release_fn)` |

`get_device()` is `kobject_get(&dev->kobj)` and a cast; `put_device()` is `kobject_put()`. A `struct kref` is just a `refcount_t` (see [Atomics]({{ site.baseurl }}{% link _modules/27-01-atomics.md %})): `kref_get()` is `refcount_inc()`, and `kref_put()` is `refcount_dec_and_test()` followed by a call to your release function. `refcount_t` saturates instead of wrapping, so a leak or a double put warns instead of becoming a use-after-free.

Here is the pattern without kobjects, for any object shared by many users:

```c
/* simplified: a refcounted object using struct kref (include/linux/kref.h) */
struct my_obj {
	struct kref ref;
	int data;
};

static void my_obj_release(struct kref *ref)
{
	struct my_obj *o = container_of(ref, struct my_obj, ref);
	kfree(o);                /* release MUST free the memory */
}

/* creation: kref_init(&o->ref);  holders: kref_get(&o->ref);
 * done: kref_put(&o->ref, my_obj_release); */
```

Three rules to keep:

1. **Get before you hand over a pointer**: take the reference in the code that stores the pointer, not later.
2. **The release function frees**: never `kfree()` an object that has been shared. If `release` is missing, the kernel complains (`does not have a release() function, it is broken and must be fixed` in `lib/kobject.c`).
3. **A get on an object that may already be dying** needs `kref_get_unless_zero()`, which refuses when the count has hit zero.

The kobject version is the same, with `kobj_type.release` as the function. That is why a driver's `release` ends with `kfree(container_of(kobj, struct my_dev, kobj))`.

## Try it

The count itself is not exported, but sysfs shows the structure. `/sys/module` is a kset: every directory in it is one kobject, all with the same ktype. A module that is built in has only a few files:

```
$ ls /sys/module/loop/
parameters  uevent
$ ls /sys/module | head -4
8021q
8250
8250_exar
8250_pci
```

For a module loaded at run time, the kernel adds `refcnt` (how many users hold it) and `holders` (modules that depend on it). Try it in your lab VM, with a module that is loaded (here the `loop` module of an x86-64 distro kernel):

```
$ cat /sys/module/loop/refcnt
0
$ ls /sys/module/loop/holders
```

To catch early frees, build the lab kernel with `CONFIG_DEBUG_KOBJECT_RELEASE`: it delays every `release` by a few seconds, so a use after the last `put` shows up. See [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %}).

> **Key idea:** the ktype says how a kind of kobject behaves (above all, `release`), the kset groups members and filters their events, and a `kref` counts holders. Take a reference with `get`, drop it with `put`, and let the last `put` call `release` to free the memory.
