---
title: "The kernel"
order: 3
level: introduction
summary: "What the kernel does: runs processes, hands out memory, drives devices and answers system calls."
topics: ["processes", "memory", "syscalls", "drivers"]
takeaways:
  - "The kernel handles four areas: processes, memory, device drivers and system calls."
  - "A context switch hands the CPU to another process after its time slice, and the kernel runs between slices."
  - "The MMU translates each process's virtual addresses to physical ones using a page table the kernel swaps on every switch."
  - "Every new process starts with `fork()`, a copy of the caller, and then usually `exec()` turns that copy into another program."
---

## 1. What the kernel does

Why start with memory and state? Because almost everything the kernel does revolves around main memory. The kernel splits memory into many pieces, keeps track of the state of each piece at all times, and makes sure every process stays inside its own share.

The kernel is in charge of four areas. They are the four boxes in the kernel layer of the diagram in [Levels and layers]({{ site.baseurl }}{% link _modules/01-01-levels-and-layers.md %}):

| Area | The kernel's job |
|---|---|
| **Processes** | decides which process gets to use the CPU |
| **Memory** | tracks all memory: what each process has, what is shared between processes, and what is free |
| **Device drivers** | operates the hardware, such as a disk, and acts as the interface between it and processes |
| **System calls** | gives processes a way to talk to the kernel |

The next lessons look at each area in turn.

> **Key idea:** the kernel shares out the machine. It hands CPU time, memory and devices to processes, and processes ask it for them through system calls.

## 2. Process management and context switches

**Process management** means starting, pausing, resuming, scheduling and stopping processes. Starting and stopping are simple. The interesting part is how processes share the CPU.

On a modern system many processes seem to run at the same time, like a browser and a spreadsheet. On a CPU with one core, only one process can actually use it at any moment. Each process runs for a tiny fraction of a second, a **time slice**, then pauses so another one can run. Handing the CPU from one process to another is a **context switch**. The slices are so short that you can't notice them, so everything looks simultaneous. That is **multitasking**.

The kernel does the context switching. When a process's time slice runs out:

1. A timer in the CPU interrupts the process, switches the CPU to kernel mode and hands control to the kernel.
2. The kernel saves the current state of the CPU and memory, so the process can resume later.
3. It handles anything that came up during the slice, such as input and output (I/O).
4. It picks the next process from the list of processes that are ready to run.
5. It prepares memory and the CPU for that process, and sets how long its time slice will last.
6. It switches the CPU to user mode and hands control to the process.

This also answers the question of **when the kernel runs**: between time slices, during the context switch.

With several CPUs, which is most machines today, several processes really do run at the same time, and the kernel doesn't strictly need to give up its CPU to let a process run on another one. It still goes through these steps on every CPU to keep them all busy.

## 3. Memory management and virtual memory

During every context switch the kernel also has to manage memory, and it must keep these rules:

- The kernel has a private area of memory that user processes can't access.
- Each process gets its own section of memory, and no process may access another's private memory.
- Processes can share memory, and some memory can be read-only.
- The system can use more memory than is physically present, by using disk space as extra memory.

The CPU helps. Modern CPUs have a **memory management unit (MMU)** that makes **virtual memory** possible. A process never uses physical memory addresses directly. The kernel sets up each process as if it had the whole machine to itself. When a process accesses its memory, the MMU translates the address the process sees into a real physical address, using a **memory address map**.

The kernel creates and maintains that map, and swaps it on every context switch, from the outgoing process to the incoming one.

> **Note:** the memory address map is implemented as a **page table**.

## 4. Device drivers

Devices are usually accessible only in kernel mode, because a process doing the wrong thing, like asking a device to power off, could crash the whole machine.

The hard part is that devices rarely share a programming interface, even when they do the same job (two different network cards, for example). That is why **device drivers** have traditionally lived in the kernel: they hide those differences and give processes one uniform interface.

## 5. System calls

**System calls** (syscalls) do work that a process can't do well, or at all, on its own. Opening, reading and writing files all go through system calls.

Two system calls explain how every program starts:

| System call | What the kernel does |
|---|---|
| `fork()` | creates a nearly identical copy of the calling process |
| `exec(program)` | loads and starts `program`, replacing the current process |

Except for `init`, every new user process starts with `fork()`, and most of the time the copy then calls `exec()` to run a different program. When you type `ls` in a terminal, the shell forks a copy of itself, and that copy calls `exec(ls)` and becomes `ls`:

<figure class="flow">
  <svg viewBox="0 0 730 130" role="img" aria-label="The shell calls fork(), which leaves the shell running and creates a copy of the shell. The copy calls exec(ls) and becomes ls.">
    <defs>
      <marker id="flow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker>
    </defs>
    <path class="edge" d="M90 32H128" marker-end="url(#flow-head)" />
    <path class="edge" d="M230 32H288" marker-end="url(#flow-head)" />
    <path class="edge" d="M255 32V98H288" marker-end="url(#flow-head)" />
    <path class="edge" d="M440 98H478" marker-end="url(#flow-head)" />
    <path class="edge" d="M600 98H638" marker-end="url(#flow-head)" />
    <g class="node node--proc"><rect x="1" y="12" width="88" height="40" rx="8" /><text x="45" y="32">shell</text></g>
    <g class="node node--call"><rect x="130" y="12" width="100" height="40" rx="8" /><text x="180" y="32">fork()</text></g>
    <g class="node node--proc"><rect x="290" y="12" width="88" height="40" rx="8" /><text x="334" y="32">shell</text></g>
    <g class="node node--proc"><rect x="290" y="78" width="150" height="40" rx="8" /><text x="365" y="98">copy of shell</text></g>
    <g class="node node--call"><rect x="480" y="78" width="120" height="40" rx="8" /><text x="540" y="98">exec(ls)</text></g>
    <g class="node node--proc"><rect x="640" y="78" width="88" height="40" rx="8" /><text x="684" y="98">ls</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>process <span class="flow-key flow-key--call"></span>system call</figcaption>
</figure>

> **Note:** the parentheses come from how system calls are written in C. You don't need to know C: a system call is simply a process asking the kernel for something. `exec()` is actually a whole family of similar calls.

### Pseudodevices

The kernel also offers **pseudodevices**: they look like devices to a process, but they are pure software. They could live outside the kernel, but are kept there for practical reasons. The random number generator `/dev/random`, for example, would be hard to make secure as a normal process. Opening a pseudodevice is itself a system call, so processes can't avoid system calls entirely.

> **Deeper:** how the kernel does this, in Part II: [Kernel at work]({{ site.baseurl }}{% link _modules/18-03-kernel-at-work.md %}), [Multitasking]({{ site.baseurl }}{% link _modules/21-01-multitasking.md %}), [Pages & folios]({{ site.baseurl }}{% link _modules/29-01-pages-and-folios.md %}).

> **Key idea:** a process can't touch the CPU schedule, physical memory or devices directly. It runs in its time slice, sees only its own virtual memory, and asks the kernel for everything else through system calls.
