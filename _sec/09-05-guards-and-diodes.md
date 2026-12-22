---
title: "Guards & diodes"
order: 5
level: multilevel-security
summary: "SCOMP and the Orange Book, mail guards, the NRL Pump and data diodes, and where one-way links are used today: cross-domain solutions and industrial plants."
topics: ["Orange Book", "mail guard", "data diode", "cross-domain solution"]
takeaways:
  - "SCOMP was the first A1 system, and the Orange Book classes ran from D (failed) through C and B up to A1."
  - "Instead of MLS inside one machine, keep each network at one level (system high) and join them with guards and diodes."
  - "A data diode is a physical one-way link; the Pump adds acknowledgements with random timing to limit signalling back."
  - "A cross-domain solution inspects content moving between levels, such as file formats and malware scans."
  - "A diode protects only the direction it blocks; malware still rides in on USB sticks, as Stuxnet did."
---

## SCOMP and the Orange Book

The flagship MLS product was **SCOMP** (secure communications processor, 1983), a Multics descendant built with no expense spared. Its hardware and software were formally verified, its kernel was kept minimal, and its operating system used Multics protection rings to keep up to 32 compartments apart while allowing chosen one-way flows between them.

SCOMP ran **mail guards**: firewalls that let mail pass from Low to High but never back. Its successor, XTS-300, ran a command-and-control guard used to plan US troop movements.

SCOMP's biggest legacy was serving as the model for the **Orange Book**, the US Trusted Computer System Evaluation Criteria (1985 to 2000), the first systematic standard for secure systems. Allies based their national schemes on it until all were folded into the Common Criteria.

| Orange Book class | Roughly means |
|---|---|
| **D** | evaluated and failed |
| **C1, C2** | discretionary access control; C2 adds per-user accountability and auditing |
| **B1** | labels and mandatory access control |
| **B2, B3** | a structured, then minimised and layered TCB; covert channel analysis |
| **A1** | B3 plus a formally verified design. SCOMP was the first |

Late-1980s **MLS Unix** variants (AT&T System V/MLS, later Trusted Solaris) showed that labels could be added to a commercial kernel with small changes. **Compartmented mode workstations** let an analyst read Top Secret in one window and write Secret in another, without being able to paste text downwards. Today SELinux's MLS policy plays that role on Linux.

## Data diodes

Mail guards were too restrictive once networked services multiplied, and early MLS kernels were too slow for real-time work. A simpler idea won: keep each network at **one** level, and connect them with one-way devices.

