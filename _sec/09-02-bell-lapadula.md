---
title: "Bell-LaPadula"
order: 2
level: multilevel-security
summary: "Classifications, clearances and codewords; the Anderson report's reference monitor and TCB; and the Bell-LaPadula rules: no read up, no write down."
topics: ["classification", "reference monitor", "TCB", "no read up, no write down"]
takeaways:
  - "You may read a document only if your clearance is at least its classification, and a compartment also needs every codeword."
  - "The reference monitor must be always invoked, tamper-proof and small enough to verify; it plus what it relies on is the TCB."
  - "Bell-LaPadula: no read up (simple security property) and no write down (the star property)."
  - "No write down stops a Trojan running with a Secret user's rights from leaking data to Low."
  - "BLP is mandatory access control: policy holds whatever users and their programs want, unlike discretionary Unix permissions."
---

## Levels and clearances

Government classification grew out of a 1940 US executive order and was adopted across NATO during the Cold War. Documents get a **classification** label; people get a **clearance** after vetting.

| Level | Original idea | Clearance vetting (US) |
|---|---|---|
| **Top Secret** | leaking it could cost many lives | background checks over years of employment, an interview, often a polygraph |
| **Secret** | leaking it could cost lives | criminal record and fingerprint checks |
| **Confidential** | damage to national security | the same checks as Secret |
| **Unclassified** | | |

The access rule is simple: **you may read a document only if your clearance is at least its classification**. So information may flow up, from Confidential to Secret to Top Secret, and never down, unless an authorised person deliberately **declassifies** it.

The criteria widened over time, from military harm to economic harm and political embarrassment. Sensitive but unclassified data has its own marking: **Controlled Unclassified Information** (CUI) in the US. Since 2014 the UK uses just three levels: OFFICIAL, SECRET and TOP SECRET.

> **Note:** vetting data is itself a prize. In 2015 attackers attributed to China stole over 20 million background-check records from the US Office of Personnel Management: clearance holders, applicants, their relatives and everything that might be used to blackmail them.

## Compartments and markings

A level alone is too coarse. **Codewords** restrict information further to named groups, usually at Secret and above. Material about intelligence sources and methods is typically **TS/SCI** (Top Secret, Sensitive Compartmented Information): you need the clearance and every codeword on the file.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>TOP SECRET</code><small>level</small></span>
    <span class="part part--plain"><code>//</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>SI</code><small>codeword</small></span>
    <span class="part part--plain"><code>//</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>NOFORN</code><small>caveat</small></span>
  </div>
  <figcaption>A US banner marking: Top Secret, in the signals intelligence compartment, not releasable to foreign nationals</figcaption>
</figure>

| Term | Meaning | Restricts access? |
|---|---|---|
| **codeword** | a named compartment, often one operation or source | yes: you need all of them |
| **security category** | a level plus a set of codewords; with at least one codeword it is a **compartment** | yes |
| **descriptor** | a topic word such as "Management" or "Budget" | no |
| **caveat** | a handling warning such as NOFORN or UK EYES ONLY | yes |
| **IDO marking** | an international organisation, such as NATO | yes |

Labels form a **lattice**: you may read a label if your level is at least its level **and** you hold all its codewords. Two labels may be incomparable (Secret Crypto versus Secret Nuclear), and then neither may read the other. Today compartments are mostly enforced with discretionary controls rather than inside the MLS machinery; the book's next chapter returns to them.

## The reference monitor

In the 1960s an officer might log off a Confidential system, walk to another hut, show a pass and log on to a Secret one, a dozen times a day. Putting several levels on one computer was the obvious fix, but every patched bug revealed another, and **Trojan horses** (programs that do something hidden besides their visible job) were a real fear. When the Pentagon's WWMCCS command system turned out to be open to Trojans, its use was limited to Top Secret users.

The 1972 **Anderson report** for the US Air Force concluded that a secure system should do one or two things well, with mechanisms simple enough to verify and rarely changed. It introduced the **reference monitor**: one component that mediates every access decision.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 140" role="img" aria-label="Every request from a subject, such as a process, goes through the reference monitor, which checks it against the policy and either passes it to the object, such as a file, or refuses it. Every decision is written to an audit log.">
    <defs><marker id="blp-rm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H238" marker-end="url(#blp-rm-head)" />
    <path class="edge" d="M462 40H558" marker-end="url(#blp-rm-head)" />
    <path class="edge" d="M350 70V98" marker-end="url(#blp-rm-head)" />
    <text class="edge-label" x="190" y="30">request</text>
    <text class="edge-label" x="510" y="30">allowed</text>
    <g class="node node--proc"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">subject</text></g>
    <g class="node node--call"><rect x="240" y="10" width="220" height="60" rx="8" /><text x="350" y="30">reference</text><text x="350" y="52">monitor + policy</text></g>
    <g class="node node--ok"><rect x="560" y="20" width="138" height="40" rx="8" /><text x="629" y="40">object</text></g>
    <g class="node node--muted"><rect x="260" y="100" width="180" height="36" rx="8" /><text x="350" y="118">audit log</text></g>
  </svg>
  <figcaption>No path around it, no way to tamper with it, small enough to verify</figcaption>
