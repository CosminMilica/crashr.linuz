---
title: "Orange to CC"
order: 3
level: assurance
summary: "From the Orange Book to ITSEC, FIPS 140 and the Common Criteria: how the evaluation chain works, its jargon (TOE, PP, ST, EAL), what goes wrong, and why collaborative protection profiles became a marketing tool."
topics: ["Common Criteria", "protection profile", "EAL", "FIPS 140"]
takeaways:
  - "The Orange Book was slow and obsolete by listing; ITSEC let the vendor pay the lab, so vendors shopped for the easiest one."
  - "FIPS 140 tests the module hardware, not the applications on it, which is where weak algorithms and APIs hid."
  - "The Common Criteria evaluates a product (TOE) against a protection profile and security target at EAL1 to EAL7."
  - "Read the security target and profile before trusting an EAL number, since sponsors write profiles to cover what they do easily."
  - "The book rates a CC certificate a rubber crutch: it wins sympathy but cannot carry real weight."
---

## The Orange Book and the ITSEC twist

The first serious computer security evaluation scheme was the US **Orange Book** (1985 to 2000), run by the NSA. Its classes (C1 to A1) and the multilevel model behind them are in [Guards & diodes]({{ site.baseurl }}{% link _sec/09-05-guards-and-diodes.md %}) and [Policy models]({{ site.baseurl }}{% link _sec/09-01-policy-models.md %}); the class decided which spread of classifications a system could handle.

Its problems were about process, not technology. A government user wanted a product evaluated, the NSA assigned staff, civil-service caution made it take two or three years, and the taxpayer paid. By the time a product joined the evaluated list it was obsolete, so the market stayed small and prices stayed high. (The book adds that most governments are bad at buying technology for reasons much deeper than standards.)

Europe's answer, **ITSEC**, had one pernicious innovation: the **vendor**, not the relying party, arranged and paid for the evaluation. Vendors began shopping for the lab that asked the fewest questions, charged least or took the least time. Labs were licensed as **CLEFs** (commercial licensed evaluation facilities) and could in theory lose their licence for cutting corners. That never happened.

## FIPS 140 and HSMs, briefly

NIST's **FIPS 140** (launched 1994) assesses the tamper resistance of cryptographic modules, with licensed labs doing the testing, and it is still favoured by US buyers. The grading and the four levels, the gap between 3 and 4, and FIPS 140-3 replacing 140-2 are covered in [Grading HSMs]({{ site.baseurl }}{% link _sec/18-03-grading-hsms.md %}), and the hardware in [Inside an HSM]({{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %}). Two evaluation lessons only:

- **It tests hardware, not what runs on it.** Even top-level devices ran applications with weak algorithms, legacy modes or vulnerable APIs that bank standards bodies kept for backwards compatibility. Payment rules (PCI) filled the gap.
- **The level 3 to 4 jump** pushed vendors to aim at an unofficial "level 3.5", which has no formal expression. Outside the US, firms therefore lean on the Common Criteria instead.

## The Common Criteria

When the Cold War ended, military budgets fell, and the US and its allies agreed to replace their national schemes with one standard, the **Common Criteria** (CC). It was written mainly in 1994 to 1995 and followed the European approach rather than the Orange Book. All but the highest levels are evaluated by licensed labs; the results are supposed to be recognised across participating countries; vendors pay.

Its great innovation was support for **many policies**. A system no longer has to follow Bell-LaPadula. It is evaluated against a **protection profile** written for a class of product: operating systems, firewalls, intrusion detection, smartcards, key management, VPN clients, voting machines, even transponders that log when a bin was last emptied. Some things were left out by design: cryptographic algorithms, emission security (the NATO standards were secret) and administrative procedures, which in practice means usability.

### The jargon

