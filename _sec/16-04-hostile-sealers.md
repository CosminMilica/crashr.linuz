---
title: "Hostile sealers"
order: 4
level: printing-and-seals
summary: "System-level seal failures: when the enemy applies the seal, contract overproduction, staff who skip their checks, anti-evidence seals, and why innocent breakage destroys evidential value."
topics: ["overproduction", "insiders", "gundecking", "anti-evidence seals"]
takeaways:
  - "Seals face hostile customers and insiders: the applier or checker may be the enemy, and reuse looks like random failure."
  - "When the enemy applies the seal, overproduction yields perfect fakes; use hidden suppliers and serials checked online or offline."
  - "Gundecking means lazy checkers; an anti-evidence seal emits codes that inspectors record and stops if tampered with."
  - "Innocent breakage gives every tamperer an excuse, so claiming a seal is unbreakable can convict the innocent."
---

## A wristband that teaches everything

At a busy swimming pool, swimmers get a paper wristband, a new colour every twenty minutes; when a colour's time is up, its wearers must leave. The band is waxed paper, printed and numbered, with glue at one end and cross-cuts so it shreds if torn off carelessly. It is easy to beat:

| Attack | How |
|---|---|
| buy blanks | the supplier sells boxes of 100 online for a few dollars |
| reuse | ease it off gently, pulling from alternate sides: crumpled but intact, like a band put on clumsily |
| never stick it | leave the backing on and close it with a safety pin or your own glue |

Yet it is fit for purpose, because hardly anyone has a reason to cheat: serious swimmers come when it is quiet and hold season tickets anyway. It still shows almost every systemic weakness of seals:

- **the customer is the enemy**, and **the customer applies the seal**;
- the damage from reuse looks just like **random failure**;
- unused seals can be bought, and fakes made cheaply;
- **effective inspection is impossible** at the poolside.

The book adds that this paper band is harder to defeat than many seals sold for high-value industrial use.

## Who you are sealing against

| Setting | Main opponent |
|---|---|
| military | a disloyal soldier, or enemy special forces sabotaging equipment |
| nuclear monitoring | the host government diverting fissile material from a civil reactor |
| voting equipment | election officials |
| contract manufacturing | the contractor making more than you ordered |
| vintage wine | sometimes the brand owner himself |

Elections show the insider case clearly. In Mesa County, Colorado, in 2021, the county clerk let an outsider into a secure voting-system update; images of the equipment's hard drives later appeared online. She was convicted in 2024. Seals and logs on election equipment are aimed first at the officials who hold the keys.

## When the enemy applies the seal

The hardest case is when the opponent applies the seal. A brand outsources production and fears the factory will run an extra night shift. **Overproduction** is the largest source of counterfeit goods by value: the fakes come from the real process and real materials, and grey markets distribute them. Detecting it is hard, proving it in court harder.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 196" role="img" aria-label="Three separate suppliers, kept secret from the plant, provide numbered glass, UV-marked labels and hologram caps to the assembly plant. Goods go to shops; extra units leak to the grey market and from there to shops too. Field agents buy samples in shops, and the brand checks their serial numbers.">
    <defs><marker id="over-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="8" width="170" height="40" rx="8" /><text x="86" y="28">glass, serial</text></g>
    <g class="node node--muted"><rect x="1" y="78" width="170" height="40" rx="8" /><text x="86" y="98">label, UV ink</text></g>
    <g class="node node--muted"><rect x="1" y="148" width="170" height="40" rx="8" /><text x="86" y="168">cap, hologram</text></g>
    <g class="node node--call"><rect x="226" y="78" width="170" height="40" rx="8" /><text x="311" y="98">assembly plant</text></g>
    <g class="node node--proc"><rect x="452" y="78" width="130" height="40" rx="8" /><text x="517" y="98">shops</text></g>
    <g class="node node--muted"><rect x="452" y="148" width="130" height="40" rx="8" /><text x="517" y="168">grey market</text></g>
    <g class="node node--proc"><rect x="620" y="78" width="138" height="40" rx="8" /><text x="689" y="98">agent buys</text></g>
    <g class="node node--ok"><rect x="620" y="148" width="138" height="40" rx="8" /><text x="689" y="168">check serials</text></g>
    <path class="edge" d="M171 28H198V98" />
    <path class="edge" d="M171 168H198V98" />
    <path class="edge" d="M171 98H224" marker-end="url(#over-head)" />
    <path class="edge" d="M396 98H450" marker-end="url(#over-head)" />
    <path class="edge" d="M311 118V168H450" stroke-dasharray="4 5" marker-end="url(#over-head)" />
    <text class="edge-label" x="380" y="160">extra units</text>
    <path class="edge" d="M517 148V120" marker-end="url(#over-head)" />
    <path class="edge" d="M582 98H618" marker-end="url(#over-head)" />
    <path class="edge" d="M689 118V146" marker-end="url(#over-head)" />
  </svg>
  <figcaption>Split the packaging between secret suppliers, number every part, and check what is really on sale</figcaption>
