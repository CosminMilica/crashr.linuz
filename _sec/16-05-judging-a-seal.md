---
title: "Judging a seal"
order: 5
level: printing-and-seals
summary: "Uncontrolled sealing materials, protecting the wrong part, the real limits of inspection, and a whole-life checklist for evaluating any seal product."
topics: ["materials control", "threat model", "inspection", "evaluation"]
takeaways:
  - "A seal is only as good as control over blank seals, and often anyone can buy or forge the materials."
  - "Protect the part that carries the value: crooks re-encoded the stripe, and a hologram over four digits left twelve to re-emboss."
  - "Name the threat first: counterfeiting, alteration, duplication, simulation, diversion, dilution or substitution."
  - "In a 2006 study, 71 experts did no better than chance at spotting tampered products, so unique serials checked online help."
  - "Judge a seal over its whole life, from design and materials to application, wear, inspection, disposal and court."
---

## Who else can get the materials

A seal is only as good as the control over blank seals. Often there is none:

| Material | Who can get it |
|---|---|
| UK company seals (embossing plates in special pliers) | several firms make them, and orders were never checked: a letter that looks like it came from a law firm is enough |
| blister packs, holograms, colour-shifting inks for medicines | anyone who wants to buy them, at modest prices |
| courier tamper-evident plastic envelopes | anyone walking into the depot: swap the packaging before or after the parcel's trip |
| company envelopes and letterheads | anyone with a scanner and colour printer, now that firms print stationery on demand |

The book is blunt about company seals: their real purpose is to let lawyers charge extra for sealed documents. Most UK companies no longer use one.

**The sticky-tape myth.** Many people believe the police can't open an envelope without a trace if the flap is covered with tape burnished down by a thumbnail. Don't count on it. The Tsarist police wound letters out of sealed envelopes with a forked stick, read them and slid them back; letter writers across Europe answered with **letterlocking**, intricate folds, slits and seals meant to show tampering. Even if tape always marked, the opener needs only a stock of matching envelopes and a recipient who doesn't look closely.

> **Note:** for hardware shipped in tamper-evident bags, send the bag serial numbers by a separate channel and check them on arrival. A matching new bag from the same supplier otherwise defeats the whole scheme.

## Protecting the wrong part

When a token holds its value in two ways, crooks exploit the difference, or create one.

- **Stripe versus embossing.** In the late 1980s shop terminals read the magnetic stripe for authorization, while the paper voucher the customer signed was printed from the embossed numbers. Crooks re-encoded the stripe and left the embossing alone. The same two-channel gap came back later as magnetic-stripe fallback on chip cards (see [Chip and PIN]({{ site.baseurl }}{% link _sec/12-08-chip-and-pin.md %})).
- **A hologram over part of the number.** Card holograms covered only the last four digits, so a forger could flatten and re-emboss the other twelve. All the hologram ever said was "this was once a valid card"; most banks have dropped it.

Packaging needs the same care. First name the threat:

| Threat | Meaning |
|---|---|
| counterfeiting | a fake made from scratch |
| alteration | a genuine item changed (date, dose, amount) |
| duplication | extra copies of a genuine item, e.g. overproduction |
| simulation | an item that only looks like the brand |
| diversion | genuine goods sold outside their licensed market |
| dilution | genuine product stretched with something else |
| substitution | genuine packaging, other contents |

If the threat is a poisoner with a syringe, shrink-wrap and blister packs are not enough. You would need a **tamper-sensing membrane** that reacts visibly and permanently to the smallest puncture; such membranes exist but cost too much for consumer goods (the Tamper resistance section covers them).

## The limits of inspection

**People adapt to change.** Swap a card's dove hologram for a rabbit and shopkeepers say "oh look, they changed the hologram". The weeks after new banknotes come out are a bonanza for forgers, because nobody knows yet what the real ones look like.

