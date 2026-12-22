---
title: "Atomics"
order: 1
level: locking
summary: "atomic_t and friends: indivisible counters without a lock, the ordering variants, compare-and-exchange, and refcount_t for reference counts."
topics: ["atomic_t", "cmpxchg", "memory ordering", "refcount_t"]
takeaways:
  - "`atomic_t` makes read-modify-write one indivisible step, so a lone counter needs no lock."
  - "You can't use `+` on an `atomic_t`; every access goes through a function like `atomic_inc()` or `atomic_read()`."
  - "`atomic_try_cmpxchg()` in a retry loop builds any operation the list lacks."
  - "Value-returning atomics are fully ordered; `atomic_inc()` and `_relaxed` forms are atomic only."
  - "Use `refcount_t`, not `atomic_t`, for reference counts: it saturates and warns instead of wrapping."
---

## The smallest lock is no lock

The previous section showed the classic race: two CPUs read `i`, both add one, both write back, and one increment is lost. For a lone counter, taking a lock around `i++` is heavy. Atomic operations fix it at the CPU level: the read, the change and the write happen as one step that no other CPU can split.

The kernel wraps this in types that the compiler and the reader can both recognize:

| Type | Holds | Where it is defined |
|---|---|---|
| `atomic_t` | a 32-bit `int` | `include/linux/types.h` |
| `atomic64_t` | a 64-bit `s64` | `include/linux/types.h` |
| `atomic_long_t` | a `long`: 32 or 64 bits to match the architecture | `include/linux/types.h`, operations in `include/linux/atomic/atomic-long.h` |

`atomic_t` is a struct with one `int counter`. You can't add to it with `+`: that would not compile, which is the point. Every access goes through a function, so nobody mixes atomic and plain accesses to the same variable by accident. The book's `volatile` is gone from the field; the access functions do what is needed.

## The operations

You will see the same handful of calls again and again. Most kernel counters (packets received, pages allocated, open files) are plain `atomic_inc()` calls, and the kernel's statistics code leans on them because nobody has to wait for anybody.

The names follow a pattern: *operation*, optionally `_return`, `_and_test`, or `fetch_` prefix.

| Call | Does |
|---|---|
| `atomic_read(v)`, `atomic_set(v, i)` | plain load and store of the value |
| `atomic_add(i, v)`, `atomic_sub(i, v)`, `atomic_inc(v)`, `atomic_dec(v)` | change the value, return nothing |
| `atomic_add_return(i, v)`, `atomic_inc_return(v)` | change it and return the **new** value |
| `atomic_fetch_add(i, v)` | change it and return the **old** value |
| `atomic_dec_and_test(v)` | decrement; true if the result is zero |
| `atomic_cmpxchg(v, old, new)` | if the value is `old`, set `new`; always return what was there |
| `atomic_try_cmpxchg(v, &old, new)` | the same, but returns true or false and refreshes `old` on failure |

`atomic64_*` and `atomic_long_*` have the same set. Compare-and-exchange is the building block for anything the list lacks. It is used in a retry loop:

```c
/* simplified: add n to v unless the value is already at max */
int old = atomic_read(v);
do {
	if (old >= max)
		return false;
} while (!atomic_try_cmpxchg(v, &old, old + n));
return true;
```

If another CPU changed `v` between the read and the exchange, `try_cmpxchg` fails, loads the fresh value into `old`, and the loop tries again. There is a plain `cmpxchg()` for ordinary variables too, not only `atomic_t`.

## Atomic does not mean ordered

