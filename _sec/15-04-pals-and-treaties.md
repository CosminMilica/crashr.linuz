---
title: "PALs & treaties"
order: 4
level: nuclear-command
summary: "Permissive action links and the layers around them, the extreme care tamper resistance needs, and how to build sensors two distrustful states can both believe."
topics: ["PAL", "tamper resistance", "two-person rule", "treaty verification"]
takeaways:
  - "A PAL is the innermost of many layers: coded switches, tamper-sensing containers, weak links and penalty mechanisms."
  - "Assume the attacker will sacrifice several weapons to get one working, so protection must hold across many attempts."
  - "Procedures decay in people: launch officers cheated on proficiency tests, so surprise exams only help if not gamed."
  - "Between enemies, the side that would be cheated does every check: keys born inside sealed sensors, cut and choose on units."
---

## Permissive action links

The coded locks of the 1960s grew into **permissive action links** (PALs), which now protect most US nuclear weapons. Deployment was slow: PAL work began around 1961, yet twenty years later about half the US warheads in Europe still had simple four-digit locks. As arming options multiplied, PALs grew:

| Then | Later |
|---|---|
| one four-digit code | codes of 6, then 12 digits |
| one code per lock | several codes, with separate **enable** and **authorize** commands |
| fixed codes | codes that can be changed in the field, to recover after a false alarm |

> **Note:** a lock is only as good as its operators. Former launch officer Bruce Blair claimed that Strategic Air Command kept a Minuteman code set to all zeros until 1977 without telling its political masters; others say that was only the use-control code. Either way, a control that the people running it resent will be quietly weakened.

## Layers around the lock

A PAL is one layer of several. In general terms, as the book describes them:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">People and procedure</span><span class="stack-mode">around it</span></div>
    <ul><li>armed guards, defence in depth</li><li>two-person rule: no one alone near a weapon</li><li>zero-notice inspections</li><li>staff re-examined at any hour</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Containers</span><span class="stack-mode">outside it</span></div>
    <ul><li>tamper-sensing containers for small weapons</li><li>code devices guarded like weapons</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">PAL and coded switches</span><span class="stack-mode">inside it</span></div>
    <ul><li>enable and authorize codes</li><li>separate maintenance unlock code</li><li>codes changeable in the field</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Safety by design</span><span class="stack-mode">built in</span></div>
    <ul><li>environmental sensing</li><li>weak links that fail safe in fire or crash</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Last resort</span><span class="stack-mode">if tampered</span></div>
    <ul><li>disable the weapon for good, with no nuclear yield</li><li>destroy the code first</li></ul>
  </div>
  <figcaption>Each layer assumes the ones above it may already have failed</figcaption>
</figure>

| Layer | What it adds |
|---|---|
| **coded switches and procedures** | more independent conditions beyond the PAL itself |
| **tamper-sensing containers** | for weapons too small to bury the PAL deep inside |
| **weak links** | critical parts deliberately made to fail, harmlessly, in abnormal environments such as fire or impact |
| **penalty mechanisms** | if someone tries to get in without the code, the weapon is made permanently useless; wiping the code always comes first |

The threat model behind the last layer is harsh: a hostile state willing to steal a shipment would happily **sacrifice several weapons**, and some of its own technicians, to get one working. So the protection must hold across many attempts, not just one.

**Maintenance** needs the tamper protection turned off, which takes its own unlock code. The devices holding the firing and servicing codes are protected like the weapons.

## How much care it takes

The published goal is extreme: someone who held a weapon, had its drawings, and had the skills of a national laboratory should still be unable to detonate it without the code. Two examples of the care that requires:

| Threat found | Response |
|---|---|
| tests showed that tiny chip fragments survived the self-destruction of a control device carried on airborne command posts | the software was rewritten to store every key in two parts, placed more than 1 mm apart on the chip |
| a shaped charge's jet could, in theory, kill the tamper sensors faster than they can react | the "football", the President's command briefcase, is thick partly to give the alarm circuit time to wipe the codes |

