---
title: "Where MLS breaks"
order: 7
level: multilevel-security
summary: "Secure parts that compose into insecure wholes, the cascade problem, covert and side channels, malware, polyinstantiation, and why real MLS systems cost so much and ended up system high."
topics: ["composition", "covert channel", "polyinstantiation", "overclassification"]
takeaways:
  - "Security does not compose: wiring two provably secure parts together, such as with feedback, can leak High to Low."
  - "Evaluate the network of systems, not each box, because connecting two span-limited systems defeats the limit."
  - "Covert and side channels let High signal to Low through shared resources; 1 bit per second is fine for files but fatal for a key."
  - "Labels creep upwards until everything is in the TCB, and aggregation and inference defeat labelling."
  - "Today's answer is separate system-high networks joined by guards and diodes."
---

## Secure parts, insecure whole

Billions spent on one simple policy taught engineers its second- and third-order effects. The first: **security doesn't compose**. Take a device with two High inputs:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 244" role="img" aria-label="High inputs H1 and H2 are combined with exclusive-or, then encrypted by exclusive-or with a random one-time pad R. The ciphertext goes to the Low output L, and a copy of the pad goes to the High output H3. If H3 is fed back into H2, the pad cancels out and L equals H1 in clear.">
    <defs><marker id="brk-xor-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 30L188 62" marker-end="url(#brk-xor-head)" />
    <path class="edge" d="M111 110L188 78" marker-end="url(#brk-xor-head)" />
    <path class="edge" d="M300 70H378" marker-end="url(#brk-xor-head)" />
    <path class="edge" d="M490 70H598" marker-end="url(#brk-xor-head)" />
    <path class="edge" d="M435 140V92" marker-end="url(#brk-xor-head)" />
    <path class="edge" d="M490 160H598" marker-end="url(#brk-xor-head)" />
    <path class="edge" d="M679 180V212H56V132" marker-end="url(#brk-xor-head)" />
    <text class="edge-label" x="544" y="60">H1⊕H2⊕R</text>
    <text class="edge-label" x="452" y="120">R</text>
    <text class="edge-label" x="544" y="150">R</text>
    <text class="edge-label" x="368" y="232">feedback: H2 = R, so L = H1</text>
    <g class="node node--proc"><rect x="1" y="10" width="110" height="40" rx="8" /><text x="56" y="30">H1</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="110" height="40" rx="8" /><text x="56" y="110">H2</text></g>
    <g class="node node--muted"><rect x="190" y="50" width="110" height="40" rx="8" /><text x="245" y="70">xor</text></g>
    <g class="node node--muted"><rect x="380" y="50" width="110" height="40" rx="8" /><text x="435" y="70">xor</text></g>
    <g class="node node--call"><rect x="380" y="140" width="110" height="40" rx="8" /><text x="435" y="160">pad R</text></g>
    <g class="node node--ok"><rect x="600" y="50" width="158" height="40" rx="8" /><text x="679" y="70">L (Low)</text></g>
    <g class="node node--proc"><rect x="600" y="140" width="158" height="40" rx="8" /><text x="679" y="160">H3 (High)</text></g>
  </svg>
  <figcaption>Alone, L is one-time-pad ciphertext and reveals nothing. With one feedback wire, it is plaintext</figcaption>
</figure>

On its own the device is provably secure: L is encrypted with a one-time pad, so it may be Low. Wire H3 back into H2 and the pad cancels out: High input H1 appears at the Low output. Timing differences can break composition too.

| Why composition fails | Example |
|---|---|
| **feedback** | the device above. Without feedback some formal models do compose; real systems are full of it |
| interfaces and feature interactions | one component floods another with data: a denial of service |
| different policies or requirements | two parts each secure by their own rules, inconsistent with each other |

Simple information flow, noninterference and nondeducibility all fail to compose.

## The cascade problem

