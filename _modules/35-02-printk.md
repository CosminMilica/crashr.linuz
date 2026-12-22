---
title: "printk"
order: 2
level: debugging
summary: "Log levels, the four numbers in /proc/sys/kernel/printk, the ring buffer and /dev/kmsg, rate limits, once-only messages and dynamic debug."
topics: ["printk", "pr_debug()", "dynamic debug", "/dev/kmsg"]
takeaways:
  - "`printk()` works everywhere, but each wrong guess about where the bug is costs a rebuild."
  - "The level only filters the console; every message still lands in the ring buffer that `dmesg` and `/dev/kmsg` read."
  - "`echo 7 > /proc/sys/kernel/printk` prints everything on the console, and `echo \"mark\" > /dev/kmsg` marks where your test started."
  - "In hot paths use `printk_ratelimited()` or the `_once` variants to avoid flooding the log."
  - "With `CONFIG_DYNAMIC_DEBUG`, `echo 'file x.c +p' > /proc/dynamic_debug/control` switches `pr_debug()` on at run time."
---

## The first tool

You met `printk()` in [Kernel C]({{ site.baseurl }}{% link _modules/19-05-kernel-c.md %}). It stays the first thing every kernel developer reaches for, because it works everywhere: in an interrupt handler, in the middle of a scheduler path, before the console exists. The price is that a message is a guess about where the bug is, and every wrong guess costs a rebuild. The tools in the next modules reduce that cost.

## Levels

Every message has one of eight levels, defined in `include/linux/kern_levels.h`. You almost never write the `KERN_*` form: the `pr_*()` macros in `include/linux/printk.h` add it for you.

| Level | Macro | Use for |
|---|---|---|
| 0 `KERN_EMERG` | `pr_emerg()` | the system is unusable (panic) |
| 1 `KERN_ALERT` | `pr_alert()` | act now |
| 2 `KERN_CRIT` | `pr_crit()` | critical: hardware failure, `BUG` reports |
| 3 `KERN_ERR` | `pr_err()` | an operation failed |
| 4 `KERN_WARNING` | `pr_warn()` | something looks wrong |
| 5 `KERN_NOTICE` | `pr_notice()` | normal but notable |
| 6 `KERN_INFO` | `pr_info()` | status messages |
| 7 `KERN_DEBUG` | `pr_debug()` | developer noise |

For devices use `dev_err()`, `dev_info()`, `dev_dbg()` (`include/linux/dev_printk.h`): they prefix the driver and device name, so you can tell which of three network cards complained.

## The four numbers

The level decides whether a message also goes to the **console** (screen or serial line). `/proc/sys/kernel/printk` holds four values:

| Position | Name | Meaning |
|---|---|---|
| 1 | `console_loglevel` | messages **more urgent** than this are printed on the console |
| 2 | `default_message_loglevel` | level given to a `printk()` that has none |
| 3 | `minimum_console_loglevel` | the lowest value the first number may be set to |
| 4 | `default_console_loglevel` | the default value of the first number |

With `4 4 1 7` (a common default), warnings (4) are not printed on the console, but errors (3) are. Every message is stored in the log whatever its level; the console number only filters the screen. `echo 7 > /proc/sys/kernel/printk` prints everything; `dmesg -n 7` does the same.

## The ring buffer

