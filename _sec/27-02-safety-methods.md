---
title: "Safety methods"
order: 2
level: secure-development
summary: "What security engineers borrow from safety engineering: the safety case, designing hazards out, fault trees as threat trees, and failure modes and effects analysis."
topics: ["safety case", "threat tree", "FMEA", "hazard elimination"]
takeaways:
  - "Safety engineering ends in a safety case: the argument and evidence that you exercised due care."
  - "Best defence is to design the hazard out, as with the motor reversing circuit or SWIFT's direct bank keys."
  - "Fault and threat trees work top-down from unacceptable outcomes; branches sharing a leaf show where one fix stops many attacks."
  - "FMEA works bottom-up from each component's failure modes; use both, since neither runs itself."
  - "Challenger shows failures are organisational: two known facts never met at the top."
---

## Critical systems

A **critical system** is one where a certain class of failure must be avoided if at all possible. It can be safety-critical (flight controls, automatic braking), business-critical, security-critical or critical to the environment. Safety engineers have worked on this for decades, and security engineering borrows their methods. The next four lessons are the main ones.

## The safety-engineering procedure

Safety engineering, like classical security engineering, works from analysis to specification to product, and assumes safety is built in from the start. The usual steps:

| Step | What you produce |
|---|---|
| identify hazards, assess risks | a hazard list with risk scores |
| choose a strategy | avoid, constrain, add redundancy |
| trace hazards to components | the hardware, software and operator procedures that are now *critical* |
| safety functional requirements | what the safety mechanisms must do |
| safety integrity requirements | how likely they must be to do it correctly |
| test plan | evidence that the failure rates are met |

The result is not only a system you dare run but a **safety case**: the argument and evidence (hazard analysis, requirements, component and system test results) that you exercised due care. Sometimes an accredited third party must do the testing. Basic frameworks are **IEC 61508** (programmable electronics, for instance chemical plant control) and its industry offshoots, such as **ISO 26262** for road vehicles. Cars add a supply chain: the brand carries the liability, the original equipment manufacturer (OEM) builds the vehicle, and tier 1 suppliers deliver subsystems built from other firms' parts, so the safety case is spread over many companies and indemnities. *Update:* the security counterpart for road vehicles, **ISO/SAE 21434**, was published in 2021; the book still calls it a draft.

> **Note:** safety certification can delay security patches, because changing certified software means redoing the case. Expect that tension in any regulated product.

## Hazard analysis: design the hazard out

The best defence is to remove the hazard. The classic example is a motor reversing circuit. If a double-pole switch reverses the battery current through the motor, a half-moved switch shorts the battery and may start a fire. Swap the battery and motor in the circuit and a half-moved switch can only short the motor. Safety is about correct *failure*, not only correct operation.

The same idea in security:

- **SWIFT's early design**: banks exchanged authentication keys directly with each other, so SWIFT itself could not forge a transaction and needed less trust (see [SWIFT and wires]({{ site.baseurl }}{% link _sec/12-04-swift.md %})).
- **Minimising the trusted computing base** is hazard elimination.
- **Privacy**: a contact-tracing app can keep a central database of everyone's location history, or keep Bluetooth contacts on each phone and upload only a sick person's contacts. The second design removes the hazard, but then you must decide how much tracing ability you give up.

## Fault trees and threat trees

