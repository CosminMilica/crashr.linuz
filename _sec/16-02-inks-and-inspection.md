---
title: "Inks & inspection"
order: 2
level: printing-and-seals
summary: "The arms race between security printers and forgers: who forges, the three levels of inspection, the printer's toolbox, designing features people actually check, and why alteration beats forgery."
topics: ["security printing", "counterfeiting", "inspection levels", "alteration"]
takeaways:
  - "The Titanic effect is trusting the latest trick: the UK window thread was faked and tens of millions of fakes passed."
  - "Fooling primary inspection is easy and fooling tertiary is nearly impossible, so the real fight is at the secondary level."
  - "Layer features based on different physics, and make them obvious to the cashier, like the denomination in shifting ink."
  - "Features have a life cycle from secret to known to replaced; for documents, expect alteration more than forgery."
---

## An arms race

Once paper money, bonds and passports became common in the 19th century, printers and forgers began to evolve against each other like predator and prey. Each new technology helped one side, and the other side answered.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 142" role="img" aria-label="Zigzag timeline. Forgers gain photography; printers answer with colour printing and engraving. Forgers gain colour copiers; printers answer with holograms and colour-shifting ink. Forgers learn to copy foils; printers answer with polymer notes and chips.">
    <defs><marker id="race-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="60" rx="10" />
    <rect class="band" x="0" y="76" width="760" height="60" rx="10" />
    <text class="band-label" x="16" y="36">Forgers</text>
    <text class="band-label" x="16" y="106">Printers</text>
    <g class="node node--call"><rect x="108" y="16" width="160" height="40" rx="8" /><text x="188" y="36">photography</text></g>
    <g class="node node--proc"><rect x="218" y="86" width="160" height="40" rx="8" /><text x="298" y="106">colour, intaglio</text></g>
    <g class="node node--call"><rect x="298" y="16" width="160" height="40" rx="8" /><text x="378" y="36">colour copiers</text></g>
    <g class="node node--proc"><rect x="408" y="86" width="160" height="40" rx="8" /><text x="488" y="106">holograms, OVI</text></g>
    <g class="node node--call"><rect x="488" y="16" width="160" height="40" rx="8" /><text x="568" y="36">copied foils</text></g>
    <g class="node node--ok"><rect x="598" y="86" width="160" height="40" rx="8" /><text x="678" y="106">polymer, chips</text></g>
    <path class="edge" d="M243 56V84" marker-end="url(#race-head)" />
    <path class="edge" d="M338 86V58" marker-end="url(#race-head)" />
    <path class="edge" d="M433 56V84" marker-end="url(#race-head)" />
    <path class="edge" d="M528 86V58" marker-end="url(#race-head)" />
    <path class="edge" d="M623 56V84" marker-end="url(#race-head)" />
  </svg>
  <figcaption>Each move by one side is answered by the other; no feature stays safe for ever</figcaption>
</figure>

Governments play both sides: intelligence services forge other countries' passports, and in the Second World War both sides forged enemy currency (Nazi Germany's Operation Bernhard printed millions of fake British pounds).

**The Titanic effect** is believing too much in the latest trick. British notes of the 1990s had a "window thread", a metal strip woven through the paper that looks dotted in reflected light and solid against the light. It was thought hard to copy. A gang hot-stamped a cheap metal strip onto the surface and printed white bars over it, and passed tens of millions of pounds of fakes over several years.

Britain then moved to polymer (plastic) notes, a path Australia pioneered in 1988: the £5 in 2016, £10 in 2017, £20 in 2020 and £50 in 2021, and the old paper notes stopped being legal tender in 2022. King Charles III notes followed in 2024. Polymer notes were sold as unforgeable, yet fake polymer notes were circulating by 2018, and fake plastic £20s appeared before the real one was even issued.

## Who forges

| Opponent | Example | What makes them hard |
|---|---|---|
| **a state** | one country forging another's notes or passports | unlimited skill and the right presses and paper |
| **an organized gang** | a gang printing millions a month; a distributor faking vintage wine labels | professional printing knowledge |
| **amateurs** | someone with a scanner and an inkjet printer | there are very many of them, each works at small scale, and few have criminal records |

