---
title: "Rowhammer & Spectre"
order: 4
level: side-channels
summary: "Hardware faults and leaks triggered from software: Rowhammer and its DRAM descendants, clock and voltage abuse (CLKscrew, Plundervolt), cache attacks, Meltdown, Spectre and the transient-execution attacks found since."
topics: ["Rowhammer", "Plundervolt", "Spectre", "transient execution"]
takeaways:
  - "Rowhammer flips bits in neighbouring DRAM rows by opening one row repeatedly; ECC and TRR did not close it, PRAC counts opens."
  - "CLKscrew and Plundervolt induce hardware faults from software by abusing frequency and voltage controls, with no lab."
  - "Processes sharing caches leak through hit versus miss timing: evict and time, prime and probe, flush and reload."
  - "Meltdown races a read against the permission check; Spectre trains the predictor so the victim speculatively leaks itself."
  - "Verification checks answers, not timing: assume tenant isolation will leak and keep high-value keys in separate hardware."
---

## Rowhammer

DRAM stores each bit as a tiny charge in a cell, laid out in rows that must be refreshed every 64 milliseconds or so. As cells shrank, neighbours started to disturb each other. A 2014 study by Yoongu Kim's team at Carnegie Mellon showed that **opening one row again and again** flips bits in the rows next to it, at predictable places, in most DRAM made in 2012 and 2013. See [Memory hardware]({{ site.baseurl }}{% link _perf/07-04-memory-hardware.md %}) for how DRAM is organised.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 214" role="img" aria-label="Five DRAM rows stacked. Rows one and five are ordinary. Rows two and four are aggressor rows that attacking code activates again and again. Row three, the victim between them, suffers bit flips even though the attacker never writes to it.">
    <defs><marker id="hammer-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M459 96L384 63" marker-end="url(#hammer-head)" />
    <path class="edge" d="M459 118L384 151" marker-end="url(#hammer-head)" />
    <text class="edge-label" x="550" y="74">activate</text>
    <text class="edge-label" x="550" y="148">activate</text>
    <g class="node node--muted"><rect x="1" y="4" width="380" height="36" rx="6" /><text x="191" y="22">row n-2</text></g>
    <g class="node node--call"><rect x="1" y="46" width="380" height="36" rx="6" /><text x="191" y="64">aggressor row</text></g>
    <g class="node node--proc"><rect x="1" y="88" width="380" height="36" rx="6" /><text x="191" y="106">victim row: bits flip</text></g>
    <g class="node node--call"><rect x="1" y="130" width="380" height="36" rx="6" /><text x="191" y="148">aggressor row</text></g>
    <g class="node node--muted"><rect x="1" y="172" width="380" height="36" rx="6" /><text x="191" y="190">row n+2</text></g>
    <g class="node node--call"><rect x="461" y="85" width="178" height="44" rx="8" /><text x="550" y="107">attacker code</text></g>
  </svg>
  <figcaption>Double-sided hammering: the attacker only reads its own rows, many thousands of times between refreshes, and the row in between changes</figcaption>
</figure>

A reliability bug became a security hole within a year:

| Year | Result | What it showed |
|---|---|---|
| 2015 | Seaborn and Dullien (Google) flipped bits in page tables from ordinary code | an unprivileged process can become the kernel |
| 2016 | Razavi and colleagues, **Flip Feng Shui** | one cloud VM corrupted a neighbour's copy of an RSA public key, making it factorable, then logged in over SSH or forged signed updates |
| 2019 | **RAMBleed** | flips depend on the neighbouring data, so Rowhammer can **read** memory, even when ECC corrects every flip |
| 2020 | **TRRespass**: a fuzzer found hammering patterns that beat **target row refresh** (TRR), the DDR4 vendors' fix, on 13 of 42 modules | an undocumented mitigation can be counted and outrun |

*Update:* the race has continued. **Blacksmith** (2021) used irregular hammering rhythms and flipped bits on all 40 DDR4 modules it tested; **Half-Double** (2021, Google) reached rows two away; **RowPress** (2023) showed that keeping a row open for long, rather than opening it often, also flips bits; **ZenHammer** (2024) brought attacks to AMD Zen systems and produced the first flips on DDR5, on 1 of 10 modules; **Phoenix** (2025) beat the TRR in SK Hynix DDR5 modules; and **GPUHammer** (2025) flipped bits in a GPU's GDDR6 memory, wrecking the accuracy of a machine-learning model, after which NVIDIA advised turning on ECC.

