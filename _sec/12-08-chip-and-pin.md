---
title: "Chip & PIN"
order: 8
level: banking
summary: "How an EMV chip card transaction works, SDA, DDA and CDA, magnetic-stripe fallback and bugged terminals, the No-PIN attack, and the liability shift."
topics: ["EMV", "ARQC", "No-PIN attack", "liability shift"]
takeaways:
  - "EMV is a construction kit: its options can build a quite secure payment system or a very insecure one."
  - "The card's ARQC is a MAC over the transaction that only the issuer can check; offline, the terminal relies on what it can verify."
  - "SDA cards can be replayed as yescards; DDA signs a nonce; CDA also signs the transaction."
  - "The No-PIN wedge works because the CVM list is unauthenticated: the terminal thinks a PIN was checked, the card does not."
  - "A MAC covers only the fields it signs; assume a middleperson will change any decision sent outside it."
---

## From stripes to chips

Chips in cards were proposed in Germany, Japan and France between 1968 and 1977; France put them in pay phones in 1983 and bank cards in the mid-1980s. A payment card has to work across borders, so in the late 1990s Europay, Mastercard and Visa agreed one standard, **EMV**, now maintained by EMVCo (whose members today include the other big schemes too).

- The UK rolled it out in 2003-6, with PINs in shops as well as ATMs: **chip and PIN**.
- The US moved to chip cards around its 2015 liability shift, mostly with signatures or no cardholder check at all: **chip and signature**.

The standards run to thousands of pages and also cover contactless and online payments, with more documents per country and per bank. The book calls EMV a **construction kit**: its options let you build a quite secure payment system or a very insecure one. In practice Visa's and Mastercard's network rules decide which options banks use, and they were tightened step by step from 2005 to 2017 as each fraud exploited a weaker variant.

## One chip transaction

