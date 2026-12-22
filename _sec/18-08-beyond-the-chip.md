---
title: "Beyond the chip"
order: 8
level: tamper-resistance
summary: "The risks no amount of tamper resistance removes: untrusted displays, parties at war with each other, a lemons market in certificates, secrecy that hides weakness, and uses the designers never planned."
topics: ["trusted interface", "evaluation", "security by obscurity", "SIM swap"]
takeaways:
  - "A chip cannot trust the PC telling it what to sign; fix with a secure-chip display, a second device, or origin binding like FIDO."
  - "Tamper resistance can worsen your position: a qualified signature device means liability for anything signed with your key."
  - "Chips are a lemons market: certificates cover less than they seem, and vendors pick the yardstick and shop for a friendly lab."
  - "Openness did better than obscurity: IBM CCA, SGX and TrustZone were attacked in public and fixed."
  - "Changing environments break designs: the SIM became the bank token, so SIM swap went mainstream until liability moved."
---

## The trusted interface problem

However good the chip, some failures don't depend on its price or its shielding. The first is the **interface**. Almost none of the devices in this section has a user interface you can trust. A few HSMs have a key lock on the front for privileged commands, but whether you sign with a $2,000 HSM or a $2 smartcard, a PC tells the device what to sign and tells you what it signed.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="The user asks to pay for a book. The PC, running malware, shows the user the book payment but sends the smartcard an order to remortgage the house. The smartcard correctly signs what it was sent, and the bank receives a valid signature on the wrong order.">
    <defs><marker id="trustui-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 50H237" marker-end="url(#trustui-head)" />
    <path class="edge" d="M239 74H163" marker-end="url(#trustui-head)" />
    <path class="edge" d="M401 62H517" marker-end="url(#trustui-head)" />
    <path class="edge" d="M639 84V118" marker-end="url(#trustui-head)" />
    <text class="edge-label" x="200" y="38">"pay $68"</text>
    <text class="edge-label" x="200" y="98">shows "pay $68"</text>
    <text class="edge-label" x="459" y="50">"remortgage"</text>
    <text class="edge-label" x="702" y="105">signed</text>
    <g class="node node--muted"><rect x="1" y="40" width="160" height="44" rx="8" /><text x="81" y="62">you</text></g>
    <g class="node node--call"><rect x="239" y="40" width="162" height="44" rx="8" /><text x="320" y="62">PC + malware</text></g>
    <g class="node node--ok"><rect x="519" y="40" width="240" height="44" rx="8" /><text x="639" y="62">smartcard signs</text></g>
    <g class="node node--call"><rect x="519" y="120" width="240" height="44" rx="8" /><text x="639" y="142">valid, wrong order</text></g>
  </svg>
  <figcaption>The card is flawless and so is the signature; the order is not the one you saw</figcaption>
</figure>

Tamper resistance can even make your position worse, because it makes the signature look unimpeachable. Lawyers pointed out that using a **qualified electronic signature** device amounts to accepting liability for anything ever verified with your key. The EU's eIDAS regulation makes governments accept such signatures in place of ink, and the industry certified dozens of devices. The book argues no sensible person would use one unless forced, and some countries now force it for tax filing.

The software around signatures is weak too. In 2019 researchers in Bochum forged a PDF "signed by Amazon" granting a trillion-dollar refund: they found three new attacks on PDF signatures, fooled 21 of 22 desktop viewers and 6 of 8 online validation services.

**Hardware wallets** for cryptocurrency show the same problem in miniature. Early ones had no screen, so malware on the PC chose what got signed. Later ones paired a secure element with an ordinary microcontroller that drove the screen; Saleem Rashid showed in 2018 that someone with brief access (an **evil maid**) could reflash the microcontroller, and the secure element had no way to know.

| Fix | How it helps | Limit |
|---|---|---|
| **a display driven by the secure chip** | what you see is what gets signed | small screens; you must actually read them |
| **confirm on a second device** | bank apps and card readers that show payee and amount ([Account takeover]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %})) | malware on that device, or scammers who talk you through it |
| **bind to context, not to reading** | FIDO keys and passkeys sign a challenge that includes the site's origin, checked by the browser, so a fake site gets a useless signature | trusts the browser |

*Update:* many newer wallets wire the screen and buttons straight to the secure element. In 2023 Ledger's optional seed-backup service showed that the firmware can export the seed if the vendor ships code to do so: your real trust anchor is the vendor's update channel. And eIDAS 2 (2024) requires every EU state to offer a **digital identity wallet** on phones by around the end of 2026, which brings the same "what am I really signing?" question to hundreds of millions of people.

Not every application needs a trusted interface. Prepayment electricity meters ([Prepaid tokens]({{ site.baseurl }}{% link _sec/14-02-prepaid-tokens.md %})) and postage meters ([Postage meters]({{ site.baseurl }}{% link _sec/14-07-postage-meters.md %})) use the chip to keep a **value counter** that caps losses if a vending machine is stolen. Ink cartridges, consoles and phone cards care about **use control**. Neither needs to authenticate a person.

## Conflicts

When one application runs on devices controlled by different parties, assume each will attack the others. In card payments the issuer, the terminal owner and the customer are three parties, so you must think through cloned cards, bogus terminals, crooked merchants and cheating banks.

