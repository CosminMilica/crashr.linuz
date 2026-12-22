---
title: "Reporting bugs"
order: 3
level: community
summary: "How to report a kernel bug so it gets fixed: test the latest mainline, find the right list, what to include, regressions, and security bugs."
topics: ["reporting-issues", "regressions", "bisect", "security"]
takeaways:
  - "Report against mainline: a distribution kernel is patched and old, so report vendor-only bugs to the vendor first."
  - "Send it to the subsystem list and maintainers found with `scripts/get_maintainer.pl -f FILE`."
  - "Include the exact kernel version, numbered steps, the full `dmesg` oops as text, the config and the hardware."
  - "A regression report says which version worked and which broke; a bisect result often turns it into a one-line fix."
  - "Security bugs go privately to security@kernel.org, never to a public list."
---

## A good report is half the fix

Most kernel bugs are fixed by someone who has never seen your machine. What they have is your email. The official guide is `Documentation/admin-guide/reporting-issues.rst`: long, but it opens with a short version. This module is the map.

> **Note:** the guide's first rule is about *which kernel you ran*. Your distribution's kernel is patched and old. Developers care about mainline (and the stable and longterm lines): if you only saw the bug on a vendor kernel, report it to the vendor first.

## The short path

| Step | Do this |
|---|---|
| 1. Check it is a kernel problem | a crash in a user program is usually not one; the kernel log (`dmesg`) shows an `Oops`, `BUG:` or `WARNING:` when it is |
| 2. Try the latest mainline | build or install the newest release (or the newest `-rc`, the guide prefers at least the first one of a cycle). If the bug is gone there, look in git for the fix |
| 3. Search | lore.kernel.org and bugzilla.kernel.org: someone may already have reported it |
| 4. Find where to send it | `scripts/get_maintainer.pl -f <file>` for the file the oops names, or `MAINTAINERS` by hand. Send it to the subsystem list and the maintainers, with `linux-kernel@vger.kernel.org` as a fallback |
| 5. Write the report | see the next lesson |
| 6. Be ready to test | developers will ask you to try a patch or a debug option |

## What to put in the email

One report, one problem, plain text, with a subject that names the subsystem: `[BUG] mm/slub: kernel oops on ...`.

| Include | Where you get it |
|---|---|
| exact kernel version and how you got it | `uname -r`; say if it is a distribution kernel, a mainline build or your own |
| what you did, what you expected, what happened | your words: keep it short and numbered so it can be repeated |
| the kernel log | `dmesg` (or `journalctl -k`); paste the whole oops, not a screenshot |
| the kernel configuration | `/proc/config.gz` or `/boot/config-$(uname -r)` |
| the hardware | `lspci -nn`, CPU model, VM or bare metal |
| reproducibility | always, sometimes, once; a script is gold |
| bisect result | the first bad commit, when you can find it |

If the machine crashed, the oops has symbols only if the kernel kept them; decode it with `scripts/decode_stacktrace.sh` when you have the matching `vmlinux`. `Documentation/admin-guide/bug-hunting.rst` shows how.

## Bisecting

If an older kernel works and a newer one does not, you can find the exact commit: `git bisect` halves the range in about a dozen builds. `Documentation/admin-guide/bug-bisect.rst` walks through it. A bisect result often turns a report that nobody can act on into a one-line fix by the author of that commit.

```
$ git bisect start
$ git bisect bad v7.3
$ git bisect good v7.2
```

Build and boot each commit git offers, then run `git bisect good` or `git bisect bad` until it names the first bad commit. Always finish with `git bisect reset`.

## Regressions are special

A **regression** is something that worked in one release and breaks in the next. The rule of the kernel is that regressions get fixed, and quickly, and that the developers don't blame users for finding them. `Documentation/admin-guide/reporting-regressions.rst` is the short guide. In your report say which version worked and which does not, and that it is a regression. Regression tracking is by a bot named regzbot: the report (or a reply to it) may contain a line such as `#regzbot introduced: v6.13..v6.14`, which makes the bot track it until a fix lands. The kernel's own rules for handling these are in `Documentation/process/handling-regressions.rst`.

## Security bugs are different

If the bug lets someone read memory they should not, escalate privileges or crash the machine from the outside, do **not** post it on a public list. Write to the private list **security@kernel.org**, as `Documentation/process/security-bugs.rst` describes. The security team helps verify it and brings in the maintainers; the document also explains the disclosure timeline and how distributions are told. When unsure, send it privately: that can always be made public later.

## Try it

Read-only, on any Linux system. Collect the facts a report needs:

```
$ uname -r
6.12.0-1-generic
$ ls /boot/config-$(uname -r)
/boot/config-6.12.0-1-generic
$ dmesg --level=err,warn | tail -3
[    2.314] ACPI BIOS Error (bug): Could not resolve symbol [\_SB.PCI0.GFX0], AE_NOT_FOUND
```

Which list would you write to for a bug in `fs/ext4/inode.c`?

```
$ ./scripts/get_maintainer.pl --nogit --nom --nor -f fs/ext4/inode.c
linux-ext4@vger.kernel.org (open list:EXT4 FILE SYSTEM)
```

> **Key idea:** a report names the exact kernel (ideally the latest mainline), the steps, the full log and config, and goes to the subsystem list from `MAINTAINERS`. Regressions and a bisect result get attention fast; security bugs go privately to security@kernel.org.
