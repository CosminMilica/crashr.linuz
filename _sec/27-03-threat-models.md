---
title: "Threat models & numbers"
order: 3
level: secure-development
summary: "Meet-in-the-middle threat modelling with STRIDE, hazard matrices and STPA, then the numbers: human error rates, safe defaults, fault masking, Satan's computer, and CVSS, EPSS and KEV as scoring tools."
topics: ["STRIDE", "threat modelling", "error rates", "EPSS"]
takeaways:
  - "Meet-in-the-middle threat modelling lists assets on both sides, traces attack paths, and checks each trust barrier against STRIDE."
  - "STRIDE: spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege."
  - "Safety assumes random failure; security assumes Satan's computer, an attacker who forces the rare failure at the worst time."
  - "Default to a safe state, but keep faults visible, since voting redundancy hides them while eroding the margin."
  - "Triage vulnerabilities: known exploited (KEV) first, then likely exploited (EPSS), then severe on assets that matter (CVSS)."
---

## Threat modelling

Fault trees and FMEA both need an analyst who understands the system very well, and neither is easy to repeat. Real analyses mix top-down and bottom-up methods plus tricks learned in the specific industry. Many industries are now adding security to their old safety analyses.

**Cars show how.** A safety analysis of headlamps notes that losing them at night can cause a crash. You use two lamps, then worry about the switch, and when the switch becomes electronic you draw a fault tree of its hardware and software faults. The security step: what if an attacker takes over the entertainment system and puts a forged "lamp off" command on the CAN bus when the car is going fast enough for that to be dangerous? The design answer is a firewall between the cabin bus and the powertrain bus. This is the worked example in ISO/SAE 21434.

The step from safety to security means thinking about **insiders** and compromised components. With FMEA you simply place an opponent at different points in the system, as with the rogue message above. Like double-entry bookkeeping, which resists one dishonest clerk, modern systems limit the damage when any single component is compromised.

### The meet-in-the-middle method

For larger systems, the book describes the approach Microsoft adopted after its 2003 push to secure Windows and Office. It is neither purely top-down nor bottom-up:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 262" role="img" aria-label="Threat modelling flow. Two inputs, the assets you protect and the assets an attacker has, feed a step that traces attack paths across trust boundaries. That feeds a STRIDE check at each boundary. The result is used for architecture review, code review and penetration testing.">
    <defs><marker id="tm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 42H262V72" marker-end="url(#tm-head)" />
    <path class="edge" d="M220 122H262V92" marker-end="url(#tm-head)" />
    <path class="edge" d="M470 82H530" marker-end="url(#tm-head)" />
    <path class="edge" d="M640 104V150H130V190" marker-end="url(#tm-head)" />
    <path class="edge" d="M640 150H380V190" marker-end="url(#tm-head)" />
    <path class="edge" d="M640 150H630V190" marker-end="url(#tm-head)" />
    <text class="edge-label" x="400" y="140">used in</text>
    <g class="node node--proc"><rect x="10" y="20" width="210" height="44" rx="8" /><text x="115" y="42">my assets</text></g>
    <g class="node node--call"><rect x="10" y="100" width="210" height="44" rx="8" /><text x="115" y="122">attacker assets</text></g>
    <g class="node node--proc"><rect x="262" y="60" width="208" height="44" rx="8" /><text x="366" y="82">attack paths</text></g>
    <g class="node node--call"><rect x="530" y="60" width="220" height="44" rx="8" /><text x="640" y="82">STRIDE per barrier</text></g>
    <g class="node node--ok"><rect x="20" y="190" width="220" height="44" rx="8" /><text x="130" y="212">architecture review</text></g>
    <g class="node node--ok"><rect x="270" y="190" width="220" height="44" rx="8" /><text x="380" y="212">code review</text></g>
    <g class="node node--ok"><rect x="520" y="190" width="220" height="44" rx="8" /><text x="630" y="212">penetration test</text></g>
  </svg>
  <figcaption>List both sides' assets, trace paths between modules, then ask what can break each barrier</figcaption>
</figure>

1. **List assets on both sides.** Yours: the ability to do transactions, access to confidential data. The attacker's: the ability to subscribe to your service, to feed odd input to the smartcard you gave them, to get a job at your call centre.
2. **Trace attack paths** from module to module, and note trust levels and **barriers** between them (a data-flow diagram is the usual drawing).
3. **At each barrier ask which STRIDE threat could get across** (table below).
4. **Reuse the model** at several points in the lifecycle: architecture review, targeting code reviews, planning penetration tests.

