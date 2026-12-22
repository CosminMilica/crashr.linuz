---
title: "perf & PMCs"
order: 9
level: cpus
summary: "Clock rates with turbostat, cycle analysis with PMCs, and perf for profiles, flame graphs, counters and scheduler events."
topics: ["perf", "turbostat", "PMCs", "IPC"]
takeaways:
  - "`turbostat` shows the real clock: `Bzy_MHz` above `TSC_MHz` means turbo; most cloud VMs hide MSRs."
  - "`perf record -F 99 -a -g` plus a flame graph shows which code uses the CPU."
  - "`perf stat` gives IPC: 0.86 insn per cycle means many stall cycles, and top-down splits them by cause."
  - "`perf sched latency` reports run queue delay per task; scheduler events can exceed a million per second, so record briefly."
  - "In many cloud VMs `perf stat` shows `not supported` for cycles and instructions, because no PMCs are exposed."
---

## Clock rate: turbostat

A CPU at 100% may still be slow if it runs at a low clock rate, and a turbo-boosting CPU can run well above its base rate. `turbostat` reads model-specific registers (MSRs) to show the real rate, C-state residency, temperature and power. It needs root and works on Intel and AMD x86.

| Distribution | Package |
|---|---|
| Ubuntu | `linux-tools-common` plus `linux-tools-$(uname -r)` |
| Debian | `linux-cpupower` |
| Fedora, RHEL | `kernel-tools` |

The full output is hundreds of characters wide, so pick the columns you need:

```
# turbostat --quiet --interval 1 --show CPU,Avg_MHz,Busy%,Bzy_MHz,TSC_MHz,CoreTmp,PkgWatt
CPU     Avg_MHz Busy%   Bzy_MHz TSC_MHz CoreTmp PkgWatt
-       2311    61.40   3764    2400    71      94.12
0       3702    98.31   3766    2400    71      94.12
1       401     10.62   3772    2400    64
[...]
```

| Column | Meaning |
|---|---|
| `Avg_MHz` | average rate including idle time |
| `Busy%` | share of time in C0 (running), the hardware's own utilization |
| `Bzy_MHz` | rate while busy. Above `TSC_MHz` (the base rate) means turbo is active |
| `C1%`, `C6%`, ... | time in each idle state (shown without `--show`) |
| `CoreTmp`, `PkgWatt` | temperature and package power |

> **Note:** most cloud VMs hide MSRs, so `turbostat` fails there. Bare-metal instances usually allow it.

## Cloud PMC tools

Brendan Gregg wrote three small tools for Intel CPUs on AWS EC2. They are not packaged by distributions: you clone them from GitHub and they may not work on other CPUs. Even then they show which counters are worth looking at with `perf stat`.

| Tool | Repository | Shows |
|---|---|---|
| `showboost` | msr-cloud-tools | clock rate and turbo ratio per interval, from MSRs |
| `pmcarch` | pmc-cloud-tools | cycles, instructions, IPC, branch mispredict %, last-level cache hit % |
| `tlbstat` | pmc-cloud-tools | data and instruction TLB walks, and the % of cycles spent walking |

```
# pmcarch 1
K_CYCLES   K_INSTR    IPC BR_RETIRED  BR_MISPRED  BMR% LLCREF     LLCMISS    LLC%
71203994   38122716  0.54 7841209331  102936771   1.31 1290413021 562184330  56.43
70988160   37904512  0.53 7792055417  101227650   1.30 1301228713 571902144  56.05
```

An IPC around 0.5 with only half the cache references hitting the LLC points to memory stalls. `tlbstat` with `DTLB%` plus `ITLB%` above 20 or so means the CPU spends a fifth of its cycles walking page tables: a huge working set, or KPTI flushing the TLB on every syscall.

## perf in three modes

