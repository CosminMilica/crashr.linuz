---
title: "PINs and HSMs"
order: 5
level: banking
summary: "How cash machines derive and check PINs, how PIN blocks travel encrypted through switches, and the hardware security modules and key ceremonies that keep staff from ever seeing a PIN."
topics: ["ATM", "PIN", "HSM", "key management"]
takeaways:
  - "A PIN is derived from the account number and a secret PIN key; the offset only lets you choose your own PIN."
  - "Clear PINs and PIN keys exist only inside tamper-resistant devices, and no staff member sees any PIN but their own."
  - "Keys are loaded in components carried by separate people, and PINs are translated between keys, never decrypted outside an HSM."
  - "A PIN travels in a PIN block that mixes in the account number, so a dictionary of encrypted blocks reveals nothing."
  - "The hard parts are key ceremonies people really follow and trusted switches that must never fail, as the Postbank key leak showed."
---

## The killer app

The cash machine was one of the 20th century's most influential inventions. A first "Bankamat" in New York in 1939 was pulled after six months, but the idea came back in 1967 when Barclays installed one in Enfield, London. The book cites World Bank figures of over 2.4 million machines worldwide. ATMs got commercial cryptography off the ground: block ciphers, tamper-resistant hardware and key management protocols were built for them, then reused in shop terminals, postage meters, lottery terminals and prepayment electricity meters.

*Update:* cash use has fallen sharply since the pandemic in many rich countries, and ATM numbers there have been shrinking. Some governments now protect access to cash by law; the UK, for example, gave its financial regulator powers to do so in 2023.

## Deriving a PIN

Most ATM systems still use a variant of IBM's method for its 3624 cash machines (late 1970s). The card's stripe holds the **primary account number** (PAN) and an expiry date; the bank holds a secret **PIN key**.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 158" role="img" aria-label="The account number is encrypted with DES under the bank's PIN key. The hexadecimal result is turned into decimal digits, A to F becoming 0 to 5, and the first four digits are the natural PIN. Adding the customer's offset, digit by digit without carry, gives the PIN the customer types.">
    <defs><marker id="pinder-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 35H258" marker-end="url(#pinder-head)" />
    <path class="edge" d="M500 35H538" marker-end="url(#pinder-head)" />
    <path class="edge" d="M650 60V82H110V102" marker-end="url(#pinder-head)" />
    <path class="edge" d="M221 128H258" marker-end="url(#pinder-head)" />
    <path class="edge" d="M500 128H538" marker-end="url(#pinder-head)" />
    <text class="edge-label" x="380" y="76">decimalise: A..F become 0..5</text>
    <g class="node node--muted"><rect x="1" y="10" width="220" height="50" rx="8" /><text x="111" y="35">4000123456789010</text></g>
    <g class="node node--call"><rect x="260" y="10" width="240" height="50" rx="8" /><text x="380" y="35">DES, PIN key</text></g>
    <g class="node node--proc"><rect x="540" y="10" width="219" height="50" rx="8" /><text x="650" y="35">4CB151011A3BD23F</text></g>
    <g class="node node--proc"><rect x="1" y="104" width="220" height="50" rx="8" /><text x="111" y="129">natural PIN 4211</text></g>
    <g class="node node--muted"><rect x="260" y="104" width="240" height="50" rx="8" /><text x="380" y="129">+ offset 3194</text></g>
    <g class="node node--ok"><rect x="540" y="104" width="219" height="50" rx="8" /><text x="650" y="129">your PIN 7305</text></g>
  </svg>
  <figcaption>A worked example with a test key: 4+3=7, 2+1=3, 1+9=0, 1+4=5, digit by digit with no carry</figcaption>
</figure>

| Value | Secret? | Role |
|---|---|---|
| PAN | no, printed on the card | the input |
| PIN key | yes, the bank's crown jewel | anyone who has it can compute every customer's natural PIN |
| natural PIN | yes | first four decimal digits of the encrypted PAN |
| offset | no, stored on the card or at the bank | lets you choose your own PIN; it has no cryptographic role |

Early ATMs worked offline: every machine held the PIN key, the card held the offset, and a counter on the card enforced the weekly cash limit. Once networks became reliable in the mid-1990s, ATMs went online-only, which simplified the design. Chips (from 2003) and contactless (from 2012) came later and are covered later in this section; PINs are still generated and protected the same way.

## The rules for PINs and keys

A **hardware security module** (HSM) is a tamper-resistant cryptographic box in the bank's server room (today also rented from cloud providers). It enforces dual control over PINs and keys:

| Rule | How it is done |
|---|---|
| clear PINs and PIN keys exist only inside a **secure cryptographic device** (SCD) | HSMs in the data centre, and a tamper-resistant **encrypting PIN pad** in each ATM or shop terminal. No member of staff should ever see any PIN except their own |
| cards and PINs go out separately | one site embosses and encodes the cards; another prints PIN letters on a printer driven by an HSM; they are posted days apart |
| keys are loaded in **components** | an ATM's terminal master key arrives as two printed halves carried by two people and typed in separately; links between banks and switches such as Visa use three |
| keys travel encrypted | the PIN key or working keys reach an ATM encrypted under its terminal master key |
| PINs are translated, never decrypted outside an HSM | an ATM taking another bank's card encrypts the PIN for its own bank, whose HSM re-encrypts it for the switch, whose HSM re-encrypts it for the card's issuer |

How the HSMs themselves can be attacked, through their own command interfaces, is covered in the Tamper resistance section.

## PIN blocks