Testing matches this. Besides independent verification and validation, **competing agencies** try hostile black-hat attacks on each design. Below the President, **dual control** rules everywhere, as in banking.

That said, procedures decay in people. In 2014 dozens of US Air Force missile launch officers at Malmstrom Air Force Base were caught cheating on their proficiency tests, and several commanders were removed. Surprise re-examinations only help if the exams themselves aren't gamed.

The same tamper-resistance ideas now protect bank cards, phones and HSMs; the Tamper resistance section covers them.

## Treaty verification

Arms control needs **monitoring that both sides believe**. The IAEA and the US Nuclear Regulatory Commission track fissile material in civil reactors and plants. A harder case was the seismic sensors designed in the US to verify a ban on nuclear tests: sensors placed in each side's test sites must detect a test that breaks the treaty, with high probability.

**Tamper sensing** was simple: the seismometer sits in a steel tube in a borehole filled with concrete, so any attempt to reach it shakes the very instrument that detects shaking. Random challenge inspections back this up.

**Authentication** was harder, because the starting assumption is **pervasive deceit**: no third party is trusted by both sides.

| Problem | Design response |
|---|---|
| far too much data (about 10<sup>8</sup> bits a day) for one-time tags | public-key signatures (RSA) |
| "our official defected, so that signature is forged" | the key is generated inside the sensor after both sides have sealed it, so nobody ever knew it |
| the side that builds the sensor may hide extra functions in it | **cut and choose**: one side builds several units, the other picks some at random and takes them apart |

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="One side builds several sensors. The other side picks a random sample and dismantles it. Both sides seal the remaining units together. The key is generated inside the sealed sensor. The sensor goes into a concrete-filled borehole. It sends signed readings that both sides can check.">
    <defs><marker id="treaty-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 30H258" marker-end="url(#treaty-head)" />
    <path class="edge" d="M482 30H518" marker-end="url(#treaty-head)" />
    <path class="edge" d="M630 56V114" marker-end="url(#treaty-head)" />
    <path class="edge" d="M518 140H482" marker-end="url(#treaty-head)" />
    <path class="edge" d="M258 140H222" marker-end="url(#treaty-head)" />
    <g class="node node--proc"><rect x="2" y="6" width="220" height="48" rx="8" /><text x="112" y="30">build several</text></g>
    <g class="node node--call"><rect x="262" y="6" width="220" height="48" rx="8" /><text x="372" y="30">open a sample</text></g>
    <g class="node node--proc"><rect x="522" y="6" width="216" height="48" rx="8" /><text x="630" y="30">seal together</text></g>
    <g class="node node--call"><rect x="522" y="116" width="216" height="48" rx="8" /><text x="630" y="140">key made inside</text></g>
    <g class="node node--proc"><rect x="262" y="116" width="220" height="48" rx="8" /><text x="372" y="140">into borehole</text></g>
    <g class="node node--ok"><rect x="2" y="116" width="220" height="48" rx="8" /><text x="112" y="140">signed readings</text></g>
  </svg>
  <figcaption>Neither side has to trust the other: each check is done by the side that would be cheated</figcaption>
</figure>

These problems came back later in electronic commerce, and again in **hardware attestation**, where a device must prove what it runs to a party that didn't build it. The book notes that many designers could have saved themselves grief by reading Gus Simmons' account of this work at Sandia.

Since the book: the Comprehensive Nuclear-Test-Ban Treaty (1996) has still not entered into force, because some of the states that must ratify it (including the US and China) have not. Its International Monitoring System of about 300 stations (seismic, hydroacoustic, infrasound and radionuclide) runs anyway and detected all six North Korean tests. In 2023 Russia withdrew its ratification, to mirror the US, which signed but never ratified.

> **Key idea:** a PAL is the innermost of many layers, each designed on the assumption that the others have failed. Verification between enemies works when every check is made by the side that would be cheated: keys born inside sealed devices, and samples chosen and opened by the other side.
