---
title: "Cycles & IPC"
order: 3
level: cpus
summary: "Clock rate, how an instruction runs, pipelines, width, SMT, and IPC: the number that says whether a busy CPU is doing real work."
topics: ["clock rate", "pipeline", "SMT", "IPC"]
takeaways:
  - "A faster clock does not help when cycles are mostly stalls waiting for memory."
  - "Reaching main memory costs hundreds of cycles, which is why CPU caches matter."
  - "Pipelines, out-of-order execution and branch prediction keep the CPU busy; a mispredict throws the work away."
  - "A busy SMT sibling typically adds 10 to 30% throughput, not 100%."
  - "Low IPC (under about 0.2 to 0.5) means memory stalls, so fix locality; high IPC (over about 1) means do less work."
---

## Clock rate

The **clock** is a signal that drives all the processor's logic. Each tick is a **CPU cycle**, and an instruction takes one or more cycles. A 3 GHz CPU has 3 billion cycles per second.

Most processors change their clock rate on the fly: faster for performance (turbo), slower to save power, either on their own or when the kernel asks.

> **Note:** a faster clock does not always mean faster work. If the cycles are mostly spent **stalled**, waiting for memory, a faster clock only makes the CPU wait faster.

## Inside an instruction

Each instruction goes through steps, each handled by a part of the CPU called a **functional unit**:

| Step | What happens |
|---|---|
| 1. fetch | read the instruction from memory (in practice, from the L1 instruction cache) |
| 2. decode | work out what it means |
| 3. execute | do the operation |
| 4. memory access | load or store data, if the instruction needs it |
| 5. write-back | put the result in a register, if needed |

Every step takes at least one cycle. Memory access is the slow one: reaching main memory costs hundreds of cycles, and the cycles spent waiting are **stall cycles**. That is why CPU caches matter so much.

## Pipelines

Running the steps one instruction at a time leaves four of the five units idle. A **pipeline** works like an assembly line: while one instruction executes, the next is being decoded and the one after that fetched.

<figure class="flow" style="--w: 680px">
  <svg viewBox="0 0 680 172" role="img" aria-label="Three instructions in a five-stage pipeline. Instruction 1 runs fetch, decode, execute, memory and write-back in cycles 1 to 5. Instruction 2 starts one cycle later and instruction 3 two cycles later, so from cycle 5 on one instruction completes every cycle.">
    <text class="edge-label" x="147" y="16">cycle 1</text>
    <text class="edge-label" x="227" y="16">2</text>
    <text class="edge-label" x="307" y="16">3</text>
    <text class="edge-label" x="387" y="16">4</text>
    <text class="edge-label" x="467" y="16">5</text>
    <text class="edge-label" x="547" y="16">6</text>
    <text class="edge-label" x="627" y="16">7</text>
    <text class="edge-label" x="50" y="55">instr 1</text>
    <text class="edge-label" x="50" y="103">instr 2</text>
    <text class="edge-label" x="50" y="151">instr 3</text>
    <g class="node node--proc"><rect x="110" y="30" width="74" height="40" rx="6" /><text x="147" y="50">fetch</text></g>
    <g class="node node--proc"><rect x="190" y="30" width="74" height="40" rx="6" /><text x="227" y="50">decode</text></g>
    <g class="node node--call"><rect x="270" y="30" width="74" height="40" rx="6" /><text x="307" y="50">exec</text></g>
    <g class="node node--muted"><rect x="350" y="30" width="74" height="40" rx="6" /><text x="387" y="50">mem</text></g>
    <g class="node node--ok"><rect x="430" y="30" width="74" height="40" rx="6" /><text x="467" y="50">write</text></g>
    <g class="node node--proc"><rect x="190" y="78" width="74" height="40" rx="6" /><text x="227" y="98">fetch</text></g>
    <g class="node node--proc"><rect x="270" y="78" width="74" height="40" rx="6" /><text x="307" y="98">decode</text></g>
    <g class="node node--call"><rect x="350" y="78" width="74" height="40" rx="6" /><text x="387" y="98">exec</text></g>
    <g class="node node--muted"><rect x="430" y="78" width="74" height="40" rx="6" /><text x="467" y="98">mem</text></g>
    <g class="node node--ok"><rect x="510" y="78" width="74" height="40" rx="6" /><text x="547" y="98">write</text></g>
    <g class="node node--proc"><rect x="270" y="126" width="74" height="40" rx="6" /><text x="307" y="146">fetch</text></g>
    <g class="node node--proc"><rect x="350" y="126" width="74" height="40" rx="6" /><text x="387" y="146">decode</text></g>
    <g class="node node--call"><rect x="430" y="126" width="74" height="40" rx="6" /><text x="467" y="146">exec</text></g>
    <g class="node node--muted"><rect x="510" y="126" width="74" height="40" rx="6" /><text x="547" y="146">mem</text></g>
    <g class="node node--ok"><rect x="590" y="126" width="74" height="40" rx="6" /><text x="627" y="146">write</text></g>
  </svg>
  <figcaption>Each instruction still takes five cycles, but from cycle 5 on one finishes every cycle</figcaption>