The Orange Book set **span limits**: a B3 system could handle Unclassified to Secret, or Confidential to Top Secret, but nothing was trusted with Unclassified and Top Secret at once. Connecting two such systems defeats the rule:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="Three levels: Top Secret, Secret and Unclassified. System A handles Unclassified and Secret. System B handles Secret and Top Secret. A link at Secret connects them, so together they span Unclassified to Top Secret, which neither was allowed to do.">
    <defs><marker id="brk-cas-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="74" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="142" width="760" height="62" rx="10" />
    <text class="band-label" x="16" y="37">Top Secret</text>
    <text class="band-label" x="16" y="105">Secret</text>
    <text class="band-label" x="16" y="173">Unclassified</text>
    <path class="edge" d="M400 105H518" marker-end="url(#brk-cas-head)" />
    <path class="edge" d="M518 115H400" marker-end="url(#brk-cas-head)" />
    <text class="edge-label" x="459" y="92">Secret link</text>
    <g class="node node--proc"><rect x="200" y="82" width="200" height="114" rx="8" /><text x="300" y="128">system A</text><text x="300" y="150">U + S</text></g>
    <g class="node node--proc"><rect x="520" y="14" width="200" height="114" rx="8" /><text x="620" y="60">system B</text><text x="620" y="82">S + TS</text></g>
  </svg>
  <figcaption>Each system respects its span limit; the pair joins Unclassified to Top Secret</figcaption>
</figure>

The lesson generalises: you must evaluate the **network** of systems, not each box.

## Covert channels

Span limits exist largely because of **covert channels**, first described by Butler Lampson in 1973: a mechanism never meant for communication that High can still use to signal to Low. High modulates a shared resource; Low measures it.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="A High process modulates a shared resource, such as CPU clock frequency, a cache, disk space or timing. A Low process measures that resource and decodes the bits.">
    <defs><marker id="brk-cov-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 45H268" marker-end="url(#brk-cov-head)" />
    <path class="edge" d="M490 45H588" marker-end="url(#brk-cov-head)" />
    <text class="edge-label" x="220" y="35">modulates</text>
    <text class="edge-label" x="539" y="35">measures</text>
    <g class="node node--proc"><rect x="1" y="15" width="170" height="60" rx="8" /><text x="86" y="35">High</text><text x="86" y="57">process</text></g>
    <g class="node node--call"><rect x="270" y="15" width="220" height="60" rx="8" /><text x="380" y="35">shared resource</text><text x="380" y="57">cache, clock, disk</text></g>
    <g class="node node--muted"><rect x="590" y="15" width="168" height="60" rx="8" /><text x="674" y="35">Low</text><text x="674" y="57">process</text></g>
  </svg>
  <figcaption>No rule is broken: every access is legal, the leak is in the side effects</figcaption>
</figure>

| Channel | Bandwidth | Notes |
|---|---|---|
| CPU clock frequency: run hot for 1, idle for 0 | tens of bits per second | frequency also leaks secrets unintentionally (Hertzbleed, 2022) |
| microarchitecture: caches, speculative execution | far more | since 2018 Meltdown, Spectre, Foreshadow, then MDS (2019), Downfall and Zenbleed (2023) and others. These are **side channels**: Low doesn't need a cooperating High, it can read High's memory directly |
| a large radar: High steers hundreds of antenna elements that light up Low, the target | megabits per second | the radar code simply has to be trusted |

Regular operating systems have at best cut covert channels to about **1 bit per second**, a US DoD target. That is tolerable for big files such as satellite photos, and fatal for a cryptographic key, which is a few hundred bits. Hence the military and banking habit of doing crypto in dedicated hardware.

**In the cloud** this is everyday engineering: strangers' VMs and containers share caches, memory buses and DRAM. Cache attacks across VMs and Rowhammer bit flips have both been shown in practice. Providers respond by not running two tenants on sibling hyperthreads of one core (Linux added **core scheduling** in 5.14 for this), offering dedicated hosts, applying microcode and kernel mitigations, and relying on **constant-time** crypto code. See [CPU hardware]({{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %}) for the caches involved. The book returns to these in its chapter on side channels.

