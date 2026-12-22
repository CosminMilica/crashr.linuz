---
title: "Crossing over"
order: 3
level: system-calls
summary: "From the syscall or svc instruction to the handler and back: entry code, registers, the dispatch switch, and what makes the trip expensive."
topics: ["entry_SYSCALL_64", "do_syscall_64()", "pt_regs", "KPTI"]
takeaways:
  - "On x86-64 the `syscall` instruction jumps to `entry_SYSCALL_64`; on arm64 `svc #0` enters the exception vectors."
  - "The number and up to six arguments travel in registers (`rax`, then `rdi`, `rsi`, `rdx`, `r10`, `r8`, `r9`); result in `rax`."
  - "The path: save `pt_regs`, run entry work (ptrace, seccomp, tracepoints), dispatch by number, run the handler, exit work, `sysret`."
  - "Each crossing costs more since the CPU fixes (KPTI, branch flushes), so the cure is crossing less often."
  - "Cross less with the vDSO, bigger or batched calls like `readv()`, `mmap()` and io_uring."
---

## From int $0x80 to syscall

A program can't call a kernel function: kernel memory isn't mapped for it, or is mapped as off limits. It has to ask the CPU to switch to kernel mode and jump to an address the kernel chose in advance. How it asks has changed since the book:

| Then and now | Instruction | Where the CPU jumps |
|---|---|---|
| 32-bit x86, the book's main example | `int $0x80`, a software interrupt (vector 128) | the interrupt table entry for 128 |
| 32-bit x86, faster path the book mentions | `sysenter` | an address in a CPU register |
| **x86-64 today** | `syscall` | the address in the `MSR_LSTAR` register: `entry_SYSCALL_64` |
| **arm64** | `svc #0` (supervisor call) | the exception vector table (`vectors` in `arch/arm64/kernel/entry.S`) |

On x86-64, the kernel writes `entry_SYSCALL_64` into `MSR_LSTAR` on every CPU at boot (`idt_syscall_init()` in `arch/x86/kernel/cpu/common.c`). `int $0x80` still works there, but only as a compatibility path for 32-bit programs (`arch/x86/entry/entry_64_compat.S`, controlled by the `ia32_emulation=` boot parameter). Newer Intel CPUs add **FRED** (`CONFIG_X86_FRED`), a cleaner event delivery mechanism; with it, system calls arrive through `fred_entry_from_user()` but end up in the same `do_syscall_64()`.

## Registers carry everything

The number and up to six arguments travel in registers, and so does the result. The kernel defines this per architecture, and the C library follows it:

| | Number | Arguments 1 to 6 | Result |
|---|---|---|---|
| x86-64 | `rax` | `rdi`, `rsi`, `rdx`, `r10`, `r8`, `r9` | `rax` |
| arm64 | `x8` | `x0` to `x5` | `x0` |
| 32-bit x86 | `eax` | `ebx`, `ecx`, `edx`, `esi`, `edi`, `ebp` | `eax` |

The odd one is `r10` on x86-64: the C calling convention would use `rcx`, but the `syscall` instruction overwrites `rcx` with the return address (and `r11` with the flags), so the fourth argument moves. Six is the limit (`SYSCALL_DEFINE_MAXARGS` in `include/linux/syscalls.h`); anything bigger is passed as a pointer to a structure in user memory. The book's i386 trick of passing a pointer for the sixth argument is gone: `ebp` carries it.

## The path through the kernel

