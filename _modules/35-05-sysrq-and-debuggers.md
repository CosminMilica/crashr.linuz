---
title: "SysRq & debuggers"
order: 5
level: debugging
summary: "Magic SysRq for a stuck machine, then real debuggers: kgdb and kdb, gdb against QEMU with the kernel's helper scripts, and drgn."
topics: ["SysRq", "kgdb", "gdb", "drgn"]
takeaways:
  - "Magic SysRq works even when user space is dead; on a server write the letter to `/proc/sysrq-trigger` instead."
  - "For a hang, `w` shows tasks stuck in `D` sleep and `l` shows what every CPU is doing; read the output with `dmesg`."
  - "The classic recovery for a stuck but live machine is `s`, `u`, `b`: sync, remount read-only, reboot."
  - "In the lab, QEMU's gdb server plus `vmlinux` gives you `lx-dmesg` and `lx-ps`; boot with `nokaslr` so addresses match."
  - "drgn reads live kernel memory from `/proc/kcore` or a kdump file without stopping anything."
---

## Magic SysRq

When the machine hangs, the keyboard may still work: the kernel listens for the key combination **Alt + SysRq + a letter** below the ordinary keyboard handling, so it fires even if user space is dead. On a server, or inside a VM, you write the letter to `/proc/sysrq-trigger` instead. It needs `CONFIG_MAGIC_SYSRQ` (`lib/Kconfig.debug`).

`/proc/sys/kernel/sysrq` controls which functions the *keyboard* may use: `0` none, `1` all, or a bitmask. Writes to `/proc/sysrq-trigger` bypass the mask (only root can write there).

| Bit | Allows |
|---|---|
| 2 | console log level (keys `0`-`9`) |
| 4 | keyboard control (`k`, `r`) |
| 8 | dumps: `l`, `m`, `p`, `t`, `w`, and others |
| 16 | sync (`s`) |
| 32 | remount read-only (`u`) |
| 64 | signal processes (`e`, `i`, `f`) |
| 128 | reboot, power off (`b`, `o`) |

The keys you will use, as listed in `Documentation/admin-guide/sysrq.rst`:

| Key | Action | Safe? |
|---|---|---|
| `t` | dump every task and its stack | yes |
| `w` | dump tasks in uninterruptible `D` sleep: the hung ones | yes |
| `l` | stack backtrace of every active CPU: who is spinning | yes |
| `m` | memory info | yes |
| `d` | list held locks (needs lockdep) | yes |
| `s` | sync filesystems | yes |
| `u` | remount all read-only | after `s` |
| `b` | reboot at once, no sync | last step |
| `c` | trigger a crash, for kdump | deliberate |

The classic recovery when a machine is stuck but alive is `s`, `u`, `b`: save data, then reboot. The output of `t`, `w` and `l` goes to the log, so read it with `dmesg`. For a hang, `w` and `l` usually answer "who is stuck, and where".

## Debuggers: the book's saga

The book tells how kernel developers fought for years over whether the kernel should have a debugger at all, and how kgdb stayed out of the tree for a long time. That story ended: kgdb is in the tree today, and so is a better route for most people, which is to run the kernel in a VM and attach an ordinary debugger from outside.

## kgdb and kdb

`CONFIG_KGDB` (`lib/Kconfig.kgdb`) builds a debug stub into the kernel. A second machine runs gdb and talks to the stub over a serial line (`kgdboc=` on the command line). The target stops while gdb has control: you set breakpoints, read memory, step. `CONFIG_KGDB_KDB` adds **kdb**, a small command interpreter on the target's own console, with no second machine: it lists processes (`ps`), prints the log (`dmesg`), reads memory. Both are described in `Documentation/process/debugging/kgdb.rst`. They need real hardware setup, so you meet them mostly on embedded boards.

## gdb against QEMU

In your lab VM, the easiest debugger is the one QEMU already has. QEMU can expose a gdb server and wait for you:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 120" role="img" aria-label="gdb in the lab VM loads vmlinux for the symbols and connects to port 1234 of QEMU, which runs the guest kernel paused at boot. The lx helper commands read the guest's memory through that connection.">
    <defs><marker id="dbg-gdb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 40H258" marker-end="url(#dbg-gdb-head)" />
    <path class="edge" d="M451 40H508" marker-end="url(#dbg-gdb-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="200" height="40" rx="8" /><text x="101" y="40">gdb vmlinux</text></g>
    <g class="node node--call"><rect x="260" y="20" width="191" height="40" rx="8" /><text x="355" y="40">QEMU gdb stub</text></g>
    <g class="node node--ok"><rect x="510" y="20" width="229" height="40" rx="8" /><text x="624" y="40">guest kernel (paused)</text></g>
    <text class="edge-label" x="230" y="90">target remote :1234</text>
    <text class="edge-label" x="480" y="90">-s -S</text>
  </svg>
  <figcaption><code>-s</code> opens the stub on TCP 1234, <code>-S</code> starts the guest stopped</figcaption>
</figure>

Build the kernel with debug info and `CONFIG_GDB_SCRIPTS`, keep `CONFIG_DEBUG_INFO_REDUCED` off, and boot with `nokaslr` so addresses match the file. Then run gdb on `vmlinux`, connect with `target remote :1234`, set a breakpoint (`hbreak start_kernel`) and continue. The kernel tree's `scripts/gdb/` adds commands that understand kernel structures, loaded through `vmlinux-gdb.py`:

| Command | Shows |
|---|---|
| `lx-dmesg` | the log buffer, even before any console works |
| `lx-ps` | the task list |
| `lx-symbols` | reloads symbols for loaded modules |
| `lx-lsmod` | loaded modules |

Check `apropos lx` for more. The setup is in `Documentation/process/debugging/gdb-kernel-debugging.rst`. Plain QEMU takes the two flags directly; if you boot with `vng`, check `vng --help` for how it passes extra QEMU arguments.

## drgn

**drgn** is a Python library outside the kernel tree. It reads kernel memory, live from `/proc/kcore` or from a kdump file, and knows the types from the debug info. You can write `for t in for_each_task(prog): ...` and walk `task_struct` lists without stopping anything. Good for "what is in this list on a running server" questions.

## Try it

SysRq output is read from the log. In your lab VM only ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})):

```
$ cat /proc/sys/kernel/sysrq
176
# echo w > /proc/sysrq-trigger
# dmesg | tail -3
[  102.411987] sysrq: Show Blocked State
[  102.412210] task:kworker/u8:3    state:D stack:0     pid:211   tgid:211   ppid:2      flags:0x00004000
```

An empty list after `Show Blocked State` is the good result: no task is stuck in `D`. `echo t` prints much more.

> **Key idea:** SysRq gives you answers from a hung machine with one letter (`w` for stuck tasks, `l` for CPUs, `s u b` to leave). For deeper work, run the kernel in QEMU and attach gdb with the `lx-` helpers, or read live memory with drgn.
