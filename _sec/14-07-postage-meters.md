---
title: "Postage meters"
order: 7
level: metering
summary: "From sealed mechanical counters to cryptographic indicia: the real threat was corrupt insiders, MACs beat signatures, and the goal is to stop reuse, not reprinting."
topics: ["postage meter", "indicia", "MAC", "insider fraud"]
takeaways:
  - "The real enemy was bulk mailers bribing postal staff, not forgers, so the control had to work against insiders."
  - "A digital indicium carries cryptographic proof, produced by a tamper-resistant meter with a key and a value counter."
  - "Check in bulk offline for patterns of forgery rather than every item in real time, which suits cheap MACs."
  - "A MAC of only two digits proved enough to catch systematic abuse before it grew."
  - "Stop people using a stamp twice, not printing it twice: grey-listed until it passes a sorting office."
---

## From stamps to meters

Stamps (Britain, 1840) became a small currency of their own. Bulk mailers found them clumsy, so **postage meters** appeared around 1900 and spread through the 20th century. A meter prints an **indicium**, a printed stamp with a date so old ones can't be peeled off and reused, and counts the value it has printed on a sealed mechanical register. You took the meter to the post office to be read and reset, and the counter clerk who knew you checked the date and serial number on your mail.

| Step | Year | How credit was controlled |
|---|---|---|
| mechanical meters | early 1900s | sealed counter, read at the post office |
| reset by phone | 1979 | the meter held a tape of one-time recharge codes |
| DES recharge codes | 1981 | the code depended on the meter's counter, so lying about usage blocked the next recharge |
| digital indicia | 2000 on | the indicium itself carries cryptographic proof |

## Who the enemy really was

In 1990 the US Postal Service asked whether cryptography could make better meters, worried that colour scanners and copiers would make indicia easy to forge. A threat analysis found that forgery and meter tampering were not the big problem. The big problem was **bulk mailers bribing postal staff** to slip truckloads of junk mail in unpaid, often with a forged meter plate claiming a different home post office. Losses ran to hundreds of millions of dollars a year, and the 1990s saw several big convictions.

This is the insider lesson from [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %}) again: a control that looks aimed at outsiders often has to work against your own staff.

## Digital indicia

The answer was an indicium that machines can read and check anywhere in the mail stream. It carries:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>from</code><small>sender</small></span>
    <span class="part part--1"><code>to</code><small>recipient</small></span>
    <span class="part part--plain"><code>meter</code><small>serial no.</small></span>
    <span class="part part--plain"><code>date</code><small>posted</small></span>
    <span class="part part--2"><code>rate</code><small>postage</small></span>
    <span class="part part--2"><code>AR</code><small>ever used</small></span>
    <span class="part part--2"><code>DR</code><small>left</small></span>
    <span class="part part--3"><code>auth</code><small>MAC or sig.</small></span>
  </div>
  <figcaption>A digital indicium: who, where, when, how much, and a code that only the meter can make</figcaption>
</figure>

The meter's tamper-resistant processor holds the key. Inspectors sample mail at sorting offices and check not just that each item is paid, but that it is on a sensible route from its claimed origin. The USA started in 2000, with startups also licensed to sell **online postage** you print at home; Germany and the UK followed in 2004, Canada in 2006.

The model is the prepayment meter of [Prepaid tokens]({{ site.baseurl }}{% link _sec/14-02-prepaid-tokens.md %}) again: a tamper-resistant value counter with a key, spending until empty, refilled from higher up by a code bought with a card. Many meters add a bookkeeping check of the kind described in the Banking section (Clark-Wilson):