</figure>

Typical defences for high-value goods such as cosmetics:

- buy packaging parts from several suppliers whose identities the plant doesn't know;
- embed serial numbers in them (laser-engraved in the glass, printed in UV-only ink on the wrapping);
- let field agents verify serials online, or sign the set of serials on the pack so they can be checked offline (see [Signing &amp; blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})).

Medicines now work this way by law. Under the EU Falsified Medicines Directive, since February 2019 nearly every prescription medicine pack carries a unique serial number in a 2D barcode plus an anti-tampering seal, and the pharmacy checks the serial against a central database before handing it over. The US Drug Supply Chain Security Act moved to unit-level electronic tracing from November 2023, with grace periods that ended in stages through 2025 and, for the smallest pharmacies, 2026.

**Seals need companion controls.** A vineyard can label a thousand extra cases of blended wine as vintage. South Africa puts a government seal with a unique number on every bottle; the seal doesn't prove fraud, but it makes cheating harder to hide from inspection and audit.

**Inspection is harder than it looks.** A distributor who bought fakes on the grey market sells them fast, so inspectors find only genuine stock in his storeroom. Staff can cheat without the firm knowing: cabin crew have bought fake perfume and watches abroad and sold them on board, while the airline's warehouse and trolleys held only genuine goods. So agents must make **sample purchases** where customers buy, and the seal must support checking a single item.

## Gundecking

Seals also depend on the honesty and diligence of the low-paid people who apply and check them.

- **Corrupt applier.** A truck's speed limiter sensor is secured with wire and a crimped lead seal. Bribe the garage to wind the wire the wrong way, and unscrewing the sensor loosens the wire instead of snapping the seal (see [Tickets &amp; tachographs]({{ site.baseurl }}{% link _sec/14-04-tickets-and-tachographs.md %})). Much easier than casting fake sealing tongs.
- **Careless applier.** Airport tape seals on X-rayed bags are often stuck badly: not across the zip, loose at one end, or on one compartment out of several.
- **Lazy checker.** "Gundecking" is naval slang for pretending to have done your duty while you were down on the gun deck having a smoke. How do you know your staff really looked at each of thousands of container seals at a port?

