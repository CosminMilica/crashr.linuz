---
title: "Glue & paper"
order: 3
level: printing-and-seals
summary: "What a seal is, unique materials that act as fingerprints, why the glue is usually the weak point, and the tamper-evident PIN mailer that protects almost nothing."
topics: ["seals", "unclonable materials", "glue attacks", "PIN mailers"]
takeaways:
  - "A seal is a tamper-indicating device, not a lock: it records entry and is worth exactly as much as the inspection after it."
  - "Random materials such as fibre-loaded paper or laser speckle are the ancestors of PUFs, but need a costly reader at both ends."
  - "The join between tag and object usually fails: self-seal envelopes open with a knife, a hairdryer or a freezer."
  - "Pull-tab PIN mailers were read with light, filtering, heat or solvents; the stolen-post threat made the tab nearly pointless."
---

## What a seal is

The vulnerability assessment team at Los Alamos defines a seal, in short, as a **tamper-indicating device**: its job is to leave clear evidence, which can't be wiped away, that someone got in or interfered.

> **Note:** a seal is not a lock. It doesn't keep anyone out; it only records that someone got in. It is worth exactly as much as the inspection that follows.

Most seals put security printing on a substrate to make a tag, then fix the tag to the thing being protected: medicine packs, cargo containers, ballot boxes, evidence bags, hardware shipped to a data centre. The range is wide:

| Kind | Example | Strength |
|---|---|---|
| strap or cable tie | plastic strap with a serial number, easy to tighten, hard to loosen | low |
| adhesive label or tape | "void" tape that leaves a pattern when peeled; foil under a bottle cap | low to medium |
| bolt seal | steel bolt locked into a shackle, cut off with bolt cutters | resists force, but must be checked |
| active seal | an optical fibre looped round the object, watched by an attached laser unit for any stretch or break | high, and it can report remotely |

For freight containers, ISO 17712 grades mechanical seals as indicative, security or high-security, and customs programmes such as the US C-TPAT require the high-security class. A high grade means the seal resists force; it says nothing about whether anyone inspects it properly.

## Unique materials

Instead of printing something hard to copy, you can use a material that is **random by nature** and record its randomness.

| Example | The random property |
|---|---|
| paper loaded with optical fibres | the fibre pattern of each sheet |
| watermark magnetics (bank cards in Sweden, phone cards in Korea) | a high-coercivity magnetic pattern fixed at manufacture, untouched by normal card writers |
| Cold War arms control | a patch on a tank gun barrel roughened by a small explosive charge, read by laser speckle |
| ordinary paper | its surface roughness, read by laser speckle; robust to creasing, wetting, scribbling and even scorching |

Today these are called **physical unclonable functions (PUFs)**. The same idea lives inside many chips, where tiny manufacturing differences give each one a fingerprint to derive keys from.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Enrolment: measure the random pattern of the item, digitally sign the measurement, and print the signed code on the item or store it in a log. Checking: measure the pattern again, verify the signature on the printed code, and compare the two measurements.">
    <defs><marker id="puf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="740" height="62" rx="10" />
    <rect class="band" x="0" y="80" width="740" height="62" rx="10" />
    <text class="band-label" x="16" y="37">Enrol</text>
    <text class="band-label" x="16" y="111">Check</text>
    <g class="node node--proc"><rect x="96" y="17" width="180" height="40" rx="8" /><text x="186" y="37">measure pattern</text></g>
    <g class="node node--proc"><rect x="310" y="17" width="180" height="40" rx="8" /><text x="400" y="37">sign it</text></g>
    <g class="node node--muted"><rect x="524" y="17" width="200" height="40" rx="8" /><text x="624" y="37">print code on item</text></g>
    <g class="node node--proc"><rect x="96" y="91" width="180" height="40" rx="8" /><text x="186" y="111">measure again</text></g>
    <g class="node node--proc"><rect x="310" y="91" width="180" height="40" rx="8" /><text x="400" y="111">verify signature</text></g>
    <g class="node node--ok"><rect x="524" y="91" width="200" height="40" rx="8" /><text x="624" y="111">patterns match?</text></g>
    <path class="edge" d="M276 37H308" marker-end="url(#puf-head)" />
    <path class="edge" d="M490 37H522" marker-end="url(#puf-head)" />
    <path class="edge" d="M276 111H308" marker-end="url(#puf-head)" />
    <path class="edge" d="M490 111H522" marker-end="url(#puf-head)" />
  </svg>
  <figcaption>A unique material plus a digital signature: anyone with a reader and the public key can check, offline</figcaption>
</figure>

This makes it easy to tell individual heavy weapons apart in a treaty, where identifying each gun barrel is enough to stop cheating. For everyday documents the problem is economic: you need a costly scanner at both ends.

## The trouble with glue

Most seals still fix a printed tag to a crude object, and the join is where they fail. The standard answer is a **glue stronger than the tag**, so the tag tears or deforms if you pull it off: the foil under a drink cap, the backing of a blister pack. Done as part of a factory process (a pressurized lid with a pop-up button, a break-off cap) this works fairly well. Elsewhere it is often poor.