Here is a basic purchase with a PIN:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 372" role="img" aria-label="The card sends its account number and a certificate signed by the issuer. The terminal sends a nonce N, the date, the amount and the PIN. The card checks the PIN and returns the ARQC, a MAC over these values under a key it shares with the issuer. The terminal forwards the ARQC to the issuer, which checks it and the funds and returns approval with an ARPC. The terminal passes the ARPC to the card, which ends with a transaction certificate.">
    <defs><marker id="emv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 46V368" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V368" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M650 46V368" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M114 80H376" marker-end="url(#emv-head)" />
    <path class="edge" d="M376 124H114" marker-end="url(#emv-head)" />
    <path class="edge" d="M114 168H376" marker-end="url(#emv-head)" />
    <path class="edge" d="M384 212H646" stroke-dasharray="7 5" marker-end="url(#emv-head)" />
    <path class="edge" d="M646 256H384" stroke-dasharray="7 5" marker-end="url(#emv-head)" />
    <path class="edge" d="M376 300H114" marker-end="url(#emv-head)" />
    <path class="edge" d="M114 344H376" marker-end="url(#emv-head)" />
    <text class="edge-label" x="245" y="71">1. PAN, signed certificate</text>
    <text class="edge-label" x="245" y="115">2. N, date, amount, PIN</text>
    <text class="edge-label" x="245" y="159">3. ARQC = MAC<tspan baseline-shift="sub" font-size="10">K</tspan>(N, date, amount)</text>
    <text class="edge-label" x="515" y="203">4. ARQC + transaction</text>
    <text class="edge-label" x="515" y="247">5. approve + ARPC</text>
    <text class="edge-label" x="245" y="291">6. ARPC</text>
    <text class="edge-label" x="245" y="335">7. TC (transaction certificate)</text>
    <g class="node node--proc"><rect x="60" y="6" width="100" height="40" rx="8" /><text x="110" y="26">card</text></g>
    <g class="node node--muted"><rect x="320" y="6" width="120" height="40" rx="8" /><text x="380" y="26">terminal</text></g>
    <g class="node node--ok"><rect x="600" y="6" width="100" height="40" rx="8" /><text x="650" y="26">issuer</text></g>
  </svg>
  <figcaption>Online authorisation: only the card and its bank share K, so only the bank can check the ARQC</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **PAN** | primary account number, the long card number |
| **N** | the "unpredictable number", a nonce made by the **terminal** |
| **ARQC** | authorisation request cryptogram: a MAC over the transaction under a key K shared by card and issuer (in practice a fresh key derived per transaction, which also helps against power analysis) |
| **ARPC** | authorisation response cryptogram: proves to the card that the answer came from its own bank |
| **TC** | transaction certificate: the card's final MAC, kept as evidence for clearing |
| **CVM** | cardholder verification method: online PIN, offline PIN (checked by the card), signature, nothing, or the phone's own check such as a fingerprint |
| **floor limit** | below it the terminal may approve **offline**, skipping steps 4 and 5, so shops keep trading when the network is down |

The merchant cannot check the ARQC, so it either takes the risk of an offline payment or sends the transaction through the acquirer and scheme to the issuer. Online authorisation is the strong case. Offline, everything rests on what the terminal itself can verify, and that depends on the card's variant.

## SDA, DDA and CDA

| Variant | Card crypto | What the terminal can check | Weakness |
|---|---|---|---|
| **SDA**, static data authentication (common until about 2011) | MAC only, no key pair: cheap cards | the issuer's signature on fixed card data | the signed data can be copied. **Yescards** replay it, accept any PIN and return random MACs: fine for offline snacks and metro tickets in France. The PIN goes to the card in clear, so a tap catches it |
| **DDA**, dynamic data authentication (Europe's default from 2011) | its own key pair | the card signs a terminal nonce: a genuine card is present somewhere | the PIN can be encrypted to the card, but the signature is not bound to the transaction that follows |
| **CDA**, combined data authentication | key pair, and it signs the ARQC | the transaction itself, offline, including a PIN-verified flag if the bank chose to include it | the strongest; it still depends on options the bank set |

Separately, banks introduced the **iCVV**: the CVV in the chip data differs from the one on the stripe and the one printed on the back, by using a different service code in the MAC. Data skimmed from one channel then cannot be used in another (**channel separation**): chip data will not make a working stripe, and a CVV from a hacked shop database will not make a card.

## Fallback and bugged terminals

The first big hole was backward compatibility. Early chip data contained everything needed to forge a magnetic stripe, and chip and PIN taught people to type their PIN everywhere, not just at ATMs (about 900,000 shop terminals in the UK). Gangs collected card data and PINs from shops, wrote forged stripes and cashed out at ATMs that still accepted stripes, first locally and then in countries without EMV, such as the US and Thailand. UK counterfeit losses surged from 2006 to 2010.

The terminals themselves were attacked:

- a Cambridge petrol station had a hidden camera for PINs plus a wiretap for card data; local cards were soon used in ATMs in Thailand;
- crooks posing as maintenance engineers swapped PIN pads at another chain;
- in 2008 a gang apparently bugged new PIN pads in a warehouse on their way from the factory to Europe, so they sent card and PIN data by mobile phone to the gang from the day they were installed;
- Anderson and colleagues showed that the UK's most common terminal in 2007 could be tapped with a bent paperclip through a hidden compartment, leaving no mark, although it had passed a Common Criteria evaluation.

Terminals are now certified under PCI rules, but they run Linux or Android, so the attack surface keeps growing (the Tamper resistance section covers the hardware side).

## The No-PIN attack

Each card and terminal has a list of acceptable CVMs ("online PIN, else offline PIN, else signature, else nothing": parking meters have no keypad). In EMV version 1 that list is not authenticated, and the card's own "PIN verified" flag was issuer-specific, so nobody checked it by default. A man-in-the-middle **wedge** between a stolen card and the terminal exploits this:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 320" role="img" aria-label="The terminal asks to verify a PIN, and the wedge answers PIN OK without involving the card. The terminal's request for an ARQC is passed through to the stolen card, which signs a transaction in which no PIN was tried, and the answer is passed back. The terminal prints PIN verified while the card never saw a PIN.">
    <defs><marker id="nopin-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 46V272" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V272" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M650 46V272" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M114 80H376" marker-end="url(#nopin-head)" />
    <path class="edge" d="M376 124H114" marker-end="url(#nopin-head)" />
    <path class="edge" d="M114 168H376" marker-end="url(#nopin-head)" />
    <path class="edge" d="M384 168H646" stroke-dasharray="7 5" marker-end="url(#nopin-head)" />
    <path class="edge" d="M646 212H384" marker-end="url(#nopin-head)" />
    <path class="edge" d="M376 256H114" stroke-dasharray="7 5" marker-end="url(#nopin-head)" />
    <text class="edge-label" x="245" y="71">1. VERIFY PIN (any PIN)</text>
    <text class="edge-label" x="245" y="115">2. "PIN OK"</text>
    <text class="edge-label" x="245" y="159">3. generate ARQC</text>
    <text class="edge-label" x="515" y="159">3. passed on</text>
    <text class="edge-label" x="515" y="203">4. ARQC, no PIN tried</text>
    <text class="edge-label" x="245" y="247">5. passed on</text>
    <g class="node node--muted"><rect x="50" y="6" width="120" height="40" rx="8" /><text x="110" y="26">terminal</text></g>
    <g class="node node--call"><rect x="330" y="6" width="100" height="40" rx="8" /><text x="380" y="26">wedge</text></g>
    <g class="node node--proc"><rect x="575" y="6" width="150" height="40" rx="8" /><text x="650" y="26">stolen card</text></g>
    <g class="node node--call"><rect x="5" y="280" width="210" height="32" rx="8" /><text x="110" y="296">receipt: PIN OK</text></g>
    <g class="node node--muted"><rect x="545" y="280" width="210" height="32" rx="8" /><text x="650" y="296">card: no PIN seen</text></g>
  </svg>
  <figcaption>Each side gets a story that is consistent for it; nobody compares the two</figcaption>
</figure>

The terminal believes a PIN was checked; the card believes it is a chip-and-signature payment. The bank then tells the victim "your PIN was used, so you are liable". Murdoch, Drimer, Anderson and Bond published this in 2010 after victims complained. A French gang was arrested in 2011 using it at scale: the chip of each stolen card was glued under a programmable hobbyist chip that acted as the wedge, about €600,000 over 7,000 transactions with 40 cards. The banks' trade association tried to have a student's thesis on the topic taken down, and the attack only definitively stopped working in the UK in 2017; with a foreign card or terminal it may still work. Thin **overlay** cards, made to stick on SIMs, now give crooks a ready-made wedge.

> **Note:** a MAC or signature only protects the fields it covers. If a security decision (here, which CVM was used) travels outside the authenticated data, assume a middleperson will change it.

## The liability shift

To make merchants buy EMV terminals, regulators let banks change the rules: if a shop did not use EMV, the shop was liable for disputed payments; if it did, the bank was. Many European banks then simply blamed the customer: "card and PIN were used, so it was you". In theory fraud stopped being the bank's problem. In practice UK fraud rose, through cards stolen from the post during the changeover, counterfeit made from terminal data, and above all card-not-present fraud; by October 2007 it was up 26% on the year.

The book argues the statistics were also massaged: from 2007 to 2015 UK card fraud victims had to report to their bank rather than the police, which kept a lot of fraud, much of it dumped on cardholders, out of the crime figures. The general lesson recurs throughout this section: when the party that controls the system can push losses onto a party that cannot, security gets worse.

> **Key idea:** EMV binds each transaction to a card key with a MAC that only the issuer can check, but its many options, fallbacks and unauthenticated fields (the CVM list) left room for forged stripes, yescards and the No-PIN wedge. Check what the cryptography actually covers.