Cheap colour scanners and printers tempted people who would never have touched wet inks. Since the late 1990s amateurs have made most of the forgeries detected in the US. Their notes often wouldn't fool a bank teller, so they spend them in dark, noisy bars. A newer variant is "prop" or "movie money" bought legally online, marked as not legal tender in small print and passed in busy shops.

## Three levels of inspection

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Primary</span><span class="stack-mode">easy to fool</span></div>
    <ul><li>Untrained public, a new cashier</li><li>Little motivation: a dodgy note is easier to pass on than report</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Secondary</span><span class="stack-mode">the battleground</span></div>
    <ul><li>Trained, motivated staff: bank tellers, brand inspectors</li><li>Cheap, portable tools: UV lamp, detector pen, scanner</li><li>Serious forgers know these tools fully</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Tertiary</span><span class="stack-mode">nearly impossible to fool</span></div>
    <ul><li>The issuer's or maker's laboratory</li><li>The designers of the feature, with full equipment</li></ul>
  </div>
  <figcaption>Who checks, with what, and how hard they are to fool</figcaption>
</figure>

Fooling primary inspection is usually easy; fooling a well-run tertiary inspection is usually impossible. So the fight is at the secondary level, limited by the cost and bulk of the tools you can give field staff. Banknotes are the exception: there, designers now fight at the primary level too, where the limits are skill and, above all, motivation.

## The printer's toolbox

| Technique | How it works | Known weakness |
|---|---|---|
| **intaglio** | engraved plates press ink hard, leaving raised, sharp lines you can feel | the feel wears off; forgers crumple and dirty their notes |
| **letterpress numbering** | serial numbers pressed into the paper, mixed sizes and inks | defeats off-the-shelf numbering kit only |
| **Simultan presses** | print front and back at once: **see-through register** (halves that align against the light), **rainbowing** (colours that blend along a line) | hard on cheap kit, but not for gangs with presses |
| **watermark, threads** | thicker and thinner paper, fluorescent or metal threads | faked with faint grey printing, yet still good against amateurs |
| **embossing, laminates, laser engraving** | seal a photo onto a card, burn it into the plastic | photo substitution if the seal is weak |
| **optically variable ink (OVI)** | colour shifts, e.g. green to gold, with viewing angle | the ink is a controlled supply, but look-alike inks exist |
| **holograms, kinegrams** | foils that change image with angle; kinegrams are computed and switch between very different views | copied mechanically, or a new master made from scratch |
| **special inks** | magnetic, infrared, ultraviolet, photo- and thermochromic | need tools to check: secondary level |
| **microprinting, screen traps** | text too small to see without a lens; fine patterns that alias with scanner dot grids | high-end scanners and printers keep improving |
| **copy-stop marks** | patterns and watermarks that make compliant scanners and printers refuse | non-compliant equipment ignores them |
| **polymer windows** | clear areas with printed and foil features inside | forged within two years in the UK |
| **unique stock** | random fibres in each sheet, measured and signed in a printed barcode | needs a reader at each check |

Modern documents layer these. The US $100 note (2013) adds a blue 3D ribbon woven into the paper and a colour-shifting bell. Passports and ID cards now use **polycarbonate data pages**: the photo and data are laser-engraved inside fused plastic layers, often with clear windows and tilt images, backed by a chip.

A story shows why no single feature lasts. When UK bank cards got a full-colour moving Shakespeare hologram in 1988, its maker boasted that even a rival security printer given the real plates couldn't produce it. Seven years later a similar, larger Shakespeare hologram was on sale at a Singapore flea market, a forger's advertisement that he could do UK cards.

> **Note:** never rely on one protection technology. Combine features from different physics, so that when one is broken (foils become easy to copy) another (colour-shifting ink) still holds.

## Design for the person who looks

For years banknote designers aimed at secondary and tertiary inspection, while most notes are only ever checked by ordinary people at the primary level. The question that matters is how a cashier decides, in a second and without thinking, whether a note "feels right". The lessons from that work:

- the feature should carry a message about the item: print the **denomination** in colour-shifting ink, not some obscure pattern;
- it should obviously belong where it is, so it becomes part of the user's mental picture of the note;
- its effect should be obvious, distinct and easy to understand;
- there should be no common look-alike to imitate it with;
- it should be standardized.

The book praises the banknote community as one of the few parts of security engineering that took usability seriously (compare [Human error]({{ site.baseurl }}{% link _sec/03-02-human-error.md %})).