`perf` is the official Linux profiler, shipped with the kernel source. Install `linux-tools-common` plus `linux-tools-$(uname -r)` on Ubuntu, `linux-perf` on Debian, `perf` on Fedora and RHEL. Run it as root, or lower `kernel.perf_event_paranoid` (1 allows kernel profiling of your own processes), or grant `CAP_PERFMON`.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="perf stat counts events in kernel counters and prints totals such as IPC. perf record samples events into a perf.data file, which perf report summarizes and perf script turns into input for a flame graph.">
    <defs><marker id="perfmodes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M142 30H207" marker-end="url(#perfmodes-head)" />
    <path class="edge" d="M362 30H417" marker-end="url(#perfmodes-head)" />
    <path class="edge" d="M142 110H207" marker-end="url(#perfmodes-head)" />
    <path class="edge" d="M362 110H417" marker-end="url(#perfmodes-head)" />
    <path class="edge" d="M285 132V184H417" marker-end="url(#perfmodes-head)" />
    <path class="edge" d="M572 184H607" marker-end="url(#perfmodes-head)" />
    <text class="edge-label" x="175" y="20">count</text>
    <text class="edge-label" x="175" y="100">sample</text>
    <g class="node node--proc"><rect x="1" y="10" width="140" height="40" rx="8" /><text x="71" y="30">perf stat</text></g>
    <g class="node node--call"><rect x="209" y="10" width="152" height="40" rx="8" /><text x="285" y="30">counters</text></g>
    <g class="node node--ok"><rect x="419" y="10" width="152" height="40" rx="8" /><text x="495" y="30">totals, IPC</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="140" height="40" rx="8" /><text x="71" y="110">perf record</text></g>
    <g class="node node--muted"><rect x="209" y="90" width="152" height="40" rx="8" /><text x="285" y="110">perf.data</text></g>
    <g class="node node--ok"><rect x="419" y="90" width="152" height="40" rx="8" /><text x="495" y="110">perf report</text></g>
    <g class="node node--proc"><rect x="419" y="164" width="152" height="40" rx="8" /><text x="495" y="184">perf script</text></g>
    <g class="node node--ok"><rect x="609" y="164" width="150" height="40" rx="8" /><text x="684" y="184">flame graph</text></g>
  </svg>
  <figcaption>stat counts in the kernel and writes no file; record samples to perf.data for later reports</figcaption>
</figure>

## Profiling with perf record

Sample stack traces on all CPUs at 99 Hz for 10 seconds, then summarize:

```
# perf record -F 99 -a -g -- sleep 10
[ perf record: Woken up 3 times to write data ]
[ perf record: Captured and wrote 4.812 MB perf.data (7920 samples) ]
# perf report -n --stdio --no-children
# Overhead  Samples  Command   Shared Object      Symbol
    21.37%     1692  postgres  postgres           [.] hash_search_with_hash_value
    12.04%      953  postgres  postgres           [.] ExecInterpExpr
     6.91%      547  postgres  [kernel.kallsyms]  [k] _copy_to_iter
     4.33%      343  gzip      gzip               [.] longest_match
[...]
```

| Option | Meaning |
|---|---|
| `-F 99` | 99 samples per second per CPU; an odd rate avoids lockstep with periodic work |
| `-a` | all CPUs |
| `-g` | record call stacks (frame pointers) |
| `--call-graph dwarf` | unwind with debug info when frame pointers are missing (bigger files) |
| `-p PID` | one process; or put the command after `--` to start and profile it |
| `--no-children` | sort by time in the function itself; the default "children" view adds time in its callees |
| `-g caller` / `-g callee` | in `perf report`: print call chains from the root down, or from the hot function up |

`[.]` marks user code, `[k]` kernel code. Hex numbers instead of names mean missing symbols: install the debug-info package, or for JIT runtimes (Java, Node.js) enable a perf map. Broken, one-frame-deep stacks mean the code was built without frame pointers. Ubuntu 24.04 and Fedora 38 and later build their packages with frame pointers, which fixes most of this.

## Flame graphs from perf

Long `perf report` output is hard to read; a flame graph shows the same profile at a glance (reading one is covered in [CPU visualizations]({{ site.baseurl }}{% link _perf/06-11-cpu-visualizations.md %})). Two ways to make one:

```
# perf record -F 99 -a -g -- sleep 10
# perf script report flamegraph            # writes flamegraph.html
```

The built-in report (perf 5.8+) needs the d3-flame-graph template (`js-d3-flame-graph` on Fedora, or `/usr/share/d3-flame-graph/d3-flamegraph-base.html`); recent perf offers to download it if it is missing. The original scripts work with any perf version:

```
$ git clone https://github.com/brendangregg/FlameGraph
# perf script --header > out.stacks
$ ./FlameGraph/stackcollapse-perf.pl < out.stacks | ./FlameGraph/flamegraph.pl --hash > out.svg
```

Open `out.svg` in a browser: click to zoom, Ctrl-F to search. Keep `out.stacks`: other tools, like FlameScope, read it too.

| `flamegraph.pl` option | Effect |
|---|---|
| `--title TEXT` | title, e.g. host name and date |
| `--colors java` | palette by code type; also `js`, `perl`, `io`, `mem` |
| `--hash` | color by function name, so the same function keeps its color across graphs |
| `--reverse` | merge stacks from the leaf down |
| `--inverted` | flip vertically: an icicle graph |
| `--flamechart` | time on the x-axis instead of sorted stacks |