| Term | Meaning |
|---|---|
| **TOE** | target of evaluation: the product under test |
| **PP** | protection profile: security requirements, rationale and an assurance level, for a whole class of product, independent of any implementation; a "product-level security policy" of several dozen pages |
| **ST** | security target: a PP refined for one specific product; the product is tested against it |
| **EAL1 to EAL7** | evaluation assurance level: how rigorously. EAL1 is functional testing; EAL7 demands a formally verified design. "EAL4+" means EAL4 plus some higher requirements |
| **SFR, SAR** | security functional requirements and assurance requirements, with stylised codes: `FCO_NRO` is functionality (F), communications (CO), non-repudiation of origin; `FAU` is audit, `FCS` crypto support; `ADO_DEL.2` asks for documented delivery procedures |
| **threats, assumptions, policies, objectives** | catalogues each PP maps to each other in tables, for example *T.Load_Mal*, *A.Role_Man* ("administrators behave"), *P.Crypt_Std*, *O.Flt_Ins* |

Most commercial products reach EAL4 at best. Smartcards often claim EAL4+, and a small share of certified products are at EAL6 or above. When you start from nothing, the order is: threat model, policy, protection profile (evaluated if no suitable one exists), security target (evaluated too), and last the product.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="The Common Criteria chain. A sponsor writes a protection profile, which the vendor refines into a security target. The vendor submits the product and evidence to a licensed evaluation lab and pays it. The lab sends an evaluation report to the national certification body, often part of a signals intelligence agency. The body issues a certificate that is recognised abroad and listed in a catalogue for buyers. The money goes from the vendor to the lab, not from the buyer.">
    <defs><marker id="cc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M60 54V100" marker-end="url(#cc-head)" />
    <path class="edge" d="M122 122H228" marker-end="url(#cc-head)" />
    <path class="edge" d="M342 122H438" marker-end="url(#cc-head)" />
    <path class="edge" d="M572 122H668" marker-end="url(#cc-head)" />
    <path class="edge" d="M60 146V198H285V146" stroke-dasharray="6 5" marker-end="url(#cc-head)" />
    <text class="edge-label" x="130" y="82">refine to an ST</text>
    <text class="edge-label" x="175" y="108">submit</text>
    <text class="edge-label" x="390" y="108">report</text>
    <text class="edge-label" x="620" y="108">certificate</text>
    <text class="edge-label" x="172" y="224">the vendor pays the lab</text>
    <g class="node node--muted"><rect x="0" y="10" width="124" height="44" rx="8" /><text x="62" y="32">sponsor PP</text></g>
    <g class="node node--proc"><rect x="0" y="100" width="122" height="46" rx="8" /><text x="61" y="123">vendor</text></g>
    <g class="node node--call"><rect x="230" y="100" width="112" height="46" rx="8" /><text x="286" y="123">lab</text></g>
    <g class="node node--ok"><rect x="440" y="100" width="132" height="46" rx="8" /><text x="506" y="123">cert. body</text></g>
    <g class="node node--muted"><rect x="670" y="100" width="90" height="46" rx="8" /><text x="715" y="123">buyer</text></g>
    <text class="edge-label" x="506" y="172">often a signals-</text>
    <text class="edge-label" x="506" y="192">intelligence agency</text>
    <text class="edge-label" x="506" y="224">recognised abroad, listed in a catalogue</text>
  </svg>
  <figcaption>The party who pays the lab (the vendor) is not the party who relies on the certificate (the buyer)</figcaption>
</figure>

The quality of profiles varies wildly. A 1999 profile for cash machines, written in management-speak with clip art, chose "not to include any security policy" and missed problems that were already well known. A 2007 profile for voting machines was clearer, but the real weak point in elections is often the registration system, not the machine. Smartcard profiles stress keeping chip designs secret, with NDAs and shredded waste, although most real attacks used probing or power analysis for which the mask is irrelevant (see [The chip arms race]({{ site.baseurl }}{% link _sec/18-05-chip-arms-race.md %})).