Defences and their limits:

- **Faster refresh** helps but costs power and performance.
- **ECC** turns most single flips into corrected or detected errors, but several flips in one word can slip through or crash the machine, and RAMBleed reads regardless. DDR5's **on-die ECC** works inside the chip to improve yield and isn't a Rowhammer defence you can rely on.
- **Counting activations** is the principled fix. Mutlu and Kim proposed refreshing a closed row's neighbours with a small probability; in 2024 JEDEC added **per-row activation counting** (PRAC) to the DDR5 standard, letting the DRAM ask the controller for time to refresh rows at risk.
- In software, keep different tenants' memory apart, with guard rows between them where possible.

## Faults from software: CLKscrew and Plundervolt

Modern CPUs save power by changing their **clock frequency and voltage** with load (dynamic voltage and frequency scaling), and the controls are software-accessible. Push them outside the safe range and the CPU makes mistakes, a glitch attack with no lab bench:

| Attack | Year | How | Hit |
|---|---|---|---|
| **CLKscrew** | 2017 | overclocked an Arm phone CPU (Nexus 6) from the normal-world kernel | keys and code integrity inside TrustZone |
| **Plundervolt** | 2019 | undervolted Intel Core CPUs through an undocumented interface | faulty multiplications and AES-NI results leaked RSA and AES keys, and bad pointer arithmetic leaked memory from SGX enclaves |

Intel's fix lets firmware lock the voltage interface. *Update:* **VoltPillager** (2021) then did the same with a cheap board wired to the motherboard's voltage-regulator bus, and Intel treats such physical attacks as out of scope for SGX. [Big chips]({{ site.baseurl }}{% link _sec/18-07-big-chips.md %}) lists the enclave breaks.

The book's broader point: as chips are pushed ever closer to the limits of physics, every new process will bring new side channels, and fixes such as faster DRAM refresh or gentler frequency scaling cost power. Chip makers need security engineers at design time, because fixing a whole CPU family or memory process afterwards is very expensive.

## Cache side channels