## Malware

In 1983 Fred Cohen wrote one of the first viruses in about eight hours and used it to penetrate a system believed to be multilevel secure. The defence community had worried about Trojans since the 1960s, but not about code that copies itself.

| If malware... | Then |
|---|---|
| corrupts the reference monitor or TCB | it owns the system, for example by issuing itself a clearance |
| leaves the TCB intact | it can still spread **up** from Low to High (BLP permits that) and then leak down through a covert channel |

So vendors were pushed to tamper-proof the TCB, eventually with TPMs. Ken Thompson's "trusting trust" warning, malware planted in the compiler, has since turned real as **supply-chain** attacks: the SolarWinds build system (2020) and the XZ Utils backdoor (2024), caught just before it reached the stable releases of major Linux distributions.

## Polyinstantiation

A High user creates a file called `agents`. Now a Low user tries to create one with the same name.

- Refuse, and you leak that a High file called `agents` exists.
- Allow, and there are two files with one name: **polyinstantiation**.

For files, separate directories per level solve it. Databases are harder. A High user assigns a secret cargo to a ship; a Low user sees an empty ship and tries to load it or send it elsewhere.

| Level | US way: cover story | UK way: "classified" |
|---|---|---|
| Secret | Missiles, to Iran | Missiles, to Iran |
| Restricted | | Classified, Classified |
| Unclassified | Engine spares, to Cyprus | |

The US approach makes the High user enter a plausible Low cover story. The UK approach shows Low a "classified" placeholder: simpler to engineer, and it avoids mistakes the cover story invites (someone adds ammunition for Cyprus), but soon everyone needs the highest clearance to get work done. In practice cover stories are still used so as not to advertise a covert mission.

## Practical problems

| Problem | What happens |
|---|---|
| cost | small volumes, military-grade robustness, heavy documentation and testing |
| odd administration | a trained Unix admin needs retraining, so many MLS features are installed and never used |
| applications | most need rewriting to run under MLS |
| **overclassification** | processes float up, new files take the highest label of any input, and components that collect every label (**label explosion**) must move into the TCB. **TCB bloat** raises evaluation cost and lowers assurance |
| classification itself | not monotone (a Confidential device may hold Secret parts); food stores can become Secret before a war; downgrading a TS/SCI photo for field use needs filters or "print and fax" to strip hidden data; **aggregation**: one photo may be harmless, the whole collection reveals your capability; **inference**: data mining public data can yield a classified result |
| it blocks wanted things too | no search engine across all compartments. After 9/11 sharing rules were relaxed and access above Top Secret became largely discretionary; the cost was Snowden |
| secrecy as a habit | agencies hoard information as an asset. MLS doctrine led to unencrypted drone video feeds and to ministers using Zoom because the secure terminals were too classified to take home |

A 2004 JASON report found US classification no longer fit for purpose, driven by distribution channels rather than risk, and proposed flexible purpose-built compartments, rights management, virtualisation and trust based on the risk of each transaction rather than lifelong clearance.

## How it ended

The big DoD research programme is gone. Most government systems now run **system high**: a whole network at Official, Secret or Top Secret. Real separation is at the network level: unclassified networks, **SIPRNet** for Secret (standard equipment behind encryption) and **JWICS** for Top Secret, whose terminals sit in shielded **SCIFs**. What remains of MLS is guards and diodes between them, sometimes called **MILS** (multiple independent levels of security), plus ugly workarounds such as "browse-down" systems that let a High user click through a Low website but never type into it.

> **Key idea:** MLS taught that secure parts don't make a secure whole, that shared resources leak through covert and side channels, that labels creep upwards until everything is in the TCB, and that a policy which blocks every leak also blocks the work. Today's answer is separate system-high networks joined by guards.