A **data diode** lets data flow one way only. The purest form is physical: an optical link with a transmitter on one side and only a receiver on the other, so no signal can travel back. The catch is reliability: without acknowledgements, the sender can't know what arrived. The US Naval Research Lab's **Pump** solved this by buffering traffic and sending acknowledgements back with **random timing**, which limits how much High could signal to Low through them.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 280" role="img" aria-label="Three one-way links. For secrecy, data flows from a Low network through a diode into a High network, with no path back. For integrity in industrial plants, data flows from the plant's operational network through a diode out to the IT network, so monitoring data leaves and nothing gets in. The NRL pump passes data from Low to High and sends acknowledgements back to Low, but buffers them and adds random delays.">
    <defs><marker id="diode-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="76" rx="10" />
    <rect class="band" x="0" y="90" width="760" height="76" rx="10" />
    <rect class="band" x="0" y="174" width="760" height="100" rx="10" />
    <text class="band-label" x="16" y="44">For secrecy</text>
    <text class="band-label" x="16" y="128">For integrity</text>
    <text class="band-label" x="16" y="224">NRL Pump</text>
    <path class="edge" d="M320 44H418" marker-end="url(#diode-head)" />
    <path class="edge" d="M540 44H638" marker-end="url(#diode-head)" />
    <path class="edge" d="M320 128H418" marker-end="url(#diode-head)" />
    <path class="edge" d="M540 128H638" marker-end="url(#diode-head)" />
    <path class="edge" d="M320 210H418" marker-end="url(#diode-head)" />
    <path class="edge" d="M540 210H638" marker-end="url(#diode-head)" />
    <path class="edge" d="M640 238H542" marker-end="url(#diode-head)" />
    <path class="edge" d="M420 238H322" marker-end="url(#diode-head)" />
    <text class="edge-label" x="370" y="34">data</text>
    <text class="edge-label" x="590" y="34">data</text>
    <text class="edge-label" x="370" y="118">readings</text>
    <text class="edge-label" x="590" y="118">copies</text>
    <text class="edge-label" x="370" y="200">data</text>
    <text class="edge-label" x="590" y="200">data</text>
    <text class="edge-label" x="590" y="262">ack</text>
    <text class="edge-label" x="370" y="262">delayed ack</text>
    <g class="node node--proc"><rect x="200" y="24" width="120" height="40" rx="8" /><text x="260" y="44">Low</text></g>
    <g class="node node--call"><rect x="420" y="24" width="120" height="40" rx="8" /><text x="480" y="44">diode</text></g>
    <g class="node node--proc"><rect x="640" y="24" width="118" height="40" rx="8" /><text x="699" y="44">High</text></g>
    <g class="node node--ok"><rect x="200" y="108" width="120" height="40" rx="8" /><text x="260" y="128">plant OT</text></g>
    <g class="node node--call"><rect x="420" y="108" width="120" height="40" rx="8" /><text x="480" y="128">diode</text></g>
    <g class="node node--muted"><rect x="640" y="108" width="118" height="40" rx="8" /><text x="699" y="128">IT network</text></g>
    <g class="node node--proc"><rect x="200" y="194" width="120" height="60" rx="8" /><text x="260" y="224">Low</text></g>
    <g class="node node--call"><rect x="420" y="194" width="120" height="60" rx="8" /><text x="480" y="214">pump</text><text x="480" y="236">buffer</text></g>
    <g class="node node--proc"><rect x="640" y="194" width="118" height="60" rx="8" /><text x="699" y="224">High</text></g>
  </svg>
  <figcaption>For secrecy data flows into High; for integrity it flows out of the plant. The pump trades a tiny back channel for reliability</figcaption>
</figure>

The attraction is architectural. Each side runs **system high**: everything on it is at one level, so it needs no MLS internally and can use cheap **commercial off-the-shelf** (COTS) products, protected only from outside attack. As hardware got cheaper this became the norm: military sites are full of diodes linking networks and **KVM switches** that move one keyboard, screen and mouse between Low and High machines.

## Where MLS met reality

| Application | The MLS problem | What happened |
|---|---|---|
| **logistics** | jet fuel and boot polish are unclassified, but quantities and movements can reveal plans; some stores are nuclear | the RAF's LITS project (1989–99, about £500m) used two databases joined by a pump, and became a story of creeping requirements. After the Cold War almost all its Secret data turned out to be static, so it ended up on a CD in a safe |
| **wiretapping** | the target must not notice, and agencies at different levels watch the target and each other | pure MLS is not enough: the equipment must also resist tampering. In 2004–5 unknown attackers abused the lawful-intercept feature of a Greek mobile network to tap the Prime Minister's phone; it was found when some text messages failed to arrive, and the operator was fined €76m |
| **embedded military systems** | a submarine's speed, reactor output and RPM together reveal its performance | instruments must be Top Secret at sea yet maintainable in port; some radars hide the speed of friendly aircraft from operators without clearance |

## One-way links today

Guards and diodes are where MLS still lives in government. The modern name is **cross-domain solution** (CDS): a guard that moves data between networks at different levels, usually inspecting content on the way (allowed file formats, dirty-word checks, malware scanning). In the US the NSA's cross-domain office publishes a "Raise the Bar" baseline for them.

Diodes also spread to **industrial control systems** (OT), with the direction reversed. A power plant or water utility wants plant data, such as historian databases and sensor readings, to reach the business network, and nothing at all to come back in. That is a Biba-style integrity flow, and nuclear plants in particular rely on one-way devices to isolate their most critical systems. The IEC 62443 standard frames this as **zones** joined by controlled **conduits**. For an ordinary filtering firewall on Linux, see [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}): a diode is what you use when even a correct firewall rule set is too much to trust.

> **Note:** a diode protects only the direction it blocks. Malware can still ride the allowed direction in (on a USB stick or in a file sent High), and the High side must still be patched and watched. Stuxnet reached an air-gapped plant on removable media.

> **Key idea:** practical MLS ended up at the network edge: separate system-high networks joined by guards and one-way diodes. Point the diode into High to protect secrets, or out of the plant to protect integrity.