Worse, many users of tamper resistance treat **their own customers as the enemy**: rights management and accessory control. The customer owns the device and has every incentive to break it, may have a legal right to (to make compatible parts), and when the lock exists to shorten a product's life, may feel a moral duty to.

*Update:* the law has moved toward owners. The EU's Right to Repair Directive (2024) obliges makers to repair some products and not to block independent repairers, and in 2024 Oregon became the first US state to ban **parts pairing** that stops genuine replacement parts from working.

## The lemons market and evaluation games

Security chips are a market for lemons ([Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %})): HSMs, FPGAs and smartcards vary hugely in real protection, and buyers can't tell.

- **Few high-assurance products.** Most products sit at FIPS 140 level 3 or Common Criteria EAL4, which are fairly easy to pass, and vendors shop for the friendliest lab. The book notes that some level 3 boxes have fallen to a Swiss army knife, while few bankers know how big the gap to level 4 is.
- **Certificates cover less than they seem.** IBM's 4758 had a FIPS level 4 certificate for its hardware, yet Anderson's team broke it in 2001 through its software. Another smartcard had an EAL6 certificate for its operating system only, on a chip with no real defence against probing.
- **Vendors choose the yardstick.** HSMs are usually evaluated under FIPS, smartcards under the Common Criteria, where the fight is over which **protection profile** to use; each vendor wants to be tested on what it does well.
- **Risk dumping.** Many firms buy secure processors to shift blame, not to cut losses. "Your chip and PIN card was used, so it's your fault" (see [Chip & PIN]({{ site.baseurl }}{% link _sec/12-08-chip-and-pin.md %})). In fields from medicine to defence the buyer wants a certificate for due diligence, not protection, and these buyers are the main market for evaluated products.

*Update:* the book's worry about FIPS giving way to ISO 19790 played out: **FIPS 140-3** (in force since 2019) is built on ISO/IEC 19790, and FIPS 140-2 certificates moved to NIST's historical list in September 2026. In the EU, the **EUCC** scheme (applying since February 2025) turned Common Criteria certification into an EU-wide legal framework. The incentive problem is unchanged: the vendor still pays the lab.

## Security by obscurity

The smartcard industry has long relied on secrecy: development tools only under NDA, secret chip masks, proprietary instruction sets, vetted staff, and protection profiles that reward obscurity. Export approval often demanded it too, which raised the suspicion that secrecy covered deliberate weaknesses. One card the author's team tested produced the same key pair every time it was asked for a new one, and weak random number generators have broken many products (see [Randomness & PUFs]({{ site.baseurl }}{% link _sec/18-06-randomness-and-pufs.md %})).

The open exceptions did better. IBM documented its Common Cryptographic Architecture from the start, and Intel's SGX and the core of Arm's TrustZone are public. Openness let outsiders find API attacks on IBM's HSMs and side-channel and code-reuse attacks on SGX and TrustZone, and most were disclosed responsibly and fixed.

Around 2020 the smartcard firms pushed evaluators to require **air-gapped** development environments, arguing that an advanced persistent threat could own a whole company. The book calls this gamesmanship that would burden competitors who work online: almost no real smartcard attack used inside information. Most began with a card bought at retail, probed or measured. The industry didn't attack its own products early on, so others did; some schemes, such as Visa's, have required penetration testing since the late 1990s.

*Update:* openness has reached the silicon. **OpenTitan** (an open-source root-of-trust chip design led by Google and lowRISC) is in production chips, and **Caliptra** (2022, from AMD, Google, Microsoft and NVIDIA) is an open root of trust for data-centre processors. Their designs can be reviewed by anyone, attackers included, which is the point.

## Changing environments

Systems break when the world around them changes. A common form is **leverage**: building on infrastructure someone else maintains, without a contract. The SIM was a way for a phone company to identify its subscriber; banks turned it into the token that guards bank accounts. In 2008 the book judged SMS confirmation a cheap, useful second channel, but asked what would happen once everyone banked on the same phone. Now the two channels are one, and **SIM swap** fraud is mainstream ([Naming rules]({{ site.baseurl }}{% link _sec/07-05-naming-rules.md %}) shows how it works).

Liability decides who fixes it. Phone companies usually owe banks nothing for selling a SIM to the wrong person. India is an exception with little SIM swap fraud: carriers share liability and must check a buyer's fingerprint against the national Aadhaar database.

*Update:* other changes in the environment since 2020:

| Change | What it does to tamper-resistant parts |
|---|---|
| US FCC rules (2023) make carriers authenticate customers before a SIM change or number port | the SIM's new role is finally reflected in the phone company's duties |
| Windows 11 requires a TPM 2.0, and Windows 10 support ended in October 2025 | the root of trust became a gate that retired many working PCs |
| the EU **Cyber Resilience Act** (in force December 2024, main duties from December 2027) requires security updates for a product's support period | the update keys and secure boot chain must stay safe and usable for years |
| post-quantum migration: US NSA guidance (CNSA 2.0) wants quantum-safe signatures on firmware in the next few years | public keys and algorithms burned into boot ROMs and fuses can't be upgraded; new chips need hash-based signatures such as LMS or XMSS from the start |

> **Key idea:** a tamper-resistant chip protects its secrets, not your intentions. It can't see what you were shown, settle conflicts between its owners, certify itself honestly or foresee its next job, so design and judge the whole system around it.