<figure class="flow" style="--w: 600px">
  <svg viewBox="0 0 600 120" role="img" aria-label="The ascending register holds all value ever printed and the descending register holds the credit left. Their sum must equal the total setting, the sum of all credit ever authorised. If it doesn't, the meter locks until an inspector opens it.">
    <defs><marker id="pm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H230" marker-end="url(#pm-head)" />
    <path class="edge" d="M141 90H230" marker-end="url(#pm-head)" />
    <path class="edge" d="M370 40H458" marker-end="url(#pm-head)" />
    <path class="edge" d="M300 62V90" marker-end="url(#pm-head)" />
    <text class="edge-label" x="186" y="30">+</text>
    <text class="edge-label" x="186" y="80">+</text>
    <text class="edge-label" x="414" y="30">equal?</text>
    <text class="edge-label" x="335" y="82">no</text>
    <g class="node node--proc"><rect x="1" y="18" width="140" height="44" rx="8" /><text x="71" y="40">AR: used</text></g>
    <g class="node node--proc"><rect x="1" y="68" width="140" height="44" rx="8" /><text x="71" y="90">DR: left</text></g>
    <g class="node node--muted"><rect x="232" y="18" width="138" height="44" rx="8" /><text x="301" y="40">AR + DR</text></g>
    <g class="node node--ok"><rect x="460" y="18" width="138" height="44" rx="8" /><text x="529" y="40">total sold</text></g>
    <g class="node node--call"><rect x="232" y="92" width="138" height="26" rx="8" /><text x="301" y="105">lock meter</text></g>
  </svg>
  <figcaption>Two counters that must always add up to everything ever sold</figcaption>
</figure>

The threat model: stolen meters, meters doctored for free postage, real meters used by the wrong people, indicia worth less than the weight and service need, and plain copies of valid indicia. Sampling and pattern checks handle each.

## Signatures gave way to MACs

Public-key signatures were the elegant first choice (see [Signing & blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})), but practice changed the design:

- Sorting machines handle thousands of items a minute, so indicia are checked later in **offline batches**. A forged item gets delivered; only a **pattern** of forgeries gets caught.
- Once checking is central anyway, **MACs** are cheaper than signatures. A central hardware security module derives each meter's MAC key from a master key, just like utility meters.
- A MAC of only **two digits** proved enough to catch systematic abuse before it got big.

Because each postal service contracts the crypto to its meter vendors, indicia are checked only in their home country. The book's dry conclusion: the place to bribe someone now is a border crossing.

## Stop reuse, not reprinting

Germany's early print-at-home stamps reported themselves as printed without the user's say. A paper jam or empty toner cartridge meant lost money, so users photocopied stamps or saved copies to print again. Britain learned from this: a printed stamp is only **grey-listed**, and turns **black** when it actually passes through a sorting office.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="A stamp is sold, then reported printed and grey-listed. The first time a sorting office scans it, it is black-listed as used. A second scan of the same stamp raises an alarm.">
    <defs><marker id="gl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H165" marker-end="url(#gl-head)" />
    <path class="edge" d="M343 40H377" marker-end="url(#gl-head)" />
    <path class="edge" d="M555 40H589" marker-end="url(#gl-head)" />
    <g class="node node--muted"><rect x="1" y="18" width="130" height="44" rx="8" /><text x="66" y="40">sold</text></g>
    <g class="node node--proc"><rect x="167" y="18" width="176" height="44" rx="8" /><text x="255" y="40">printed: grey</text></g>
    <g class="node node--ok"><rect x="379" y="18" width="176" height="44" rx="8" /><text x="467" y="40">1st scan: used</text></g>
    <g class="node node--call"><rect x="591" y="18" width="168" height="44" rx="8" /><text x="675" y="40">2nd scan: alarm</text></g>
  </svg>
  <figcaption>Reprinting a jammed stamp is harmless; using it twice is not</figcaption>
</figure>

The difference is subtle but decisive: stop people *using* a stamp twice, not *printing* it twice.

> **Note:** update. Barcodes now reach ordinary stamps. Royal Mail added a Data Matrix code to its everyday stamps in 2022, and old stamps without one stopped being valid in mid-2023; the codes let it spot reused and fake stamps, with a surcharge on letters carrying them, and led to complaints that genuine stamps were being flagged. Deutsche Post sells app-issued codes you write by hand on the envelope. The US Postal Service now requires meters and online postage to print **Intelligent Mail Indicia**, the successor of its original digital indicia programme.

Unlike tachographs, digital postage worked: far better control than paper records of mechanical meters, better cash flow, and new services for small senders.

> **Key idea:** find the real opponent (here, insiders and bulk mailers), check in bulk for patterns rather than every item in real time, and use cheap MACs when verification is central. Block reuse, not reprinting.