> **Note:** the book describes a row over requirement **AVA_VAN.5**, which in effect demands that the whole development environment be air-gapped, as at an intelligence agency. An air gap alone doesn't stop a capable opponent (Stuxnet, Snowden), but it hurts ordinary firms that use cloud tooling. The book's reading is that smartcard makers pushed for it so as to keep HSMs and enclaves out of their market.

## What goes wrong with the CC

| Complaint | Why it matters |
|---|---|
| **Cost and bureaucracy** | a startup selling HSMs may need several million euros and years; the scheme becomes a **moat** for established cartels (see [Moats and guards]({{ site.baseurl }}{% link _sec/08-07-moats-and-guards.md %})) |
| **Blind spots** | crypto algorithms, emissions and administrative measures are out of scope, so user interfaces and usability are "somebody else's problem" |
| **Rigged profiles** | sponsors write PPs to cover what they do easily, e.g. evaluate the boot code and leave most of the OS outside the scope. CC-certified HSMs have fallen to API attacks (see [HSM API attacks]({{ site.baseurl }}{% link _sec/20-04-hsm-api-attacks.md %})) |
| **Bad mapping to the application** | EU e-signature law gives special force to signatures made with certified devices, yet the missing piece, a trusted display, was ruled out of scope. The result: a "secure" signature on whatever malware sent to the card. Only the signing module is certified, the service software is merely audited |
| **Waterfall assumption** | there is no room for monthly patches; re-evaluation is outside the scope. FIPS has the same flaw; of the old standards, only PCI copes with updates |
| **Products, not systems** | security is a property of systems and business processes (the book's example: hand-marked paper ballots beat voting machines) |
| **Uneven rigour** | by the book's account Germany is very hard, the Netherlands middling, and some countries give sponsors an easy ride; an evaluation in Germany may cost about three times one in Hungary. No official can say so aloud without a diplomatic incident |
| **Weak brand protection** | Visa-approved PIN entry devices that claimed CC evaluation were insecure; as the evaluation had not been registered, the agency said it was not its problem |
| **No liability** | the CC state that use of results in accreditation is out of scope |

The book's verdict from 2008: a CC certificate is like a rubber crutch. It wins sympathy from a judge, and gets money from a gullible buyer, but don't put real weight on it.

## Collaborative protection profiles

Since 2015, **collaborative protection profiles** (cPPs) try to fix this: one profile per class of device, written by industry together with governments and academics, instead of EAL levels and rival profiles. The hope was to stop evaluations being used in games between competitors.

By 2020 the catalogue showed a split. France and Germany still certify many smartcards and signature devices at EAL4+ or EAL6, the legacy of the SOG-IS cartel. Outside Europe the scheme has been captured by vendors: US firms offer firewalls and routers certified against industry cPPs, Japanese firms printers and fax machines. A "secure fax machine" does not encrypt faxes; it simply behaves like a fax. The book's conclusion is that cPPs became a **marketing mechanism**, and customers can't tell an EAL4 cPP result from a genuine EAL4+ evaluation.

*Updates since the book:*

- The standard was revised as **CC:2022**, published together with ISO/IEC 15408:2022; new certificates use it.
- Mutual recognition under the CC arrangement (CCRA, 2014 version) covers certificates up to EAL2, or those issued against a collaborative protection profile. Above that, recognition among European schemes was historically the SOG-IS agreement.
- In the EU, **EUCC**, the Common Criteria based European scheme under the Cybersecurity Act, has applied since February 2025 and takes over that role; see [Grading HSMs]({{ site.baseurl }}{% link _sec/18-03-grading-hsms.md %}). The UK stopped issuing and approving CC certificates in 2019, though it still accepts those made elsewhere.

> **Key idea:** a Common Criteria certificate proves that a *chosen target* met a *chosen profile* in a lab the *vendor paid*. Read the security target and the profile before trusting the EAL number, and remember that products are certified, while security belongs to systems.