Processes that share a CPU share its **caches** (see [CPU hardware]({{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %})). A cache hit takes a few cycles, a miss to memory hundreds, and that gap is measurable from ordinary code:

| Technique | Idea | Early result |
|---|---|---|
| **evict and time** | fill cache sets, then time your own accesses to see what the victim evicted | Percival (2005): RSA key leaks between hyperthreads |
| **branch prediction analysis** | the predictor's state leaks the victim's branches | 2007: an RSA key from as little as one signature, in the best case |
| **prime and probe** on the shared last-level cache | works across cores, not just hyperthreads | 2015: GnuPG keys across cores |
| **flush and reload** | with shared memory pages, flush a line and see if the victim brings it back | 2014: GnuPG RSA keys, precise to one cache line |

Enclaves don't escape: attacks such as CacheZoom (2017) read keys out of SGX, and with OS privileges an attacker can make an enclave miss the cache at will. Intel's response has largely been to call such attacks out of scope. The book's verdict: researchers built up these ideas for over a decade, and CPU vendors should have been paying attention.

## Meltdown and Spectre

In January 2018 these two attacks showed that the CPU's habit of **running ahead** leaks across every isolation boundary. [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %}) introduces them; here is the mechanism:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="A Spectre attack: the attacker trains the branch predictor; the victim's branch is mispredicted and the CPU runs ahead; the speculative code reads a secret byte and uses it to pick which cache line to touch; the CPU rolls back its registers but not the cache; the attacker times accesses to find the touched line and so the secret byte.">
    <defs><marker id="spectre-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 45H154" marker-end="url(#spectre-head)" />
    <path class="edge" d="M293 45H310" marker-end="url(#spectre-head)" />
    <path class="edge" d="M449 45H466" marker-end="url(#spectre-head)" />
    <path class="edge" d="M605 45H622" marker-end="url(#spectre-head)" />
    <g class="node node--proc"><rect x="1" y="15" width="136" height="60" rx="8" /><text x="69" y="35">train the</text><text x="69" y="57">predictor</text></g>
    <g class="node node--call"><rect x="156" y="15" width="136" height="60" rx="8" /><text x="224" y="35">branch</text><text x="224" y="57">mispredicted</text></g>
    <g class="node node--call"><rect x="312" y="15" width="136" height="60" rx="8" /><text x="380" y="35">secret byte</text><text x="380" y="57">picks a line</text></g>
    <g class="node node--muted"><rect x="468" y="15" width="136" height="60" rx="8" /><text x="536" y="35">CPU rolls</text><text x="536" y="57">back state</text></g>
    <g class="node node--ok"><rect x="624" y="15" width="135" height="60" rx="8" /><text x="692" y="35">timing finds</text><text x="692" y="57">the line</text></g>
  </svg>
  <figcaption>The registers are restored after a wrong guess; the cache is not, and that difference is the leak</figcaption>
</figure>

- **Meltdown** races a memory read against the permission check: on affected CPUs, mostly Intel's, user code could read kernel memory before the fault arrived. It reads the target's data directly.
- **Spectre** trains the branch predictor so that the **victim** speculatively runs code that touches its own secrets, then reads them through the cache. It tricks the target into leaking.

Both were found independently by several teams, who coordinated disclosure; vendors spent most of 2017 preparing fixes. A family followed: Foreshadow (2018) broke SGX and system management mode; ZombieLoad, RIDL and Fallout (2019) sampled internal CPU buffers; Load Value Injection (2020) turned Meltdown around to inject data into a victim; CrossTalk (2020) leaked between cores.

Why was this missed? Chip verification tools check that the logic computes the **right answer**, not **how long** it takes. Once microarchitectural side channels became the hottest topic in security research, hundreds of researchers went looking, and they keep finding more.

*Update:* the stream hasn't stopped:

| Attack | Year | What it showed |
|---|---|---|
| **Retbleed** | 2022 | older Intel and AMD CPUs predict return instructions like indirect jumps, defeating the "retpoline" fix; the replacement fixes are slower |
| **PACMAN** | 2022 | speculation lets an attacker test guesses at Apple M1 **pointer authentication** codes without crashing, weakening that defence |
| **Downfall** | 2023 | Intel's vector gather instruction leaked stale data from other programs on 6th to 11th generation Core CPUs |
| **Zenbleed** | 2023 | a mispredicted register clear on AMD Zen 2 leaked other processes' register contents, exploitable from any unprivileged code, even inside a VM |
| **Inception** | 2023 | "phantom" speculation on all AMD Zen CPUs poisoned the return predictor and leaked kernel memory |
| **GhostRace** | 2024 | speculation runs past locks, so race conditions that can't happen normally happen speculatively; every major vendor affected |
| **GoFetch** | 2024 | Apple M-series **data memory-dependent prefetchers** treat data that looks like a pointer as an address to fetch, breaking constant-time RSA, Diffie-Hellman, Kyber and Dilithium code |
| **Indirector** | 2024 | precise injection into the indirect branch predictor of recent Intel cores |
| **TikTag** | 2024 | speculation leaks Arm **memory tags** (MTE), weakening that memory-safety defence in Chrome and Linux |
| **SLAP**, **FLOP** | 2025 | Apple's load address and load value predictors leaked data across web pages in Safari and Chrome |

Fixes come in layers: microcode updates, kernel changes (separate kernel page tables, retpolines, buffer clearing, predictor barriers), compiler changes, browser changes (coarser timers, a process per site, high-resolution shared memory only for isolated pages) and finally new silicon. Newer CPUs fix many variants in hardware, but the costs remain real: from a few percent to tens of percent on some workloads and older CPUs. Some clouds and operating systems avoid sharing a core's hyperthreads between distrusting tenants; [CPU tuning]({{ site.baseurl }}{% link _perf/06-13-cpu-tuning.md %}) shows how to see what Linux has turned on.

The book predicted CPU redesigns through 2020 to 2025, with Arm adding speculation barriers (CSDB, SSBB, PSSBB) and a CSV2 feature flag, and slow uptake by toolchains and programmers. That broadly happened: Meltdown-style bugs are fixed in new silicon, while the Spectre bounds-check class is handled in software for good and new variants arrive every year.

> **Note:** the book's advice for the 2020s still stands: any crypto running on a CPU shared with untrusted code is at risk. Prefer hardware crypto engines and instructions, turn on data-independent timing modes where they exist, and keep high-value keys in separate secure hardware ([Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}) covers the enclave side). The Crypto engineering section later in the course returns to this.

> **Key idea:** performance tricks in DRAM and CPUs (denser cells, frequency scaling, caches, prediction, speculation) leave traces that software can measure or even turn into faults. Correct results are not enough: hardware has to be verified for what it leaks, and isolation between tenants must assume it will leak.
