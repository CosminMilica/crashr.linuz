---
title: "Seals and forgers"
order: 1
level: printing-and-seals
summary: "Why computer systems still depend on printed documents and seals, the goal of tamper evidence rather than tamper proofing, and five thousand years of seals in one table."
topics: ["tamper evidence", "trusted distribution", "seals", "history"]
takeaways:
  - "Printing and seals guard the edges of digital systems, like delivery and inputs; if the input lies, crypto records it faithfully."
  - "Aim for tamper evidence, not tamper proofing: a determined attacker gets in, but the reassembled item should fail a close look."
  - "Copy-stop marks and printer tracking dots show digital tricks entering print security."
  - "A seal is a system of tag, attachment, applier and checker, and attackers go for the weakest of those."
---

## Why ink still matters

Many systems that look purely digital lean on printing, packaging and seals somewhere:

| Where | What the seal or print protects | If it fails |
|---|---|---|
| **trusted distribution** | a product has not been opened between the factory and you | an attacker who gets your HSM or router before you install it can own it |
| **monitoring devices** | the input of a meter or tachograph (see [Tickets & tachographs]({{ site.baseurl }}{% link _sec/14-04-tickets-and-tachographs.md %})) | the cryptography downstream faithfully records a lie |
| **ID cards and badges** | the card the guard sees matches the chip the reader sees | a cloned access card (see [Cards & smart locks]({{ site.baseurl }}{% link _sec/13-04-cards-and-smart-locks.md %})) walks into your data centre |
| **money and documents** | banknotes, passports, cheques, certificates | forgery and alteration |

So when you check an engineer's badge at the door, look at it as well as reading it electronically: the printing on an electronic card still matters.

The realistic goal is usually **tamper evidence**, not tamper proofing. You can't stop a determined person from taking a smartcard apart and extracting its keys. You can make sure that what they put back together won't pass a close look.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>substrate</code><small>paper, plastic, foil</small></span>
    <span class="part part--2"><code>printing</code><small>hard-to-copy marks</small></span>
    <span class="part part--3"><code>attachment</code><small>glue, wire, strap</small></span>
    <span class="part part--4"><code>inspection</code><small>someone who checks</small></span>
  </div>
  <figcaption>A typical seal: a security-printed tag fixed to an object, plus a person who looks at it</figcaption>
</figure>

If the whole tag can be forged, no glue will save it, so this section starts with security printing, then attachment, then the people and processes around both.

## Digital meets "funny inks"

Since the late 1990s colour scanners and printers have made passable forgeries easy, and the printing world has fought back with digital tricks:

- **Copy-stop marks.** Many banknotes carry a pattern of small circles (the "EURion constellation") and hidden digital watermarks. Compliant scanners, printers and image editors such as Photoshop detect them and refuse to process the note.
- **Tracking dots.** Many colour laser printers hide faint yellow dots in every page that encode the printer's serial number and the date and time. They made headlines in 2017 when a leaked NSA document was published online with the dots still on it.
- **Machine checks.** Vending machines and note counters look for features invisible to people.

## A short history

| Era | Seal | What it proved |
|---|---|---|
| Mesopotamia, over 5,000 years ago | a clay token (bulla) baked inside a clay envelope with the warehouse keeper's mark | what was deposited, settled in disputes by breaking the envelope |
| ancient Mediterranean, China | personal seals on documents | who issued the document |
| medieval Europe | lead seals handed from one toll booth to the next; lead tokens from shrines | that a carter paid the last toll; that a pilgrim really went |
| until the 19th century | letters folded and closed with wax and a signet ring | who sent it, and that nobody opened it |
| 20th century | tamper-evident packaging on branded goods | the product is as it left the factory |
| today, East Asia | personal seals (chop, hanko) on contracts and cheques | the signer's assent; Japan has been cutting hanko from government paperwork since 2020 |
| today, the West | company, notary and state seals; in the EU, **electronic seals** under eIDAS | an organisation, not a person, stands behind a document |

The move from loose goods to packaged, branded goods brought quality control, and a new risk: someone could tamper with the product on the shelf. In 1982 seven people in the Chicago area died after taking Tylenol capsules laced with cyanide; before the year was out the US required tamper-evident packaging for over-the-counter drugs, and in 1983 it made product tampering a federal crime. Reported tampering cases in the US still peaked at 235 in 1993.

Software firms, unable to stop copying technically, leaned on holograms on the box. Makers of perfume, cigarettes, aircraft spares and medicines did the same. A lot of money went into seals and secure packaging.

> **Note:** the book's verdict is that most seals are still fairly easy to defeat. A seal is a system: tag, attachment, the person who applies it and the person who checks it. Attack the weakest one.

> **Key idea:** printing and seals guard the edges of digital systems: delivery, inputs and credentials. Aim for tamper evidence, and remember that a seal defeated is a system defeated, however good the cryptography behind it.