</figure>

| Requirement | Why |
|---|---|
| **always invoked** | a single path that skips the check breaks everything |
| **tamper-proof** | malware that can rewrite the monitor can grant itself anything |
| **small enough to verify** | you can only trust what you can analyse and test completely |

The reference monitor plus everything else it relies on (hardware, software, operating procedures, people) is the **trusted computing base** (TCB): the set of components whose correct working is enough to enforce the policy. Put the other way, the TCB is everything whose failure can break the policy. The Anderson report's goal was a policy simple enough that the TCB could be verified.

## No read up, no write down

The model that won was published by Dave Bell and Len LaPadula in 1973. Its point: **information never flows down**. Two rules enforce it:

| Rule | Name | Forbids |
|---|---|---|
| **simple security property** | no read up (NRU) | a process reading data above its level |
| **\*-property** (star property) | no write down (NWD) | a process writing data below its level |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 290" role="img" aria-label="Four classification levels from Top Secret down to Unclassified. A process at Secret may read a Confidential file, reading down, and may write a Top Secret file, writing up. It may not read a Top Secret file, reading up, and may not write an Unclassified file, writing down.">
    <defs><marker id="blp-lvl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="60" rx="10" />
    <rect class="band" x="0" y="80" width="760" height="60" rx="10" />
    <rect class="band" x="0" y="150" width="760" height="60" rx="10" />
    <rect class="band" x="0" y="220" width="760" height="60" rx="10" />
    <text class="band-label" x="16" y="40">Top Secret</text>
    <text class="band-label" x="16" y="110">Secret</text>
    <text class="band-label" x="16" y="180">Confidential</text>
    <text class="band-label" x="16" y="250">Unclassified</text>
    <path class="edge" d="M270 62L326 90" marker-end="url(#blp-lvl-head)" />
    <path class="edge" d="M270 158L326 132" marker-end="url(#blp-lvl-head)" />
    <path class="edge" d="M436 90L494 62" marker-end="url(#blp-lvl-head)" />
    <path class="edge" d="M436 132L520 228" marker-end="url(#blp-lvl-head)" />
    <text class="edge-label" x="214" y="86">read up: NO</text>
    <text class="edge-label" x="210" y="146">read down: OK</text>
    <text class="edge-label" x="548" y="86">write up: OK</text>
    <text class="edge-label" x="566" y="176">write down: NO</text>
    <g class="node node--call"><rect x="170" y="20" width="120" height="40" rx="8" /><text x="230" y="40">TS file</text></g>
    <g class="node node--ok"><rect x="170" y="160" width="120" height="40" rx="8" /><text x="230" y="180">C file</text></g>
    <g class="node node--proc"><rect x="300" y="90" width="160" height="40" rx="8" /><text x="380" y="110">process (S)</text></g>
    <g class="node node--ok"><rect x="480" y="20" width="120" height="40" rx="8" /><text x="540" y="40">TS file</text></g>
    <g class="node node--call"><rect x="480" y="230" width="120" height="40" rx="8" /><text x="540" y="250">U file</text></g>
  </svg>
  <figcaption>Arrows show where information would flow. Allowed flows only ever go up</figcaption>
</figure>

The simple security property is just the paper rule. The \*-property was the real invention, and it answers the Trojan horse:

1. An uncleared attacker plants code in a tool, or gets a job at a software house that sells one.
2. A user cleared to Secret runs it. It now runs **at Secret**, with that user's rights.
3. It reads Secret files, which is allowed, and tries to write them somewhere Low can read.
4. No write down blocks step 3, whatever the user or the program wants.

The defence world already assumed that staff are careless, some are dishonest and some code is malicious. BLP enforces the policy independently of what users do, **and** of what programs they run do on their behalf. That is **mandatory access control** (MAC), as opposed to the **discretionary** control of Unix, where owners decide about their own files (see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %})). The Access control section compares the two.

BLP also let designers prove theorems. The best known: if the system starts in a secure state and every transition obeys both rules, it stays secure. From here on, as in the book, two levels are enough: **High** and **Low**.

> **Key idea:** a reference monitor that is always invoked, tamper-proof and verifiable enforces one policy: no read up, so you can't see above your clearance, and no write down, so even a Trojan running with your rights can't leak downwards.