</figure>

Modern CPUs go further:

| Feature | What it does |
|---|---|
| **micro-ops** | the **front end** fetches instructions and splits them into simple micro-operations; the **back end** executes those |
| **out-of-order execution** | later instructions run while an earlier one is stalled, as long as they don't depend on it |
| **branch prediction** | at a conditional jump the CPU guesses which way it goes and keeps working. A wrong guess (a **mispredict**) throws that work away |

Code can help the predictor: the Linux kernel marks rare paths with `likely()` and `unlikely()`.

## Width and size

| Term | Meaning |
|---|---|
| **superscalar** | the CPU has several functional units of the same kind, so more than one instruction moves through each stage per cycle |
| **width** | how many instructions it can handle per cycle. Current server cores are about 4 to 8 wide, depending on the stage |
| **instruction size** | bytes per instruction. x86 (CISC) uses 1 to 15 bytes; 64-bit ARM (RISC) always uses 4 |

## SMT

**Simultaneous multithreading** lets one core run two (or more) hardware threads. When one thread stalls, for example on memory, the core runs instructions from the other. The kernel sees each hardware thread as a CPU.

- Two hardware threads are **not** two cores: they share the core's functional units and caches. A busy sibling typically adds 10 to 30% throughput, not 100%.
- Stall-heavy (memory-bound) work gains the most, because one thread's stalls leave room for the other.
- The scheduler spreads load across cores first, so only one thread per core is busy while there is room.

```
$ cat /sys/devices/system/cpu/smt/control
on
```

Writing `off` there (or booting with `nosmt`) disables SMT. Some operators do this on shared hosts because of side-channel attacks between sibling threads.

## IPC and CPI

**Instructions per cycle** (IPC) says how much real work the CPU does with its cycles. Its inverse is **cycles per instruction** (CPI). Linux tools use IPC; Intel documents often use CPI.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 112" role="img" aria-label="Two CPUs, both 100 percent busy. The first has an IPC of about 1.5 and spends most cycles executing instructions. The second has an IPC of about 0.2 and spends most cycles stalled waiting for memory.">
    <text class="edge-label" x="50" y="34">IPC 1.5</text>
    <text class="edge-label" x="50" y="86">IPC 0.2</text>
    <g class="node node--ok"><rect x="100" y="8" width="460" height="40" rx="8" /><text x="330" y="28">executing instructions</text></g>
    <g class="node node--call"><rect x="564" y="8" width="154" height="40" rx="8" /><text x="641" y="28">stalled</text></g>
    <g class="node node--ok"><rect x="100" y="60" width="110" height="40" rx="8" /><text x="155" y="80">exec</text></g>
    <g class="node node--call"><rect x="214" y="60" width="504" height="40" rx="8" /><text x="466" y="80">stalled, waiting on memory</text></g>
  </svg>
  <figcaption>Both rows show as 100% CPU in top. Only IPC tells them apart</figcaption>
</figure>

| IPC | Usually means | Where to look |
|---|---|---|
| low (under about 0.2 to 0.5) | CPUs are mostly stalled on memory | memory locality, fewer memory accesses, faster memory. A faster clock won't help much |
| high (over about 1) | instructions flow well | do less work: fewer instructions, better algorithms |

What counts as high or low depends on the processor; run known workloads to get a feel for yours. `perf stat` reads IPC from the hardware counters:

```
# perf stat -a -- sleep 10

 Performance counter stats for 'system wide':

    112,804,733,915      cycles
     78,961,226,107      instructions                     #    0.70  insn per cycle

       10.001845209 seconds time elapsed
```

> **Note:** IPC measures how efficiently instructions are processed, not whether they are useful. A new busy loop that spins in registers raises IPC and wastes CPU at the same time. Many cloud VMs don't expose hardware counters; then `perf stat` prints `<not supported>`.

> **Key idea:** CPU time is made of cycles, and many of them may be stalls. IPC tells you whether a busy CPU is computing (high IPC) or waiting for memory (low IPC), which decides what to fix.