A PIN never travels on its own: it is packed into a 64-bit **PIN block** and then encrypted. The most common layout, ISO 9564 **format 0**, is:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> 0 </code><small>format</small></span>
    <span class="part part--2"><code> 4 </code><small>length</small></span>
    <span class="part part--3"><code> 7305 </code><small>PIN</small></span>
    <span class="part part--plain"><code>FFFFFFFFFF</code><small>padding</small></span>
  </div>
  <figcaption>The block is XORed with 12 digits of the account number before encryption, so the same PIN on two cards gives two different blocks</figcaption>
</figure>

Mixing in the PAN matters: encrypting a PIN alone, block by block (ECB, see [Cipher modes]({{ site.baseurl }}{% link _sec/05-04-cipher-modes.md %})), would let anyone with a dictionary of encrypted blocks read every PIN.

*Update:* the payment industry is moving from Triple DES (see [Block ciphers]({{ site.baseurl }}{% link _sec/05-03-block-ciphers.md %})) to AES. ISO 9564 added **format 4**, a 128-bit PIN block for AES, and keys now travel in authenticated **key blocks** that bind each key to its permitted use, so an HSM can't be tricked into using a PIN key as a data key. NIST has not allowed Triple DES for new encryption since the end of 2023.

## Checking a PIN across the network

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 220" role="img" aria-label="The customer types the PIN into the ATM's PIN pad, which sends it encrypted under key K1 to the acquiring bank's HSM. That HSM re-encrypts it under K2 for the switch, whose HSM re-encrypts it under K3 for the card issuer's HSM. The issuer's HSM uses the account number and offset to check the PIN and returns only yes or no.">
    <defs><marker id="pinver-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 80H199" marker-end="url(#pinver-head)" />
    <path class="edge" d="M361 80H399" marker-end="url(#pinver-head)" />
    <path class="edge" d="M561 80H597" marker-end="url(#pinver-head)" />
    <path class="edge" d="M81 150V112" marker-end="url(#pinver-head)" />
    <path class="edge" d="M561 165L630 112" marker-end="url(#pinver-head)" />
    <path class="edge" d="M700 110V148" marker-end="url(#pinver-head)" />
    <text class="edge-label" x="180" y="40">{PIN}<tspan baseline-shift="sub" font-size="10">K1</tspan></text>
    <text class="edge-label" x="380" y="40">{PIN}<tspan baseline-shift="sub" font-size="10">K2</tspan></text>
    <text class="edge-label" x="579" y="40">{PIN}<tspan baseline-shift="sub" font-size="10">K3</tspan></text>
    <g class="node node--proc"><rect x="1" y="50" width="160" height="60" rx="8" /><text x="81" y="70">PIN pad</text><text x="81" y="92">in the ATM</text></g>
    <g class="node node--call"><rect x="201" y="50" width="160" height="60" rx="8" /><text x="281" y="70">acquirer HSM</text><text x="281" y="92">translates</text></g>
    <g class="node node--call"><rect x="401" y="50" width="160" height="60" rx="8" /><text x="481" y="70">switch HSM</text><text x="481" y="92">translates</text></g>
    <g class="node node--ok"><rect x="599" y="50" width="160" height="60" rx="8" /><text x="679" y="70">issuer HSM</text><text x="679" y="92">verifies</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="160" height="60" rx="8" /><text x="81" y="170">customer</text><text x="81" y="192">types PIN</text></g>
    <g class="node node--muted"><rect x="401" y="150" width="160" height="60" rx="8" /><text x="481" y="170">account data</text><text x="481" y="192">PAN, offset</text></g>
    <g class="node node--proc"><rect x="620" y="150" width="139" height="60" rx="8" /><text x="690" y="170">answer</text><text x="690" y="192">yes or no</text></g>
  </svg>
  <figcaption>The clear PIN exists only inside tamper-resistant boxes; each hop re-encrypts it for the next link</figcaption>
</figure>

The ATM network soon dwarfed SWIFT: some 20,000 member banks and their hundreds of millions of customers. Pairwise keys and pairwise settlement between that many banks would be unworkable, so each bank connects to a **switch** such as Visa. The switch translates PINs in its HSMs and does the accounting, so each bank settles the day with a single debit or credit.

> **Note:** switches are trusted, so their failures are big. The book counts about one per decade: in one a switch manager became a fugitive; in another a botched Y2K upgrade let cardholders in a whole country withdraw cash from empty accounts for a day or two. Each cost millions.

## What the designers feared

The engineers of the 1980s (the author among them) assumed clever, well-informed, rational criminals. They worried about:

- banks too slow to buy HSMs, or skipping MACs on authorisation replies;
- whether the ciphers, the tamper resistance and the key generators were strong enough;
- dual control that existed only on paper: managers thought typing beneath them and handed **both** key components to the ATM engineer;
- the **doomsday scenario**: a PIN key leaks, millions of cards must be reissued, and public trust in electronic banking collapses.

Doomsday came, decades later. During a data-centre move in 2017, a master key of South Africa's Postbank was copied from a laptop onto a memory stick; copies meant to be destroyed in front of witnesses went astray. From 2018 to 2019, about 56,000 fraudulent withdrawals took R56m (about $3.4m), mostly from cards paying state benefits to poor pensioners. The central bank ordered all 12 million cards reissued, at a cost of about R1bn.

The far more common frauds, though, turned out to be much cruder, as the next module shows.

> **Key idea:** a PIN is a function of the account number and a bank secret, checked only inside tamper-resistant boxes. The cryptography is the easy part; the hard parts are key ceremonies people actually follow, and trusted switches and HSMs that must never fail.
