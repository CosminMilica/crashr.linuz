---
title: "kfifo"
order: 2
level: data-structures
summary: "The kernel's ring-buffer queue: free-running in and out counters, power-of-two size, and why one reader plus one writer need no lock."
topics: ["kfifo", "ring buffer", "lock-free"]
takeaways:
  - "A kfifo is a ring buffer in one array, allocated once, so it is safe to fill inside an interrupt handler."
  - "`in` and `out` only increase and may overflow; length is `in - out` and the slot is `counter & mask`."
  - "The size must be a power of two so `& mask` replaces `%`; `kfifo_alloc()` rounds up."
  - "One producer and one consumer need no lock, because each side writes only its own counter."
  - "With several writers use the `_spinlocked` variants, and check the count `kfifo_in()` and `kfifo_out()` return."
---

## A queue in a fixed array

Drivers often need a byte or record queue between two contexts: an interrupt handler fills it, a reader drains it. A linked list would allocate on every insert, which is bad inside an interrupt. A **ring buffer** uses one array, allocated once, and two positions: where the next item goes in, and where the next item comes out. `kfifo` (`include/linux/kfifo.h`, `lib/kfifo.c`) is the kernel's ring buffer.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="A ring of eight slots. Slots 5, 6, 7 and 0 are filled. The out index points at slot 5, the oldest item. The in index points at slot 1, the next free slot. The filled slots are the data between out and in.">
    <defs><marker id="ds-kf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="60" width="80" height="44" rx="6" /><text x="50" y="82">1</text></g>
    <g class="node node--muted"><rect x="94" y="60" width="80" height="44" rx="6" /><text x="134" y="82">2</text></g>
    <g class="node node--muted"><rect x="178" y="60" width="80" height="44" rx="6" /><text x="218" y="82">3</text></g>
    <g class="node node--muted"><rect x="262" y="60" width="80" height="44" rx="6" /><text x="302" y="82">4</text></g>
    <g class="node node--ok"><rect x="346" y="60" width="80" height="44" rx="6" /><text x="386" y="82">5</text></g>
    <g class="node node--ok"><rect x="430" y="60" width="80" height="44" rx="6" /><text x="470" y="82">6</text></g>
    <g class="node node--ok"><rect x="514" y="60" width="80" height="44" rx="6" /><text x="554" y="82">7</text></g>
    <g class="node node--ok"><rect x="598" y="60" width="80" height="44" rx="6" /><text x="638" y="82">0</text></g>
    <path class="edge" d="M386 150V108" marker-end="url(#ds-kf-head)" />
    <path class="edge" d="M50 150V108" marker-end="url(#ds-kf-head)" />
    <text class="edge-label" x="386" y="170">out: oldest item</text>
    <text class="edge-label" x="70" y="170">in: next free slot</text>
    <text class="edge-label" x="470" y="40">filled slots: from out up to in, wrapping past the end</text>
  </svg>
  <figcaption>Eight slots; filled ones are teal. The ring wraps from slot 7 to slot 0</figcaption>
</figure>

## Two counters that never wrap

`struct __kfifo` has `in`, `out`, `mask`, `esize` and `data`. The two counters only ever increase and are allowed to overflow, because the arithmetic is unsigned:

| Question | Answer |
|---|---|
| items stored | `in - out` (`kfifo_len()`) |
| slot to write | `in & mask` |
| slot to read | `out & mask` |
| capacity | `mask + 1` (`kfifo_size()`) |

That is why the size must be a **power of two**: `mask` is `size - 1`, a mask of ones, and `in & mask` is a cheap replacement for `in % size`. If you ask `kfifo_alloc()` for a size that is not a power of two, it rounds up.

## Why one reader and one writer need no lock

The writer touches only `in`; the reader touches only `out`. Each side reads the other's counter but never writes it. In the writer, the order is: copy the data into the buffer, then (after a memory barrier) publish it by updating `in`. The reader checks `in`, copies out, then updates `out`. The worst case is a stale value, and a stale `in` just makes the reader think the fifo is emptier than it is. Nothing is lost.

This is true only for **one** producer and **one** consumer. With two writers, the two `in` updates race and corrupt each other, and `kfifo_reset()` while another side runs is also unsafe. For those cases the kernel gives you `_spinlocked` variants such as `kfifo_in_spinlocked()` and `kfifo_out_spinlocked()`: the same fifo with your spinlock around it.

> **Note:** The book teaches the old `kfifo_get`/`kfifo_put` on a `void *` buffer with a byte count. Today the same names exist but are typed: `kfifo_put()` and `kfifo_get()` move one element, while `kfifo_in()` and `kfifo_out()` move a number of them. The fifo is typed too: macros generate a struct for your element type, so the compiler checks what you put in.

## The API

```c
/* simplified: a fifo of chars, filled in an IRQ, drained in a read() */
static DECLARE_KFIFO(rx, unsigned char, 128);   /* size: power of 2 */

INIT_KFIFO(rx);                                 /* at probe */
kfifo_in(&rx, buf, n);                          /* returns count copied */
got = kfifo_out(&rx, buf, sizeof(buf));         /* returns count read */
pr_info("%u queued\n", kfifo_len(&rx));
```

`DECLARE_KFIFO()` puts the array inside your own struct, so there is no allocation. `DEFINE_KFIFO()` declares and initializes a global one. For a size you know only at run time, use `kfifo_alloc(&fifo, size, GFP_KERNEL)` with `kfifo_free()`. The data moves with `kfifo_in()` and `kfifo_out()`: both copy and return how many elements actually fit, so check the return value. A full fifo accepts fewer, an empty one gives back fewer. If the consumer is user space, `kfifo_to_user()` and `kfifo_from_user()` copy straight to and from a user buffer.

## Try it

A kfifo is in use whenever you read from some character devices, from a serial port or a TTY. You can't see the counters from user space, but you can watch the effect: the kernel log that `dmesg` prints is also a ring buffer, readable as a stream:

```
$ sudo dmesg | tail -2
[ 4122.480317] usb 1-2: new full-speed USB device number 5 using xhci_hcd
[ 4122.611904] input: Logitech USB Receiver as /devices/pci0000:00/...
```

The buffer behind `/dev/kmsg` has a fixed size too (`CONFIG_LOG_BUF_SHIFT`), but it throws away the oldest lines when it fills (it is a different, lock-free ring, `kernel/printk/printk_ringbuffer.c`). A kfifo refuses new data when it is full.

To find a kfifo type in the running kernel's debug info, in your lab VM or on a host with BTF:

```
$ bpftool btf dump file /sys/kernel/btf/vmlinux | grep -A5 "STRUCT '__kfifo'"
[8571] STRUCT '__kfifo' size=24 vlen=5
	'in' type_id=22 bits_offset=0
	'out' type_id=22 bits_offset=32
```

> **Key idea:** a kfifo is a power-of-two array with two free-running counters. Length is `in - out` and slots are `counter & mask`, so one producer and one consumer can share it with no lock.