Self-seal envelopes are a good test. They are designed to tear when someone pulls the flap back. But lift the flap slightly and work a sharp knife back and forth, and you can cut the glue without tearing anything. Some glues soften with a hairdryer or turn brittle in a freezer. Or open the other end, where the glue was never meant to show tampering. Iron out the crumples afterwards.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 232" role="img" aria-label="Ways past a seal: forge the whole tag; lift it with a knife, heat, cold or solvent and put it back; go around it through an unsealed side; or obtain genuine blank seals. Each ends with an item that passes primary inspection.">
    <defs><marker id="glue-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="96" width="140" height="40" rx="8" /><text x="71" y="116">the seal</text></g>
    <g class="node node--proc"><rect x="200" y="4" width="290" height="40" rx="8" /><text x="345" y="24">forge the whole tag</text></g>
    <g class="node node--proc"><rect x="200" y="66" width="290" height="40" rx="8" /><text x="345" y="86">lift: knife, heat, cold</text></g>
    <g class="node node--proc"><rect x="200" y="128" width="290" height="40" rx="8" /><text x="345" y="148">go around: other side</text></g>
    <g class="node node--proc"><rect x="200" y="190" width="290" height="40" rx="8" /><text x="345" y="210">buy genuine blanks</text></g>
    <g class="node node--ok"><rect x="550" y="96" width="148" height="40" rx="8" /><text x="624" y="116">looks fine</text></g>
    <path class="edge" d="M141 116H170V24H198" marker-end="url(#glue-head)" />
    <path class="edge" d="M170 86H198" marker-end="url(#glue-head)" />
    <path class="edge" d="M170 116V148H198" marker-end="url(#glue-head)" />
    <path class="edge" d="M170 148V210H198" marker-end="url(#glue-head)" />
    <path class="edge" d="M490 24H520V116H548" marker-end="url(#glue-head)" />
    <path class="edge" d="M490 86H520" />
    <path class="edge" d="M490 148H520" />
    <path class="edge" d="M490 210H520V116" />
  </svg>
  <figcaption>Four routes past a tag-and-glue seal; most need only hand tools and patience</figcaption>
</figure>

Against the three inspection levels from [Inks &amp; inspection]({{ site.baseurl }}{% link _sec/16-02-inks-and-inspection.md %}), the envelope attack usually passes primary inspection, may well pass secondary (crumples happen in the post anyway), and probably fails tertiary.

**The motorway vignette** is a classic. Swiss and Austrian drivers bought a toll sticker for the windscreen. Peel it off to reuse it and the printing splits, part staying on the glass. So drivers dusted the glue first, brushing the sticker across the dashboard so that it would peel cleanly later. Both countries made this an offence. Both now also sell **digital vignettes** tied to the number plate and checked by cameras (Austria since 2018, Switzerland since 2023): the check moved from a seal to a database.

## PIN mailers

Banks used to print PINs on multipart stationery with impact printers: you tore the envelope open and the PIN was pressed into an inner slip. Laser printers brought **pull-tab mailers**, meant to work like a seal for a secret: you can't read the PIN without leaving visible evidence.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--3"><code>adhesive film</code><small>PIN printed on top</small></span>
    <span class="part part--2"><code>obscuring pattern</code><small>hides the toner</small></span>
    <span class="part part--1"><code>die-cut tab</code><small>pull to reveal</small></span>
  </div>
  <figcaption>A pull-tab PIN mailer, from the top layer down: pulling the tab removes the pattern behind the PIN</figcaption>
</figure>

Researchers at Cambridge (Mike Bond, Steven Murdoch and Jolyon Clulow) read the PIN through successive designs without pulling the tab:

| Attack | Trick |
|---|---|
| glancing light | hold the sheet so light hits it at about 10 degrees: dull toner stands out against shiny film |
| image filtering | scan it and filter out the grey pattern, keeping the dense black toner |
| thermal transfer | lay blank paper on top and run a hot iron over it |
| chemical transfer | blotting paper and an organic solvent lift the toner |

They told the banks in 2004 and published in 2005. The banks issued test standards, yet easily read mailers kept arriving.

The deeper problem is the threat model. A thief who can steal your new card from the mail takes the PIN letter too. The tab might stop a family member reading the PIN by accident; little else. The book's explanation is **compliance**: card scheme rules, audits and insurance inspections written for impact printers were too much trouble to rethink. Card and PIN posted days apart (see [PINs and HSMs]({{ site.baseurl }}{% link _sec/12-05-pins-and-hsms.md %})) does more than the tab.

Today many banks skip the paper altogether: you view or set your PIN in the banking app after logging in, which moves the protection to your phone and app login.

> **Key idea:** a seal records entry rather than preventing it, and its weakest part is usually the join between tag and object. Before paying for clever stationery, ask which real attack it stops.
