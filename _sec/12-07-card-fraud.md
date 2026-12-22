---
title: "Card fraud"
order: 7
level: banking
summary: "How a card payment flows, how card fraud moved from forged stripes to card-not-present, chargebacks and PCI DSS, 3-D Secure, and fraud engines."
topics: ["card-not-present", "chargebacks", "3-D Secure", "fraud engines"]
takeaways:
  - "Card fraud moves to wherever checks are weakest: forged stripes, then skimming, then card-not-present."
  - "The issuer decides yes or no, the acquirer pays the merchant, and the scheme routes the messages between them."
  - "A chargeback takes the money back from the merchant, which brakes crooked sites but invites friendly fraud."
  - "3-D Secure and PSD2 strong customer authentication bind the code to amount and payee and move liability to the issuer."
  - "In a fraud engine, curated signals matter more than the model, and false positives cost real sales."
---

## How a card payment flows

Credit cards started with Diners Club in the 1950s and were a loss leader for decades, until enough merchants and cardholders signed up and the business suddenly became very profitable. Payment systems have strong **network effects**: a new one needs merchants to attract cardholders and cardholders to attract merchants, so it crawls for years and then takes off.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="The cardholder presents a card to the merchant. The authorisation request goes from the merchant's bank, the acquirer, through the card scheme to the issuer, which approves or declines within seconds. Settlement later moves the money back from the issuer to the merchant, one to three days later.">
    <defs><marker id="cardflow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M71 46V94" marker-end="url(#cardflow-head)" />
    <path class="edge" d="M141 116H204" />
    <path class="edge" d="M347 116H410" />
    <path class="edge" d="M553 116H616" />
    <path class="edge" d="M276 84V64H686V92" marker-end="url(#cardflow-head)" />
    <path class="edge" d="M688 138V164H71V140" stroke-dasharray="7 5" marker-end="url(#cardflow-head)" />
    <text class="edge-label" x="128" y="74">card</text>
    <text class="edge-label" x="481" y="56">1. authorisation: approve or decline, in seconds</text>
    <text class="edge-label" x="380" y="188">2. settlement: the money, in a batch, 1-3 days later</text>
    <g class="node node--muted"><rect x="1" y="6" width="140" height="40" rx="8" /><text x="71" y="26">cardholder</text></g>
    <g class="node node--proc"><rect x="1" y="96" width="140" height="40" rx="8" /><text x="71" y="116">merchant</text></g>
    <g class="node node--proc"><rect x="206" y="96" width="140" height="40" rx="8" /><text x="276" y="116">acquirer</text></g>
    <g class="node node--muted"><rect x="412" y="96" width="140" height="40" rx="8" /><text x="482" y="116">card scheme</text></g>
    <g class="node node--ok"><rect x="618" y="96" width="140" height="40" rx="8" /><text x="688" y="116">issuer</text></g>
  </svg>
  <figcaption>Every card payment is two transactions: a fast yes/no, and a slow money movement</figcaption>
</figure>

| Party | Role | Earns |
|---|---|---|
| **issuer** | your bank; it issued the card and decides yes or no | interest on credit, plus a share of the fee (**interchange**) |
| **acquirer** | the merchant's bank; pays the merchant | the **merchant discount**, typically under 2% for a small shop, less for big ones and for debit cards |
| **card scheme** | Visa, Mastercard and others; route the messages between banks | scheme fees |

Since 2015 the EU caps interchange on consumer cards at 0.2% for debit and 0.3% for credit, so the merchant discount there is lower than the book's figure.

## Fraud before the Internet

Each wave of card fraud met a countermeasure, and the crooks moved on:

| Era | Attack | Response |
|---|---|---|
| paper slips (1950s-80s) | stolen cards | **hot card lists** and **floor limits**: above the limit, the shop phones for authorisation |
| swipe terminals (1980s) | forged magnetic stripes; by 1989-92 counterfeit was half of all losses | **CVV**: a three-digit MAC over the account number and expiry date, written on the stripe. Visa's fraud dropped by about 15% in a quarter, so Mastercard copied it |
| skimming (1990s) | crooked shops swipe your card through a second reader and copy the stripe | find the **common point of purchase** by correlating complaints. Smart crooks then paid for your drink themselves, so their bar never appeared on your bill |
| organised forums (2003 on) | skimmers, fake terminals and PIN cameras sold as kits | chip cards, in the next module |
| mail and phone order | **card not present** (CNP): nobody sees the card | expiry date used as a password, address checks, and liability pushed onto the merchant |

**Pre-issue fraud** needs no card at all: cards stolen from the post, accounts opened in someone else's name, or a replacement card sent to the crook's address. Banks call this "identity theft", which the book points out shifts the blame: it is the bank's money that was stolen (see [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %})). Until you complain about the bill, the only defence is the fraud engine.

## Card not present

In the 1990s banks feared that hackers would sniff card numbers off the Internet, which is why SSL (now TLS) was invented. The real losses came from elsewhere:

- **phishing**, which TLS does not stop: the phisher gets a certificate for his own look-alike domain;
- **merchant breaches**: most traded card numbers were stolen from shops that kept them when they should not have.

The industry's answer was **PCI DSS**, a security standard for anyone who stores, processes or sends card data: encryption, firewalls, no default passwords, access control, testing. CVVs and PINs may not be stored at all. Version 4.0 (2022) replaced 3.2.1, and its new requirements have been mandatory since March 2025, among them multi-factor authentication for all access to the card data environment and control of scripts on payment pages. The book argues that PCI DSS mostly creates paperwork: if fraud happens, the bank can usually still blame the merchant. The incentives that really bite are breach-disclosure laws and disputes.

A **chargeback** is how a dispute works for CNP payments: you tell your card company "I didn't authorise that", and the full amount is taken back from the merchant, plus a fee, whether it was fraud, a dispute or a return. A merchant with too many chargebacks loses its card acceptance. This is the main brake on crooked websites (the book cites porn sites that "verified age" with a card and billed it anyway), but it also invites **friendly fraud**: customers who falsely deny a real purchase. The book argues shared liability would work better, since banks know far more about fraud patterns than merchants do.

| Attack | How it works | Defence |
|---|---|---|
| **distributed guessing** | start from a valid card number; guess the expiry date on sites that check only that, then the CVV on sites that check it, then the address digits. Each site sees only a few tries | monitoring across all merchants (Mastercard blocks a card after about ten failures, which crooks can abuse to block your card) |
| **card testing** | bots make tiny payments with stolen numbers to find the live ones | rate limits, bot detection, fraud scoring |
| **credential stuffing** | leaked email and password pairs tried on shops that store your card | MFA, checking for breached passwords (see [Stealing passwords]({{ site.baseurl }}{% link _sec/03-10-stealing-passwords.md %})) |
| **web skimming** | injected JavaScript copies card details from the checkout page (the "Magecart" attacks, e.g. British Airways in 2018) | hosted payment fields, script integrity checks, PCI DSS 4 page-script rules |

## 3-D Secure

**3-D Secure** (3DS; branded "Verified by Visa", "Mastercard SecureCode" and so on) lets the card issuer authenticate you during an online payment. Version 1 redirected you to a bank page that asked for a password or an SMS code. Its flaws were textbook:

- you enrolled **during shopping**: the first time you paid, a page asked you to set a password, and some banks let you re-enrol if you forgot it, so crooks could too;
- it trained customers to type bank secrets into frames on sites whose address had nothing to do with their bank (one bank asked for the ATM PIN);
- where possible, fraud on it was pinned on the cardholder, which merchants welcomed.