**Features have a life cycle.** A note may carry about twenty features, not all advertised. Some are told to tellers, then leak to forgers, until all are known and the note is replaced.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 128" role="img" aria-label="Feature life cycle. A note has about twenty secret features. They are told to tellers, forgers learn them, eventually all are exposed, and a new note replaces the old one, starting the cycle again. Stealing a vending machine and reading its software jumps straight from secret to all exposed.">
    <defs><marker id="life-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="42" width="134" height="40" rx="8" /><text x="68" y="62">20 secrets</text></g>
    <g class="node node--proc"><rect x="157" y="42" width="134" height="40" rx="8" /><text x="224" y="62">tellers told</text></g>
    <g class="node node--proc"><rect x="313" y="42" width="134" height="40" rx="8" /><text x="380" y="62">forgers learn</text></g>
    <g class="node node--call"><rect x="469" y="42" width="134" height="40" rx="8" /><text x="536" y="62">all exposed</text></g>
    <g class="node node--muted"><rect x="625" y="42" width="134" height="40" rx="8" /><text x="692" y="62">new note</text></g>
    <path class="edge" d="M135 62H155" marker-end="url(#life-head)" />
    <path class="edge" d="M291 62H311" marker-end="url(#life-head)" />
    <path class="edge" d="M447 62H467" marker-end="url(#life-head)" />
    <path class="edge" d="M603 62H623" marker-end="url(#life-head)" />
    <path class="edge" d="M68 42V22H536V40" stroke-dasharray="4 5" marker-end="url(#life-head)" />
    <text class="edge-label" x="302" y="15">steal a vending machine, read its checks</text>
    <path class="edge" d="M692 82V106H68V84" marker-end="url(#life-head)" />
    <text class="edge-label" x="380" y="122">retire and replace</text>
  </svg>
  <figcaption>Manual checks leak slowly; automated checks can leak all at once</figcaption>
</figure>

Automation speeds up the cycle. A thief who steals a vending machine and reads its software learns every check it makes, and does it faster the second time when the central bank sends out a new secret. Failures become sudden and complete. Meanwhile cash itself keeps shrinking in countries such as Sweden, where most payments are now by card or phone.

**Packaging follows a different model.** Fakes are found and sent to the lab; scientists find a difference (the hologram is slightly off); kits go to field inspectors to trace the source. Bulky or expensive kits mean few inspectors, and customs officers won't juggle a dozen vendors' gadgets. Ideas like microscopic UV barcodes on shrink-wrap failed on the cost of the microscope, laptop and link needed to check them.

## Altered, not forged

For many documents the threat is **alteration** of a genuine item, not forgery from scratch.

| Document | Attack | Defence | Status |
|---|---|---|---|
| **cheques** | get a genuine cheque (book and cancel a deposit), wash out the amount with household solvents | inks that run when solvents touch them | toner can be lifted; one crook handed victims pens with easily removed ink |
| **passports, IDs** | change the name, swap the photo, add or remove pages | chip passports (ICAO 9303) and chip ID cards, laser-engraved polycarbonate | data in the chip is signed by the issuing state |

Cheque fraud once dwarfed card fraud, and the volume made scrutiny impossible except for large amounts. In East Asia a stamped seal on a cheque allows cheap automatic checking; handwritten signatures don't (see the Biometrics section). The real fix was moving business payments to bank transfer: Germany did so and nearly ended cheque fraud by the early 2000s, and SEPA has since made transfers fast and cheap across the euro zone. Where cheques survive they are still hit: the US saw a surge of cheques stolen from the mail and washed, and FinCEN issued an alert about it in 2023.

The EU made chips with fingerprints mandatory in national ID cards issued from August 2021. But fakes have moved online as well. Since about 2024 sites have sold **AI-generated images of fake IDs** for about $15 each, aimed at remote identity checks where you photograph your card and take a selfie. A picture is only a picture: stronger checks read the chip over NFC with the phone and verify the issuing state's signature, test for a live person, and look for injected camera feeds.

> **Key idea:** printers and forgers are in an endless arms race, won at the secondary inspection level and lost at the primary one. Layer features of different kinds, design them for the person who really looks, and expect alteration of genuine documents more than forgery from scratch.
