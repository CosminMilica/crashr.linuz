---
title: "Preplay & contactless"
order: 9
level: banking
summary: "The preplay attack on predictable terminal nonces, contactless cards and their limits, relay attacks, and tokens in phone wallets."
topics: ["preplay", "contactless", "NFC relay", "tokenisation"]
takeaways:
  - "Preplay: the terminal makes the nonce but the issuer checks the MAC, so a predictable counter lets crooks collect future ARQCs."
  - "A nonce protects whoever generates it; here the party relying on freshness let an outside party choose it."
  - "Contactless is capped by per-payment and cumulative limits, and unauthenticated flags let researchers bypass them."
  - "Relay attacks need no keys; since 2024 NGate and Ghost Tap relay real cards over ordinary Android phones."
  - "Tokens and per-payment cryptograms in phone wallets make a number stolen from a shop database worth little."
---

## The preplay attack

In 2011 a Maltese HSBC customer on holiday in Majorca found four ATM withdrawals on his account while his card was in his pocket. The logs showed that the ATM's "unpredictable number" was just a counter. That matters because of who makes the nonce:

- The ARQC is a MAC over the terminal's nonce N, the date and the amount (see [Chip & PIN]({{ site.baseurl }}{% link _sec/12-08-chip-and-pin.md %})).
- N comes from the **terminal**, but the MAC is checked by the **issuer**, which never sees how N was made.
- So if you know which N a terminal will produce tomorrow, and you have the victim's card in your hand today, you can ask the card for tomorrow's ARQCs now.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 340" role="img" aria-label="Today, a crook with brief access to your card sends it the nonces a terminal is predicted to generate, with tomorrow's date and an amount, and records the ARQCs. Tomorrow, the crook's fake card answers the terminal's predicted nonce with the matching ARQC, the terminal forwards it to the issuer, and the issuer approves.">
    <defs><marker id="pre-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="56" width="760" height="94" rx="10" />
    <rect class="band" x="0" y="158" width="760" height="176" rx="10" />
    <text class="band-label" x="12" y="72">Today</text>
    <text class="band-label" x="12" y="174">Tomorrow</text>
    <path class="edge" d="M110 46V334" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M300 46V334" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M510 46V334" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M690 46V334" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M296 100H114" marker-end="url(#pre-head)" />
    <path class="edge" d="M114 136H296" marker-end="url(#pre-head)" />
    <path class="edge" d="M506 204H304" marker-end="url(#pre-head)" />
    <path class="edge" d="M304 244H506" marker-end="url(#pre-head)" />
    <path class="edge" d="M514 284H686" marker-end="url(#pre-head)" />
    <path class="edge" d="M686 320H514" marker-end="url(#pre-head)" />
    <text class="edge-label" x="205" y="91">1. predicted Ns, date</text>
    <text class="edge-label" x="205" y="127">2. ARQC for each N</text>
    <text class="edge-label" x="405" y="195">3. N, as predicted</text>
    <text class="edge-label" x="405" y="235">4. matching ARQC</text>
    <text class="edge-label" x="600" y="275">5. ARQC</text>
    <text class="edge-label" x="600" y="311">6. approved</text>
    <g class="node node--proc"><rect x="50" y="6" width="120" height="40" rx="8" /><text x="110" y="26">your card</text></g>
    <g class="node node--call"><rect x="250" y="6" width="100" height="40" rx="8" /><text x="300" y="26">crook</text></g>
    <g class="node node--muted"><rect x="450" y="6" width="120" height="40" rx="8" /><text x="510" y="26">terminal</text></g>
    <g class="node node--ok"><rect x="640" y="6" width="100" height="40" rx="8" /><text x="690" y="26">issuer</text></g>
  </svg>
  <figcaption>Preplay: not replaying an old transaction, but recording one you will book in the future</figcaption>
</figure>

Anderson and colleagues wired a card to a tiny logger and found that almost half the ATMs around Cambridge used counters as nonces, and others had random number generators with stuck bits. The EMV test for a terminal only required drawing three "unpredictable" numbers and checking that they differed.