All messages go into a ring buffer in memory (`kernel/printk/printk_ringbuffer.c`). When it fills, the oldest records are overwritten, so a boot log can be gone after a day of noise. User space reads it through `/dev/kmsg`:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 135" role="img" aria-label="Kernel code calls pr_info, which stores a record in the ring buffer. Records at or above the console level also go to the consoles. User space reads the buffer through the device file /dev/kmsg: dmesg reads it on demand and journald follows it continuously.">
    <defs><marker id="dbg-pk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 65H179" marker-end="url(#dbg-pk-head)" />
    <path class="edge" d="M341 55L398 32" marker-end="url(#dbg-pk-head)" />
    <path class="edge" d="M341 75L398 98" marker-end="url(#dbg-pk-head)" />
    <path class="edge" d="M540 105H578" marker-end="url(#dbg-pk-head)" />
    <g class="node node--call"><rect x="1" y="45" width="140" height="40" rx="8" /><text x="71" y="65">pr_info(...)</text></g>
    <g class="node node--call"><rect x="181" y="45" width="160" height="40" rx="8" /><text x="261" y="65">ring buffer</text></g>
    <g class="node node--muted"><rect x="400" y="10" width="240" height="40" rx="8" /><text x="520" y="30">consoles (level filter)</text></g>
    <g class="node node--ok"><rect x="400" y="85" width="140" height="40" rx="8" /><text x="470" y="105">/dev/kmsg</text></g>
    <g class="node node--proc"><rect x="580" y="85" width="159" height="40" rx="8" /><text x="659" y="105">dmesg, journald</text></g>
  </svg>
  <figcaption>One buffer, two readers: the console filters by level, <code>/dev/kmsg</code> shows everything</figcaption>
</figure>

`dmesg` prints the buffer; `dmesg -w` follows it. Each read of `/dev/kmsg` returns one record with its level, a sequence number and a microsecond timestamp. This is the book's syslogd and klogd pair, merged: today `journald` reads `/dev/kmsg` itself, so `journalctl -k` shows the same lines. Writing to `/dev/kmsg` (`echo "mark" > /dev/kmsg`) adds a line, handy to mark where your test started.

## Too much output

A message in a hot path can flood the log and slow the machine more than the bug does:

| Macro | Behaviour |
|---|---|
| `printk_ratelimited()`, `pr_err_ratelimited()` | drops messages beyond a burst (default 10 per 5 seconds, per call site) |
| `pr_info_once()`, `pr_warn_once()`, `pr_err_once()` | prints the first time only |
| `WARN_ON_ONCE()` | stack trace, once (see the next module) |

> **Note:** the book suggests cutting noise by testing a condition, such as a user ID, around the `printk()`. It still works, but it needs a rebuild per idea. The last module of this section shows today's replacements.

## Dynamic debug

`pr_debug()` and `dev_dbg()` are normally compiled out. With `CONFIG_DYNAMIC_DEBUG`, every one of them becomes a switch you can flip at run time, per file, function, module or line. The control file lists them all:

```
$ grep -c . /proc/dynamic_debug/control
2845
$ echo 'file drivers/usb/core/hub.c +p' > /proc/dynamic_debug/control
```

`+p` turns the messages on; `-p` turns them off; `+pf` adds the function name, `+pt` the thread ID. To debug early boot, put `dyndbg="module usbcore +p"` on the kernel command line. The query language is in `Documentation/admin-guide/dynamic-debug-howto.rst`. You write `pr_debug()` calls once, leave them in the source, and enable them only when you chase a bug: that is why drivers have so many.

## Try it

```
$ cat /proc/sys/kernel/printk
4	4	1	7
$ dmesg --level=err,warn | tail -2
[ 2.114520] ACPI: PCC probing failed: disabled
[ 14.502911] nvme nvme0: missing or invalid SUBNQN field.
$ echo "test started" | sudo tee /dev/kmsg >/dev/null; dmesg | tail -1
[ 3412.907150] test started
$ sudo ls /proc/dynamic_debug/control
/proc/dynamic_debug/control
```

If the last command fails, your kernel was built without `CONFIG_DYNAMIC_DEBUG`. Enabling messages is safe on a running system; try it in your lab VM first ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})).

> **Key idea:** `printk()` writes to a ring buffer that `/dev/kmsg`, `dmesg` and journald read, while the level and `/proc/sys/kernel/printk` only filter the console. Use rate limits for hot paths, and `pr_debug()` with dynamic debug for messages you want switchable at run time.