## Counting with perf stat

`perf stat` counts events, by default CPU hardware counters (PMCs), and prints a summary. It is cheap, because the counting happens in the CPU itself.

```
$ perf stat xz -k -9 data.tar

 Performance counter stats for 'xz -k -9 data.tar':

         31,402.88 msec task-clock                #    0.999 CPUs utilized
               201      context-switches          #    6.401 /sec
                 3      cpu-migrations            #    0.096 /sec
            25,734      page-faults               #  819.476 /sec
   118,077,512,330      cycles                    #    3.760 GHz
   101,394,207,116      instructions              #    0.86  insn per cycle
    11,890,640,218      branches                  #  378.648 M/sec
       872,113,935      branch-misses             #    7.33% of all branches
                        TopdownL1                 #     38.1 %  tma_backend_bound
                                                  #     21.6 %  tma_bad_speculation
                                                  #     10.2 %  tma_frontend_bound
                                                  #     30.1 %  tma_retiring

      31.436218901 seconds time elapsed
```

The key line is **insn per cycle** (IPC), introduced earlier in this section: 0.86 means many stall cycles. On recent Intel CPUs perf also prints the **top-down** breakdown: here 38% of slots wait on the back end (mostly memory) and 22% are wasted on mispredicted branches.

| Command | What it does |
|---|---|
| `perf stat -a -- sleep 10` | count system-wide for 10 seconds |
| `perf stat -a -I 1000` | print every second |
| `perf stat -A -a -- sleep 5` | per CPU instead of a total |
| `perf list` | events this CPU supports: hardware, cache, software, tracepoints |
| `perf stat -e cycles,instructions,LLC-load-misses -- cmd` | pick events |
| `perf stat -M TopdownL1 -- cmd` | a named metric group |

Useful cache events:

| Event | Tells you |
|---|---|
| `L1-dcache-load-misses` | loads that missed the level 1 data cache |
| `LLC-load-misses` | loads that went all the way to main memory |
| `dTLB-load-misses` | page mappings missing from the TLB: a hint about working set size |

Processor manuals list many more, and `perf` accepts them by name or as raw hex codes.

> **Note:** in many cloud VMs the hypervisor exposes no PMCs, or only a few: `perf stat` then prints `<not supported>` for `cycles` and `instructions`. Hybrid Intel CPUs print separate `cpu_core` and `cpu_atom` lines.

## Scheduler analysis: perf sched

`perf sched` traces every scheduler event and reports run queue latency per task:

```
# perf sched record -- sleep 10
# perf sched latency --sort max
 Task                  | Runtime ms | Switches | Avg delay ms | Max delay ms |
 ----------------------------------------------------------------------------
 java:(48)             |  31205.118 |   210533 |  avg: 0.041 |  max: 38.912 |
 kworker/3:1-eve:301   |      2.118 |      402 |  avg: 0.012 |  max:  1.207 |
 sshd:1180             |      0.871 |       21 |  avg: 0.009 |  max:  0.034 |
```

`java` waited on average 41 µs for a CPU, but once almost 39 ms. `perf sched timehist` lists every switch with its wait time, scheduling delay and run time; `perf sched map` draws a per-CPU character map.

> **Note:** scheduler events can exceed a million per second. Ten seconds can produce hundreds of MB of `perf.data`, cost noticeable CPU and lose events (perf warns at the end). Keep recordings short on production systems; the [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}) summarize in the kernel instead.

## Software events and tracepoints

`perf` also counts and records kernel events, not just hardware ones:

| Command | What it does |
|---|---|
| `perf stat -e cs,migrations -a -I 1000` | context switches and CPU migrations per second |
| `perf stat -e sched:sched_switch --filter 'prev_state == 0' -a -I 1000` | involuntary context switches only (the task was still runnable) |
| `perf record -e sched:sched_switch -a -g -- sleep 1` | stacks at each context switch: why threads leave the CPU |
| `perf record -e sched:sched_process_exec -a` | every new program started |
| `perf record -e migrations -a -c 1 -- sleep 10` | every CPU migration, not a sample |

The `sched_switch` stacks show off-CPU reasons such as `poll()` or a futex; the Applications section covers off-CPU analysis. With Intel PT (`perf record -e intel_pt//`), perf can even trace every branch, at a high cost.

> **Key idea:** `perf record -F 99 -a -g` plus a flame graph shows which code uses the CPU; `perf stat` shows how well it uses it, through IPC and cache misses. Check `turbostat` too: a slow clock makes everything slow.