Then cases appeared. In 2012 a Scottish sailor paid €33 for a drink in a Barcelona bar, passed out, and found ten debits of €3,300 each; the logs showed evenly spaced transactions from one terminal, filed through three acquirers that each had it registered differently. That was clear evidence of manipulation, and he got his money back. Similar cases followed at strip clubs across Europe, where victims were often drugged and could not say what happened, and police rarely looked for the technical evidence. Rogue or compromised terminals (unpatched, or running the operator's own apps) keep the attack alive.

> **Note:** a nonce protects whoever generates it. Here the party relying on freshness (the issuer) let a party it does not control (the terminal) choose the nonce. See [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %}) for nonces done right.

The book adds a usability point. With a few cards in your wallet you carry spending power worth a car, yet cards switch off the caution you would feel carrying that much cash, especially when drunk. Systems that take money for addictive products need to think about vulnerability, not just fraud; the UK banned gambling with credit cards in 2020.

## Contactless

Contactless started in transport (London, Tokyo) in the 2000s. Bank cards followed from 2007, but merchants were slow to buy terminals until Apple Pay in 2014 tipped the market; by 2017 cards overtook cash in UK shops, and the 2020 pandemic pushed most remaining shoppers to tap.

The protocol is lighter than a full chip-and-PIN payment. The card makes a **dynamic CVV** or an ARQC over the terminal's nonce, with no PIN, and risk is capped:

| Control | Examples |
|---|---|
| per-payment limit | UK £100 since October 2021 (it was £30 in 2019); in the EU, PSD2 allows tapping without strong authentication up to €50 |
| cumulative limit | in the EU, a PIN or other strong check after €150 or five taps in a row |
| fraud engine | the issuer still scores each payment |

Because the terminal still makes the nonce, preplay is possible, but the caps keep it small. The early bugs were more practical:

- you could be charged twice: once by the card you inserted and once by a contactless card left near the reader;
- researchers read card numbers and expiry dates from cards in pockets and even through unopened envelopes; one UK bank allowed a PIN guess over the air, and some cards ignored the limit for foreign currencies;
- in November 2016 crooks used card data in an old stripe-compatible mode over a phone's contactless interface against **Tesco Bank**, attempting about £2.2m from over 8,000 accounts. The flood of alerts overwhelmed the bank's weekend procedures, many genuine payments were blocked for days, and the regulator later fined it £16.4m;
- in 2019 researchers raised the contactless limit to thousands of pounds by having a card pretend to be a phone, because phone, card and terminal exchange unauthenticated flags; in 2020 Basin, Sasse and Toro routed a stolen Visa card through two phones so that the terminal accepted a claim that the phone had already verified the cardholder;
- **card clash**: wave a wallet with three cards at a London ticket gate and you cannot tell which one pays. Tap in with one and out with another, and you pay the maximum fare twice.

## Relay attacks

A relay needs no keys: it just forwards the real card's answers to a terminal somewhere else (see [Relays & reflections]({{ site.baseurl }}{% link _sec/04-03-relays.md %})). Anderson's students relayed a £5 cake purchase in a café to a £50 book purchase in a shop down the road for a TV programme. The book noted relays were hard to scale. Since 2024 they have appeared in the wild using ordinary Android phones:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 96" role="img" aria-label="The victim's card talks over NFC to the crook's phone A, which forwards everything over the internet to the crook's phone B, which emulates the card over NFC to a terminal or ATM far away.">
    <defs><marker id="relay-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 52H176" marker-end="url(#relay-head)" />
    <path class="edge" d="M176 68H140" marker-end="url(#relay-head)" />
    <path class="edge" d="M335 52H407" stroke-dasharray="7 5" marker-end="url(#relay-head)" />
    <path class="edge" d="M407 68H335" stroke-dasharray="7 5" marker-end="url(#relay-head)" />
    <path class="edge" d="M566 52H602" marker-end="url(#relay-head)" />
    <path class="edge" d="M602 68H566" marker-end="url(#relay-head)" />
    <text class="edge-label" x="158" y="30">NFC</text>
    <text class="edge-label" x="371" y="30">internet</text>
    <text class="edge-label" x="584" y="30">NFC</text>
    <g class="node node--proc"><rect x="1" y="40" width="137" height="40" rx="8" /><text x="69.5" y="60">victim's card</text></g>
    <g class="node node--call"><rect x="178" y="40" width="155" height="40" rx="8" /><text x="255.5" y="60">crook's phone A</text></g>
    <g class="node node--call"><rect x="409" y="40" width="155" height="40" rx="8" /><text x="486.5" y="60">crook's phone B</text></g>
    <g class="node node--muted"><rect x="604" y="40" width="155" height="40" rx="8" /><text x="681.5" y="60">terminal or ATM</text></g>
  </svg>
  <figcaption>An NFC relay: the terminal talks to the real card, just from much farther away</figcaption>