Follow `write(1, buf, 3)` on x86-64:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 420" role="img" aria-label="In user mode, the program calls write and the C library wrapper loads rax with 1 and runs the syscall instruction. In kernel mode, entry_SYSCALL_64 saves registers, switches page tables and stacks; do_syscall_64 runs the entry work such as seccomp, ptrace and tracepoints; x64_sys_call switches on the number; __x64_sys_write does the work. The result returns to user mode with sysret, and the wrapper hands the program the result or -1 with errno.">
    <defs><marker id="sc-cross-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="740" height="110" rx="10" />
    <rect class="band" x="0" y="130" width="740" height="290" rx="10" />
    <text class="band-label" x="14" y="16">user mode</text>
    <text class="band-label" x="14" y="146">kernel mode</text>
    <path class="edge" d="M301 48H418" marker-end="url(#sc-cross-head)" />
    <path class="edge" d="M418 72H303" marker-end="url(#sc-cross-head)" />
    <path class="edge" d="M560 85V158" marker-end="url(#sc-cross-head)" />
    <path class="edge" d="M560 200V228" marker-end="url(#sc-cross-head)" />
    <path class="edge" d="M560 270V298" marker-end="url(#sc-cross-head)" />
    <path class="edge" d="M560 340V368" marker-end="url(#sc-cross-head)" />
    <path class="edge" d="M701 390H728V60H703" marker-end="url(#sc-cross-head)" />
    <text class="edge-label" x="360" y="40">call</text>
    <text class="edge-label" x="360" y="92">result or -1+errno</text>
    <text class="edge-label" x="512" y="126">syscall</text>
    <text class="edge-label" x="688" y="126">sysret</text>
    <text class="edge-label" x="215" y="184">save registers, KPTI page tables, kernel stack</text>
    <text class="edge-label" x="215" y="254">entry work: seccomp, ptrace, tracepoints, audit</text>
    <text class="edge-label" x="215" y="324">check the number, switch to the handler</text>
    <text class="edge-label" x="215" y="394">the real work; result in regs-&gt;ax</text>
    <g class="node node--proc"><rect x="40" y="40" width="260" height="40" rx="8" /><text x="170" y="60">write(1, buf, 3)</text></g>
    <g class="node node--muted"><rect x="420" y="40" width="280" height="40" rx="8" /><text x="560" y="60">libc: rax=1; syscall</text></g>
    <g class="node node--call"><rect x="420" y="160" width="280" height="40" rx="8" /><text x="560" y="180">entry_SYSCALL_64</text></g>
    <g class="node node--call"><rect x="420" y="230" width="280" height="40" rx="8" /><text x="560" y="250">do_syscall_64()</text></g>
    <g class="node node--call"><rect x="420" y="300" width="280" height="40" rx="8" /><text x="560" y="320">x64_sys_call()</text></g>
    <g class="node node--ok"><rect x="420" y="370" width="280" height="40" rx="8" /><text x="560" y="390">__x64_sys_write()</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user mode <span class="flow-key flow-key--call"></span>kernel mode</figcaption>
</figure>

1. **`entry_SYSCALL_64`** (`arch/x86/entry/entry_64.S`) runs with almost nothing set up. It swaps in the kernel's per-CPU data (`swapgs`), switches to the kernel page tables if KPTI is on (`SWITCH_TO_KERNEL_CR3`), loads this task's kernel stack and pushes the user registers onto it as a `struct pt_regs`. The saved `ax` is preset to `-ENOSYS`, so a call that is skipped later returns that.
2. **`do_syscall_64()`** (`arch/x86/entry/syscall_64.c`) shifts the stack by a small random offset (`CONFIG_RANDOMIZE_KSTACK_OFFSET`), enables interrupts and runs the **entry work** when a task has any flagged: syscall user dispatch, ptrace (this is where `strace` stops the task), seccomp, the `raw_syscalls:sys_enter` tracepoint and audit (`syscall_trace_enter()` in `include/linux/entry-common.h`). Any of them can skip the call.
3. **`x64_sys_call()`** checks the number against `NR_syscalls`, clamps it with `array_index_nospec()` so a mispredicted branch can't read past the table, and runs a `switch` generated from `syscall_64.tbl`: `case 1: return __x64_sys_write(regs);`. Unknown numbers hit `default:`, which is `sys_ni_syscall`.
4. **The handler** does the work and returns a `long`, stored in `regs->ax`.
5. **`syscall_exit_to_user_mode()`** handles exit work: pending signals, a reschedule if one is due, the `sys_exit` tracepoint. Then the kernel returns with the fast `sysret` instruction, or with the slower `iret` if the saved state isn't safe for `sysret`.

> **Note:** the book's handler did `call *sys_call_table(,%rax,8)`: an indirect jump through an array of function pointers. Indirect jumps are what Spectre-style attacks steer, so newer x86 kernels use the `switch` of direct calls instead. The array is still built, but as the comment in `arch/x86/entry/syscall_64.c` says, only tracing uses it. arm64 still dispatches through its table, in `invoke_syscall()` (`arch/arm64/kernel/syscall.c`), also clamped with `array_index_nospec()`.

