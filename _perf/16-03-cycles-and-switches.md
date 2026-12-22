---
title: "Cycles & switches"
order: 3
level: case-study
summary: "PMCs show the VM gets 2.6 times less work out of each CPU cycle and misses its last-level cache far more; a software event shows 2 million context switches per second."
topics: ["pmcarch", "perf stat", "IPC", "context switches"]
takeaways:
  - "A busy CPU is not a productive one; IPC from PMCs shows how much work each cycle does."
  - "IPC was 0.58 on the VM vs 1.52 on the host, with a 30% vs 90% last-level cache hit ratio."
  - "`perf stat -e cycles,instructions,cache-references,cache-misses` reads the same counters; it prints the miss ratio."
  - "Software events work on any VM: `perf stat -e cs -p PID -I 1000` showed about 2 million switches a second vs 1 thousand."
  - "Many cloud VMs expose no PMCs at all, so this comparison needed boxes that allowed it."
---

## Why PMCs next

`mpstat` says how long the CPUs are busy, not how much work they do while busy. A CPU stalled on memory looks exactly as busy as one doing useful work. The hardware counters (PMCs) tell the two apart through **IPC**, instructions per cycle (see [Cycles & IPC]({{ site.baseurl }}{% link _perf/06-03-cycles-and-ipc.md %})). The cache sizes from the previous step make this the obvious next question.

> **Note:** many cloud VMs expose no PMCs at all. On AWS, a basic set is usually available only on the largest instance sizes and bare-metal ones. This comparison was possible because both boxes allowed it.

## pmcarch

`pmcarch` (from the pmc-cloud-tools repository, Intel only) prints the basic architectural counters for a process every interval:

```
vm# ./pmcarch -p 4127 10
K_CYCLES   K_INSTR    IPC BR_RETIRED   BR_MISPRED  BMR% LLCREF      LLCMISS      LLC%
1004318227 581946210 0.58 127716034511 2448310922  1.92 16021440313 11287103112 29.55
997102548  569833114 0.57 124380927845 2391044105  1.92 15873320019 11019455870 30.58

host# ./pmcarch -p 2210745 10
K_CYCLES   K_INSTR    IPC BR_RETIRED   BR_MISPRED  BMR% LLCREF      LLCMISS      LLC%
151208744  229871340 1.52 47302118640  662229660   1.40 9010233871  927054102   89.71
146530218  225657402 1.54 46411877302  635842719   1.37 8873105448  853712040   90.38
```

| Column | VM | Host | Reading |
|---|---|---|---|
| `IPC` | 0.58 | 1.52 | **2.6 times** less work per cycle on the VM |
| `BMR%` (branch mispredicts) | 1.9% | 1.4% | close enough: branch prediction is not the cause |
| `LLC%` (last-level cache **hit** ratio) | 30% | 90% | the VM goes to main memory for most cache references |

A 2.6x lower IPC is close to the size of the gap. Combined with the queueing found earlier, the numbers now cover 3 to 4 times.

You don't need `pmcarch`: `perf stat` reads the same counters on any recent kernel. On Intel, `cache-references` and `cache-misses` are the last-level cache events `pmcarch` uses:

```
vm# perf stat -e cycles,instructions,cache-references,cache-misses -p 4127 -I 10000
#           time             counts unit events
    10.010334917    1,002,816,330,412      cycles
    10.010334917      578,224,904,118      instructions        #    0.58  insn per cycle
    10.010334917       15,960,227,401      cache-references
    10.010334917       11,214,871,550      cache-misses        #   70.27% of all cache refs
```

perf prints the **miss** ratio: 70% misses is the same 30% hit ratio. More options are in [perf & PMCs]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %}).

## Why so many cache misses?

Two things lower the VM's IPC: busy SMT siblings sharing each core, and the poor cache hit ratio. For the hit ratio there are three suspects:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Three suspects lower the last-level cache hit ratio to 30 percent: a smaller cache of 33 MiB, the whole app running instead of one component, and possibly frequent context switches. The low hit ratio causes memory stalls and an IPC of 0.58. Busy SMT siblings also lower IPC.">
    <defs><marker id="cycsw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M232 30L298 88" marker-end="url(#cycsw-head)" />
    <path class="edge" d="M232 100H298" marker-end="url(#cycsw-head)" />
    <path class="edge" d="M232 170L298 112" marker-end="url(#cycsw-head)" />
    <path class="edge" d="M482 100H558" marker-end="url(#cycsw-head)" />
    <path class="edge" d="M482 170H659V122" marker-end="url(#cycsw-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="230" height="40" rx="8" /><text x="116" y="30">smaller LLC: 33 MiB</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="230" height="40" rx="8" /><text x="116" y="100">whole app, more code</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="230" height="40" rx="8" /><text x="116" y="170">context switches?</text></g>
    <g class="node node--call"><rect x="300" y="80" width="180" height="40" rx="8" /><text x="390" y="100">LLC hit 30%</text></g>
    <g class="node node--muted"><rect x="300" y="150" width="180" height="40" rx="8" /><text x="390" y="170">busy SMT sibling</text></g>
    <g class="node node--call"><rect x="560" y="80" width="198" height="40" rx="8" /><text x="659" y="100">stalls: IPC 0.58</text></g>
  </svg>
  <figcaption>The first two suspects are already known; the third needs measuring</figcaption>
</figure>

| Suspect | Status |
|---|---|
| a smaller L3 (33 vs 45 MiB per socket) | known from `lscpu` |
| the VM runs the whole app, the container one component: more code and data to cache | known from the problem statement |
| CPU saturation causes frequent context switches, so threads and kernel code keep pushing each other out of the caches | needs measuring |

## Software events: context switches

A context switch is counted by the kernel itself, so `perf stat` can count it as a **software event**. Unlike PMCs, software events work on any VM.

```
vm# perf stat -e cs -p 4127 -I 1000
#           time             counts unit events
     1.001022415          2,031,877      cs
     2.002114806          1,986,402      cs
     3.003201559          2,118,550      cs
^C   3.512210703          1,004,117      cs

host# perf stat -e cs -p 2210745 -I 1000
#           time             counts unit events
     1.001310442              1,108      cs
     2.002590117              1,244      cs
     3.003871925                962      cs
^C   3.488129774                517      cs
```

| Option | Meaning |
|---|---|
| `-e cs` | the `context-switches` software event |
| `-p PID` | all threads of that process; `-a` for the whole system instead |
| `-I 1000` | print every 1000 ms |

About **2 million** switches per second on the VM against about **1 thousand** on the host: three orders of magnitude. The `cs` column of `vmstat 1` would have shown the same thing system-wide, and it also explains part of the VM's high `%sys`. Every switch runs scheduler code and puts a different thread's code and data on the CPU, which evicts cache lines the previous thread needed.

> **Key idea:** a busy CPU is not a productive CPU. PMCs showed the VM does 2.6 times less work per cycle because it misses its cache, and a cheap software event pointed to one reason: millions of context switches.