</figure>

- **NGate** (reported in 2024): victims were talked into installing an app and tapping their card on their own phone, and their card was relayed to crooks withdrawing cash from ATMs.
- **Ghost Tap** (reported in 2024): stolen cards added to a phone wallet are relayed to many accomplices' phones, who tap at shops in parallel.

Defences are distance bounding (Mastercard's contactless specification includes an optional timing-based relay check), the caps above, and fraud engines that notice one card in two places.

## Phone wallets and tokens

Phone payments run the same EMV contactless protocol, but with a **token** instead of your card number. EMVCo's tokenisation framework works like this:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="The phone wallet sends a token with a one-time cryptogram to the merchant, which passes the token to the card scheme's token service. The token service maps the token back to the real card number and sends it to the issuer.">
    <defs><marker id="tok-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M133 50H215" marker-end="url(#tok-head)" />
    <path class="edge" d="M339 50H421" marker-end="url(#tok-head)" />
    <path class="edge" d="M565 50H647" marker-end="url(#tok-head)" />
    <text class="edge-label" x="174" y="40">token</text>
    <text class="edge-label" x="380" y="40">token</text>
    <text class="edge-label" x="606" y="40">real PAN</text>
    <g class="node node--proc"><rect x="1" y="30" width="130" height="40" rx="8" /><text x="66" y="50">phone wallet</text></g>
    <g class="node node--muted"><rect x="217" y="30" width="120" height="40" rx="8" /><text x="277" y="50">merchant</text></g>
    <g class="node node--ok"><rect x="423" y="30" width="140" height="40" rx="8" /><text x="493" y="50">token service</text></g>
    <g class="node node--muted"><rect x="649" y="30" width="110" height="40" rx="8" /><text x="704" y="50">issuer</text></g>
  </svg>
  <figcaption>The merchant only ever sees a token that is useless outside this device</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **token** (device account number) | a stand-in card number, issued for one device or one merchant; stealing it from a shop's database gains little |
| **cryptogram** | a fresh MAC for each payment, made with keys provisioned to the device |
| **token service provider** | run by the card schemes for the banks; maps the token back to the real number |
| **PAR** | payment account reference: a permanent pseudonym that links all tokens of one card |
| **CDCVM** | consumer device cardholder verification: the phone's fingerprint, face or passcode check counts as cardholder verification, so higher amounts work without a PIN |

Where the keys live differs. Apple Pay keeps the token and keys in the iPhone's **secure element**, a separate tamper-resistant chip, and uses the Secure Enclave for Face ID and Touch ID. Google's wallet uses **host card emulation**: the card runs as software, protected by short-lived keys fetched from the cloud. Merchants also use network tokens for cards stored "on file" online.

For years only Apple Pay could use the iPhone's NFC chip. In 2024, settling an EU antitrust case, Apple opened NFC payments to other wallet apps in the European Economic Area, and later in some other countries.

## Phones as terminals

The old model assumed a stripe in near-clear plus a strongly encrypted PIN. **Software PIN on COTS** turned it around: a device where the PIN cannot be strongly protected, such as a merchant's ordinary phone, must never learn which card the PIN belongs to. A small certified card reader takes the card and encrypts the PIN for online checking, so a compromised phone app sees PINs but no matching cards. PCI's MPoC standard (2022) now covers software-based acceptance, and "Tap to Pay" lets an ordinary iPhone or Android phone accept contactless cards with no extra hardware. QR codes are another channel for the same transactions; whether they invite middleperson attacks at scale is still an open question.

> **Key idea:** contactless and phone payments add convenience and complexity: terminal-chosen nonces enable preplay, unauthenticated flags enable limit bypass, and NFC invites relays. Tokens limit what a stolen number is worth, and spending caps plus fraud engines limit what the rest can steal.