| Letter | Threat | Property attacked |
|---|---|---|
| **S**poofing | pretending to be someone or something else | authentication |
| **T**ampering | changing data or code | integrity |
| **R**epudiation | denying an action later | accountability |
| **I**nformation disclosure | leaking data | confidentiality |
| **D**enial of service | making the service unavailable | availability |
| **E**levation of privilege | gaining rights you should not have | authorisation |

*Update:* threat modelling has become mainstream practice. The community's **Threat Modeling Manifesto** (2020) summarises it as four questions you keep asking as the system changes: what are we working on, what can go wrong, what will we do about it, and did we do a good enough job. It treats modelling as something the whole team does repeatedly, not a document written once by one expert. STRIDE and attack trees remain the common starting tools.

### Managing the mass of data

- **Hazard matrix**: hazards as rows, safety mechanisms as columns. If policy says each serious hazard needs **two independent mechanisms**, check each row has two entries; then an accident needs at least two failures.
- **STPA** (system-theoretic process analysis): start from the hazards and design the controls top-down, which helps untangle interacting control loops. It carries over to security.
- **Goal hierarchy**: organise safety and security goals in a hierarchy; it feeds a risk matrix or a risk treatment plan, depending on your industry's vocabulary.

## Quantifying risk

Safety engineers have numbers for component failure rates, software bug counts and operator error. The bible on human factors is James Reason's *Human Error* (see [Human error]({{ site.baseurl }}{% link _sec/03-02-human-error.md %})).

| Task | Rough error rate |
|---|---|
| simple, frequent, strong cues to success | about 1 in 100,000 operations |
| first time, confusing, needs logic, under pressure | the odds can be against success |

Three Mile Island and Chernobyl showed that however many design walkthroughs you do, the worst mistakes happen when the red lights go on for real. Lessons that follow:

- **Default to a safe state**: damp the reaction, level the aircraft, stop the car at the roadside. It is not foolproof. The 737 Max flight computer tried to keep the plane level using one faulty angle-of-attack sensor and dived it instead; a car may not know where the verge is.
- **Keep operator information and controls simple.** Old cockpits put the six vital instruments in the middle because stress causes tunnel vision. Today there may be fifty alarms. In the 2017 USS McCain collision, confusing controls left steering at the wrong station and an engine unthrottled.
- **Be realistic about who operates it.** A pilot has a known licence; a car driver may be old, drunk or distracted. Rare, important tasks are where security blunders happen too, so present risks in line with users' mental models (see [Mental shortcuts]({{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %}) and [Levels & hacking]({{ site.baseurl }}{% link _sec/25-02-levels-and-hacking.md %})).
- **Train on failures**: simulator instructors throw equipment failure, bad weather and confusion at pilots at once and feed what they see back to cockpit designers.

The **737 Max** is the expensive counter-example. Pressed to finish on time, engineers assumed pilots could cope with any failure, so the software skipped a proper FMEA and relied on one sensor although two were fitted.

- **Fault masking**: with three processors voting, one failure changes nothing visible yet erodes the safety margin. Keep faults *visible and testable* even when their effects are hidden.
- **Keep the safety case alive**: merge it with product documentation. A separate case gets sidelined after approval; the 737 Max case kept assumptions from the earlier model.

### Satan's computer

Safety and security differ in the **failure model**. Safety deals with random failure; security assumes a hostile opponent who triggers failures at the worst time in the worst way. A safety engineer may certify a flight control system at a mean time between failures of a billion hours; a security engineer asks whether an attacker can *force* that one-in-a-billion failure on demand. The book calls this programming Satan's computer, not Murphy's, and notes that Satan's computer is harder to test. (More on failure models: [Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %}).)

### Scoring tools since 2020

Real risk work also needs numbers for **vulnerabilities**, not only incidents. Three tools, all with limits (CVE handling itself comes later in this section):

| Tool | What it says | Limit |
|---|---|---|
| **CVSS v4.0** (FIRST, 2023) | a severity score from technical metrics; v4.0 adds a Threat metric for exploit maturity and separate scores that combine base, threat and environment | severity of the flaw, not your risk |
| **EPSS** (FIRST) | a daily-updated probability that a CVE will be exploited in the wild in the next 30 days | a statistical estimate; says nothing about your assets |
| **CISA KEV catalogue** (2021) | the list of vulnerabilities known to be exploited; US federal agencies must fix listed ones by a deadline, and many firms use it as a patch-first list | only what has been seen and reported |

Used together they answer "which of these 5,000 findings first?": known exploited first, then likely exploited, then severe on assets that matter.

> **Key idea:** threat modelling lists the assets on both sides and checks every trust barrier for spoofing, tampering and the rest. Then be honest about numbers: people fail under stress, redundancy hides faults, and an opponent chooses the moment of failure, so severity scores must be weighed by exploitation and by your own assets.