**EMV 3-D Secure** (version 2) replaced it; the card schemes switched version 1 off in 2022. The merchant now sends the issuer much richer data (device, shipping address, purchase history), and the issuer scores the risk:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="At checkout the merchant sends rich data to the issuer, which scores the risk. Low-risk payments go through without a prompt. High-risk payments get a challenge in the bank's app, such as a fingerprint or a code.">
    <defs><marker id="tds-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M123 100H218" marker-end="url(#tds-head)" />
    <path class="edge" d="M420 90L486 50" marker-end="url(#tds-head)" />
    <path class="edge" d="M420 110L486 150" marker-end="url(#tds-head)" />
    <text class="edge-label" x="170" y="90">rich data</text>
    <text class="edge-label" x="424" y="58">low risk</text>
    <text class="edge-label" x="424" y="152">high risk</text>
    <g class="node node--muted"><rect x="1" y="80" width="120" height="40" rx="8" /><text x="61" y="100">checkout</text></g>
    <g class="node node--proc"><rect x="220" y="80" width="200" height="40" rx="8" /><text x="320" y="100">issuer risk check</text></g>
    <g class="node node--ok"><rect x="488" y="20" width="250" height="40" rx="8" /><text x="613" y="40">frictionless: no prompt</text></g>
    <g class="node node--call"><rect x="488" y="140" width="250" height="40" rx="8" /><text x="613" y="160">challenge in bank app</text></g>
  </svg>
  <figcaption>3DS2: most payments pass silently, only risky ones ask you to prove it is you</figcaption>
</figure>

In Europe the law now requires it. The EU's second Payment Services Directive (PSD2) demands **strong customer authentication** (SCA): two of knowledge, possession and inherence, plus **dynamic linking**, meaning the code is bound to the amount and the payee. It was enforced for online card payments in the EEA during 2021 and in the UK from March 2022, with exemptions for small amounts (under €30), low-risk payments, trusted payees and recurring payments the merchant starts. When a payment is authenticated with 3DS, fraud liability generally moves from the merchant to the issuer. SMS codes are still common as the challenge, despite SIM swap (see [Account takeover]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %})); bank-app approval with a fingerprint is replacing them.

## Fraud engines

Every large issuer and card-not-present merchant runs a **fraud engine** that accepts, declines or challenges each transaction. There are two approaches, the same as in intrusion detection:

| Approach | Looks for | Problem |
|---|---|---|
| **anomaly detection** | unusual behaviour: a small "test" payment, a burst of foreign transactions | false positives. At tens of thousands of transactions a second, even 0.1% false alarms are a flood of angry customers |
| **misuse detection** | known fraud patterns | only catches what you already know |

Known patterns work well when shared. FICO runs a **hot ATM** list: subscribing banks report every decline (stolen card, wrong PIN, empty account), so a crook with a fistful of stolen cards has flagged that machine after only a handful of attempts. After that it declines every subscribing bank's card, and he throws the rest away thinking they are dead.

Lessons for building one:

- **The signals matter more than the model.** A good engine has a few dozen curated signals, threat signals (bad IP addresses, many logins from one address) and quality signals ("old card, always good"), fed into machine learning. Whether that is a neural network or a Bayesian one matters less.
- **Keep it current.** Signals must be updated as crooks learn, and the engine must fit the people who act on its alerts. The UK regulator fined Tesco Bank £16.4m over a 2016 attack, partly because it did not update its rules after a scheme warned it of a new scam the day before (more in [Preplay & contactless]({{ site.baseurl }}{% link _sec/12-09-preplay-and-contactless.md %})).
- **Mind who owns it.** UK shops reject up to about 4% of baskets because of fraud engines. A finance chief sees a cost centre; a marketing chief sees that a 25% cut in false positives means about 1% more sales, and pays for it.

> **Key idea:** card fraud moves to wherever the checks are weakest: from forged stripes to skimming to card-not-present. Liability rules decide who bothers to defend, and the last line everywhere is a well-curated fraud engine.