When hazards cannot be eliminated, ask what could cause the bad outcome. A **fault tree** puts the undesired event at the root and lists its immediate causes below it, then the causes of those, and so on. It is top-down, and it suits systems with few, well-known bad outcomes. In security it is called a **threat tree** or attack tree. This one is for ATM card forgery, in the style of the book's example:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 382" role="img" aria-label="A threat tree. The root is: forged ATM card works. Four branches below it: steal keys (leaves bank insider, contractor, security module abuse, and a green countermeasure leaf, dual control), protocol flaw (fake reply, swap cipher), break crypto (guess key, bug in ATM) and skimming (false terminal, shoulder surfing).">
    <g class="node node--call"><rect x="250" y="10" width="260" height="44" rx="8" /><text x="380" y="32">forged ATM card works</text></g>
    <path class="edge" d="M380 54V77H96V100" />
    <g class="node node--proc"><rect x="8" y="100" width="176" height="44" rx="8" /><text x="96" y="122">steal keys</text></g>
    <path class="edge" d="M20 144V348" />
    <path class="edge" d="M20 192H36" />
    <g class="node node--muted"><rect x="36" y="172" width="148" height="40" rx="8" /><text x="110" y="192">bank insider</text></g>
    <path class="edge" d="M20 244H36" />
    <g class="node node--muted"><rect x="36" y="224" width="148" height="40" rx="8" /><text x="110" y="244">contractor</text></g>
    <path class="edge" d="M20 296H36" />
    <g class="node node--muted"><rect x="36" y="276" width="148" height="40" rx="8" /><text x="110" y="296">module abuse</text></g>
    <path class="edge" d="M20 348H36" />
    <g class="node node--ok"><rect x="36" y="328" width="148" height="40" rx="8" /><text x="110" y="348">dual control</text></g>
    <path class="edge" d="M380 54V77H286V100" />
    <g class="node node--proc"><rect x="198" y="100" width="176" height="44" rx="8" /><text x="286" y="122">protocol flaw</text></g>
    <path class="edge" d="M210 144V244" />
    <path class="edge" d="M210 192H226" />
    <g class="node node--muted"><rect x="226" y="172" width="148" height="40" rx="8" /><text x="300" y="192">fake reply</text></g>
    <path class="edge" d="M210 244H226" />
    <g class="node node--muted"><rect x="226" y="224" width="148" height="40" rx="8" /><text x="300" y="244">swap cipher</text></g>
    <path class="edge" d="M380 54V77H476V100" />
    <g class="node node--proc"><rect x="388" y="100" width="176" height="44" rx="8" /><text x="476" y="122">break crypto</text></g>
    <path class="edge" d="M400 144V244" />
    <path class="edge" d="M400 192H416" />
    <g class="node node--muted"><rect x="416" y="172" width="148" height="40" rx="8" /><text x="490" y="192">guess key</text></g>
    <path class="edge" d="M400 244H416" />
    <g class="node node--muted"><rect x="416" y="224" width="148" height="40" rx="8" /><text x="490" y="244">bug in ATM</text></g>
    <path class="edge" d="M380 54V77H666V100" />
    <g class="node node--proc"><rect x="578" y="100" width="176" height="44" rx="8" /><text x="666" y="122">skimming</text></g>
    <path class="edge" d="M590 144V244" />
    <path class="edge" d="M590 192H606" />
    <g class="node node--muted"><rect x="606" y="172" width="148" height="40" rx="8" /><text x="680" y="192">false terminal</text></g>
    <path class="edge" d="M590 244H606" />
    <g class="node node--muted"><rect x="606" y="224" width="148" height="40" rx="8" /><text x="680" y="244">shoulder surf</text></g>
  </svg>
  <figcaption>A threat tree: any branch is enough (OR); a countermeasure leaf can cut a whole branch</figcaption>
</figure>

How to use a tree:

1. Start from each outcome you cannot accept and write every immediate cause.
2. Recurse on each cause until you reach leaves: a technical attack, an operational blunder, a physical intrusion.
3. Read the leaves as a set. Branches that share a leaf show **commonality**: one countermeasure there disrupts many attacks.
4. In some variants each attack branch gets countermeasure sub-branches, which get counter-countermeasure branches, and so on.

The US Department of Defense requires threat trees, and an accreditor who finds significant attacks you missed can fail the product. A finished tree is an attack manual, so it may be classified. Fault trees are the natural method when the system is complex but the bad outcomes are few.

## Failure modes and effects analysis

**FMEA**, pioneered by NASA, goes the other way: bottom-up. For each component, ask how it can fail and trace the consequences up to the mission. It fits systems with few, well-understood critical parts. If you fly over an ocean where you cannot glide to land, engine power is critical, so you study its failure modes (from a broken connecting rod to running out of fuel), demand reliable engines, regulate maintenance, add fuel tanks and, with many passengers, add engines and drill the crew.

| | Fault tree / threat tree | FMEA |
|---|---|---|
| direction | top-down: from outcome to causes | bottom-up: from component to effect |
| starts with | the few outcomes you must avoid | the list of components |
| good for | complex systems, few bad outcomes | few critical, well-known components |
| security twist | trace attack paths | add an opponent at a location |

The case that shows what FMEA is for is the 1986 **Challenger** loss. The booster O-ring was known to be a risk by NASA's project manager, who had seen damage on earlier flights. The contractor knew cold made it worse. The two facts never met at the top. A cold, stiff O-ring failed, and seven crew died; the physicist Richard Feynman showed on television how a chilled O-ring stays dented. The lesson is that failures are also **organisational**: when protection crosses institutional boundaries, you must consider law and economics as well as engineering. The Boeing 737 Max (next module) shows a later version.

> **Note:** both methods depend on the analyst knowing the system well. Neither runs itself: two analysts may reach different results, and a small change to one subsystem can invalidate the whole analysis. In practice you combine them (next module). For how failure is modelled in distributed systems, see [Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %}).

> **Key idea:** remove hazards where you can, then work top-down (fault or threat trees) from the outcomes you cannot accept and bottom-up (FMEA) from the components, and build a safety case that records why you believe the system is safe, not just that you tested it.