**Too many genuine designs.** Passports, driving licences, letterheads, company seals and packaging come in endless variants. Without genuine samples to compare, every check drops to the primary level. Reference books (and online registers such as the EU's PRADO) show pictures but little about security features, and pictures can't show how a document feels. Crooks also obtain genuine documents corruptly, in rich countries as well as poor ones.

**Even experts can't tell.** At a 2006 seals symposium, Sonia Trujillo tampered with nine of thirty food and drug products using low-tech methods and asked 71 tamper-detection experts to pick the three tampered items in each set of ten. They did no better than chance, even taking far longer than the four seconds per item they were allowed. If experts who know tampering happened can't spot it, ordinary shoppers won't.

So a seal that the public or lightly trained staff can check, without an online database, remains an ideal. In practice tamper-evident packaging mainly **reassures customers**, then cuts product returns, shows due diligence and limits damages in court. Deterring clumsy tamperers comes somewhere after that.

**From packaging to registration.** Luxury firms copy banknote techniques, but people get a feel for money they handle daily, not for a perfume box they see once a year. So brands move to **unique serial numbers** that anyone can check online, often through a QR code or NFC tag on the pack (Amazon's Transparency codes are one example). This enlists customers as inspectors, which aligns incentives better, but false alarms hurt: the book's author had a genuine, shop-bought copy of Windows flagged as pirated, was asked to pay again, and stopped buying Windows machines.

## A whole-life checklist

Don't just ask "can the seal be removed some other way?". Follow it through its whole life.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 132" role="img" aria-label="Seal life cycle: design and test, manufacture, materials control, application, then use and wear, inspection, disposal, and finally evidence in court. Application and inspection, the steps done by people, are highlighted.">
    <defs><marker id="life2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="8" width="170" height="40" rx="8" /><text x="86" y="28">design, test</text></g>
    <g class="node node--proc"><rect x="197" y="8" width="170" height="40" rx="8" /><text x="282" y="28">manufacture</text></g>
    <g class="node node--proc"><rect x="393" y="8" width="170" height="40" rx="8" /><text x="478" y="28">materials</text></g>
    <g class="node node--call"><rect x="589" y="8" width="170" height="40" rx="8" /><text x="674" y="28">application</text></g>
    <g class="node node--proc"><rect x="589" y="88" width="170" height="40" rx="8" /><text x="674" y="108">use, wear</text></g>
    <g class="node node--call"><rect x="393" y="88" width="170" height="40" rx="8" /><text x="478" y="108">inspection</text></g>
    <g class="node node--proc"><rect x="197" y="88" width="170" height="40" rx="8" /><text x="282" y="108">disposal</text></g>
    <g class="node node--muted"><rect x="1" y="88" width="170" height="40" rx="8" /><text x="86" y="108">court</text></g>
    <path class="edge" d="M171 28H195" marker-end="url(#life2-head)" />
    <path class="edge" d="M367 28H391" marker-end="url(#life2-head)" />
    <path class="edge" d="M563 28H587" marker-end="url(#life2-head)" />
    <path class="edge" d="M674 48V86" marker-end="url(#life2-head)" />
    <path class="edge" d="M589 108H565" marker-end="url(#life2-head)" />
    <path class="edge" d="M393 108H369" marker-end="url(#life2-head)" />
    <path class="edge" d="M197 108H173" marker-end="url(#life2-head)" />
  </svg>
  <figcaption>Evaluate the seal at every stage of its life; amber marks where people do the work</figcaption>
</figure>

| Stage | Questions |
|---|---|
| **design and test** | Has someone who really knows what they're doing tried hard to break it? What counts as a defeat: tampering, forgery, alteration, loss of evidential value, or a publicity stunt that hurts your credibility? Has the design team a record of beating rivals' products? |
| **manufacture, age** | How long has it been in the field? Will new technology make it easier to defeat soon? |
| **materials** | Who else can buy, forge or steal blank seals? |
| **application** | Will the person applying it ever be careless or corrupt? How will you cope? Does it cover the right part, and enough, of the product? |
| **use and wear** | What do dirt, oil, vibration, cleaning, weather, petrol, sweat or a dunk in beer do to it? Should it react visibly to them? How often will it fail at random, and what then? |
| **inspection** | Who is supposed to spot a forgery? If the public, how often do they see the genuine article? Has the vendor measured false accept and false reject rates? If field staff, what do their tools and training cost, and are they motivated to find and report defects? |
| **disposal** | Do you mind if someone recovers old seals from the bin? |
| **court** | Can the other side find independent experts? Would rebutting your claims be an impossible burden for a defendant, so that a judge throws the case out? What if your company is sold to a crook? |

Defeating seals is about **fooling people, not beating hardware**. For the people who apply and check seals, analyse motive, opportunity, skills, audit and accountability. Be most careful where the enemy applies the seal (contract manufacture) or where the applier is open to corruption (a garage keen to win a haulier's business). Then work through the effect of seal failures and inspection errors from every side: the client, the opponent, innocent users, and the courts.

This whole-life view is the same assurance process you need for any system, covered later in the book's material on assurance and evaluation.

> **Key idea:** judge a seal over its whole life, from design to the courtroom. Most seals fail through uncontrolled materials, protection on the wrong part, or inspectors who can't or won't see, rather than through clever attacks on the seal itself.