One answer is an **anti-evidence seal**. Each seal holds a small processor with a secret key that produces a new code every minute or so. Inspectors visit every container and record its current code. If the seal detects tampering, it erases its key and can produce no more codes.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Normal case: the seal holds a key, shows a new code every minute, the inspector records it and headquarters verifies it. Tamper case: tampering erases the key, so there is no valid code to bring back, and headquarters suspects either the seal or the inspector.">
    <defs><marker id="anti-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">seal with key</text></g>
    <g class="node node--proc"><rect x="200" y="10" width="190" height="40" rx="8" /><text x="295" y="30">code each minute</text></g>
    <g class="node node--proc"><rect x="420" y="10" width="160" height="40" rx="8" /><text x="500" y="30">inspector notes</text></g>
    <g class="node node--ok"><rect x="610" y="10" width="148" height="40" rx="8" /><text x="684" y="30">HQ verifies</text></g>
    <g class="node node--call"><rect x="1" y="100" width="170" height="40" rx="8" /><text x="86" y="120">tampering</text></g>
    <g class="node node--call"><rect x="200" y="100" width="190" height="40" rx="8" /><text x="295" y="120">key erased</text></g>
    <g class="node node--call"><rect x="420" y="100" width="160" height="40" rx="8" /><text x="500" y="120">no valid code</text></g>
    <g class="node node--call"><rect x="610" y="100" width="148" height="40" rx="8" /><text x="684" y="120">suspect both</text></g>
    <path class="edge" d="M171 30H198" marker-end="url(#anti-head)" />
    <path class="edge" d="M390 30H418" marker-end="url(#anti-head)" />
    <path class="edge" d="M580 30H608" marker-end="url(#anti-head)" />
    <path class="edge" d="M86 50V98" stroke-dasharray="4 5" marker-end="url(#anti-head)" />
    <path class="edge" d="M171 120H198" marker-end="url(#anti-head)" />
    <path class="edge" d="M390 120H418" marker-end="url(#anti-head)" />
    <path class="edge" d="M580 120H608" marker-end="url(#anti-head)" />
  </svg>
  <figcaption>The proof of "untouched" is a secret the seal destroys when touched, so there is nothing left to forge</figcaption>
</figure>

A missing code means something is wrong with the container or with the inspector, and both are worth knowing. The seal stores evidence of *no* tampering and destroys it on tampering, leaving an attacker nothing to counterfeit.

> **Note:** carelessness covers for corruption. If many appliers are sloppy, the one defect you bribed for proves nothing about dishonesty.

## When seals break by themselves

Seals fail innocently too. Speed limiter seals often break when a truck engine is steam-cleaned, so a broken seal alone won't convict a driver, and drivers know it. A spy who opens a well-sealed envelope can tape it shut with a sticker reading "opened by customs" or "damaged in transit".

<figure class="flow" style="--w: 620px">
  <svg viewBox="0 0 620 120" role="img" aria-label="A broken seal can come from tampering, from cleaning or wear, or from a fake 'damaged in transit' repair. The inspector sees the same broken seal in all three cases, so it is weak evidence.">
    <defs><marker id="broken-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="2" width="220" height="34" rx="8" /><text x="111" y="19">tampering</text></g>
    <g class="node node--muted"><rect x="1" y="43" width="220" height="34" rx="8" /><text x="111" y="60">cleaning, wear</text></g>
    <g class="node node--muted"><rect x="1" y="84" width="220" height="34" rx="8" /><text x="111" y="101">"damaged in transit"</text></g>
    <g class="node node--proc"><rect x="300" y="40" width="170" height="40" rx="8" /><text x="385" y="60">broken seal</text></g>
    <g class="node node--muted"><rect x="510" y="40" width="108" height="40" rx="8" /><text x="564" y="60">no proof</text></g>
    <path class="edge" d="M221 19H260V60H298" marker-end="url(#broken-head)" />
    <path class="edge" d="M221 60H260" />
    <path class="edge" d="M221 101H260V60" />
    <path class="edge" d="M470 60H508" marker-end="url(#broken-head)" />
  </svg>
  <figcaption>Different causes, same evidence: a broken seal can't tell you which one happened</figcaption>
</figure>

What this costs depends on the goal:

| Goal | Effect of occasional innocent breakage |
|---|---|
| stop large-scale forgery of a product | little: a few broken seals don't matter |
| support prosecutions | serious: every broken seal has an innocent explanation |
| claim the seal is unbreakable | dangerous: overtrust can convict the innocent, then destroy the product's credibility |

UK curfew tags (see [Curfew tags]({{ site.baseurl }}{% link _sec/14-06-curfew-tags.md %})) show the last case. The vendors boasted of tamper resistance but refused to give the defence samples to test. Suspects under control orders were released when the evidence couldn't stand up, and the firms later lost their contracts for billing the government for tagging people who were dead or in jail.

> **Key idea:** the hard seal problems are about people, not materials: the enemy who applies the seal, the insider who applies it wrong, the checker who doesn't look, and innocent breakage that gives every tamperer an excuse.