The book already separates *atomicity* (no half-done update) from *ordering* (what other CPUs see first). Today the kernel names the ordering in the function:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="Three kinds of atomic operation: relaxed ones such as atomic_inc give atomicity only; acquire and release variants order the accesses after or before them; value-returning operations such as atomic_inc_return are fully ordered, like a barrier on both sides.">
    <defs><marker id="lock-at-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 70H271" marker-end="url(#lock-at-head)" />
    <path class="edge" d="M481 70H511" marker-end="url(#lock-at-head)" />
    <g class="node node--muted"><rect x="1" y="40" width="240" height="60" rx="8" /><text x="121" y="62">relaxed</text><text x="121" y="82">atomic_inc, _relaxed</text></g>
    <g class="node node--proc"><rect x="273" y="40" width="208" height="60" rx="8" /><text x="377" y="62">acquire / release</text><text x="377" y="82">one-way fence</text></g>
    <g class="node node--ok"><rect x="513" y="40" width="226" height="60" rx="8" /><text x="626" y="62">fully ordered</text><text x="626" y="82">atomic_inc_return</text></g>
    <text class="edge-label" x="121" y="130">no order for</text>
    <text class="edge-label" x="121" y="150">other memory</text>
    <text class="edge-label" x="377" y="130">_acquire: later accesses stay later</text>
    <text class="edge-label" x="377" y="150">_release: earlier accesses stay earlier</text>
    <text class="edge-label" x="626" y="130">both sides,</text>
    <text class="edge-label" x="626" y="150">default</text>
  </svg>
  <figcaption>From cheapest to strongest guarantee</figcaption>
</figure>

| Variant | Guarantee | Example |
|---|---|---|
| operations that return nothing | atomic only, **relaxed** | `atomic_inc()` |
| default for operations that return a value | **fully ordered** | `atomic_add_return()` |
| `_relaxed` | atomic only | `atomic_add_return_relaxed()` |
| `_acquire` | later accesses can't move before it | `atomic_add_return_acquire()` |
| `_release` | earlier accesses can't move after it | `atomic_dec_return_release()` |

Rule of thumb: a counter that is only counted needs nothing more. A flag or a counter that *publishes* other data needs a value-returning operation, or an explicit barrier. `Documentation/atomic_t.txt` is the authoritative description, and `include/linux/atomic.h` is where all variants are pulled together (generated into `include/linux/atomic/`).

On x86 most of this costs nothing extra, because locked instructions are already full barriers. On arm64 the difference is visible: relaxed, acquire and release map to different instructions.

> **Note:** the book says that on some old architecture only 24 bits of `atomic_t` were usable. That limit is long gone. But `atomic_t` is still signed 32-bit, and a counter that can overflow is a bug.

## refcount_t: counting references

The book's favourite use of `atomic_t` is a reference count: set to 1 at creation, `atomic_inc()` on each new user, `atomic_dec_and_test()` on release, free the object on zero. It works, until a bug brings it to a wrong value. An overflowing count wraps to negative and a use-after-free follows; an underflow frees too early. Both are classic exploit paths.

`refcount_t` (`include/linux/refcount.h`, type in `refcount_types.h`) wraps the same idea in a safer shell:

| `refcount_t` | Behavior |
|---|---|
| `refcount_set()`, `refcount_inc()` | adding to a count that is already zero warns instead of resurrecting the object |
| `refcount_dec_and_test()` | true when the last reference goes; the ordering is right for freeing |
| `refcount_inc_not_zero()` | take a reference only if the object is still alive: the lookup pattern |
| `refcount_dec_and_lock()` | on the last drop, return holding a given spin lock |
| overflow and underflow | the count **saturates** at a reserved value and stays there; `refcount_warn_saturate()` prints a warning |

Saturation leaks the object on purpose: a leak is a bug, but not a security hole. `task_struct` uses it for `usage` (`include/linux/sched.h`). New code with a reference count should use `refcount_t`, not `atomic_t`.

## Try it

Check that these functions are in your running kernel (they appear in stack traces and tracing):

```
$ grep -E ' (refcount_warn_saturate|queued_spin_lock_slowpath)$' /proc/kallsyms
ffff800080b6ae80 T refcount_warn_saturate
ffff8000814d2fc8 T queued_spin_lock_slowpath
```

Most `atomic_*` functions are inline, so they don't appear: they compile into the caller. That is why you can't trace `atomic_inc` with a kprobe. For the hardware's view, in your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})) disassemble a function that uses one, for example `objdump -d` of `kernel/fork.o`, and look for a `lock` prefix such as `lock xadd` (x86-64), or `ldadd` and `ldxr`/`stxr` loops (arm64).

> **Key idea:** `atomic_t` makes one read-modify-write indivisible without a lock; value-returning operations are fully ordered, relaxed ones are not, and `cmpxchg` builds the rest. For reference counts use `refcount_t`, which saturates instead of wrapping.