On arm64 the same steps have other names: `el0t_64_sync_handler()` sees a supervisor-call exception, `el0_svc()` and `do_el0_svc()` read the number from `x8`, and `invoke_syscall()` calls the handler (`arch/arm64/kernel/entry-common.c` and `syscall.c`).

## What a syscall costs

The book called Linux syscalls fast, and the mode switch itself still is: well under a microsecond. But it was never the whole cost, and since 2018 the CPU security fixes have added more. See [Linux & BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}) for Meltdown and KPTI from the performance side.

| Cost | Where it comes from |
|---|---|
| the mode switch | saving and restoring registers, switching stacks |
| **KPTI** (`CONFIG_MITIGATION_PAGE_TABLE_ISOLATION`) | two page table switches per call on CPUs affected by Meltdown; PCID limits the TLB damage |
| other mitigations | branch predictor flushes and buffer clears on entry and exit (`IBRS_ENTER`, `UNTRAIN_RET`, `CLEAR_BRANCH_HISTORY`, `CLEAR_CPU_BUFFERS` in `entry_64.S`), only on CPUs that need them |
| entry work | each seccomp filter runs on every call; ptrace (strace) stops the task twice per call |
| cold caches | the kernel's code and data evict the program's from caches and TLBs |

The fix is rarely a faster crossing. It is crossing less often:

| Way around | How it saves crossings |
|---|---|
| **vDSO** | time and CPU number read in user mode, no crossing at all |
| **bigger and batched calls** | one `read()` of 128 KiB instead of 32 of 4 KiB; `readv()`/`writev()`, `sendmmsg()`/`recvmmsg()` move many buffers per call |
| **`mmap()`** | after the mapping, file data is read with plain memory loads |
| **io_uring** | requests and results go through rings shared with the kernel; one `io_uring_enter()` submits many, and with `IORING_SETUP_SQPOLL` a kernel thread polls the ring so no call is needed |

[Into the kernel]({{ site.baseurl }}{% link _perf/03-02-into-the-kernel.md %}) covers measuring syscall rates on a busy system.

## Try it

`/proc/PID/syscall` shows the call a task is in right now: the number, six arguments, then the stack pointer and program counter. Here `cat` is reading the file itself, so it is in `read` (0 on x86-64; 63 on arm64), on fd 3, with a 128 KiB buffer:

```
$ cat /proc/self/syscall
0 0x3 0x7f1d2c3b4000 0x20000 0x22 0x0 0x0 0x7ffd9e4a3b58 0x7f1d2c5147e2
```

Count how many times a small command crosses over:

```
$ strace -c ls / > /dev/null
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ----------------
 66.22    0.000049          24         2           getdents64
 20.27    0.000015           1         8           close
--snip--
  0.00    0.000000           0        14           mmap
  0.00    0.000000           0         1           execve
------ ----------- ----------- --------- --------- ----------------
100.00    0.000074           1        74         6 total
```

Which mitigations does your CPU need? This older Intel CPU needs several, and each adds work to every crossing; newer CPUs print `Not affected` for most:

```
$ grep . /sys/devices/system/cpu/vulnerabilities/{meltdown,spectre_v2,retbleed}
/sys/devices/system/cpu/vulnerabilities/meltdown:Mitigation: PTI
/sys/devices/system/cpu/vulnerabilities/spectre_v2:Mitigation: IBRS; IBPB: conditional; STIBP: conditional; RSB filling; PBRSB-eIBRS: Not affected; BHI: Not affected
/sys/devices/system/cpu/vulnerabilities/retbleed:Mitigation: IBRS
```

As root, a bpftrace one-liner on the entry tracepoint counts calls per program system-wide, far cheaper than strace (it needs the `bpftrace` package and a kernel with BTF, which current distribution kernels have; see [bpftrace one-liners]({{ site.baseurl }}{% link _perf/15-02-bpftrace-one-liners.md %})). Press `Ctrl-C` after a few seconds:

```
# bpftrace -e 'tracepoint:raw_syscalls:sys_enter { @[comm] = count(); }'
Attaching 1 probe...
^C
@[sshd]: 212
@[systemd-journal]: 940
@[containerd]: 3925
@[dockerd]: 4614
```

> **Key idea:** an instruction (`syscall`, `svc`) switches the CPU to kernel mode at a fixed entry point; the entry code saves the registers, runs checks such as seccomp and ptrace, picks the handler by number and returns the result in a register. Each crossing costs more than it used to, so fast programs make fewer of them.
