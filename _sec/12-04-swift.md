---
title: "SWIFT and wires"
order: 4
level: banking
summary: "How banks send money to each other, from telegraph test keys to SWIFT, why criminals attack the business process around it, and the 2016 Bangladesh Bank heist."
topics: ["SWIFT", "MAC", "wire fraud", "Bangladesh Bank"]
takeaways:
  - "SWIFT works as authenticated email between banks, with a MAC key per bank pair that SWIFT never sees."
  - "Non-repudiation comes from logs kept at the sender, SWIFT and the receiver, run by different firms in different countries."
  - "Three people handle each payment: one enters, one checks, one authorises; daily reconciliation catches fakes."
  - "Criminals attack the business process and endpoints, not the crypto, as in Rifkin's overheard code and forged guarantees."
  - "Bangladesh Bank was hit through its own SWIFT gateway; checks by other parties downstream saved most of the money."
---

## Electronic commerce is old

Payment networks have drawn crooks for 150 years:

- **Optical telegraphs.** When France opened its state semaphore network to private messages, two bankers bribed operators to slip deliberate "errors" into transmissions that told them, from a safe distance, how the stock market was moving. They got away with it until 1836.
- **The electric telegraph** boomed from the 1840s much like the Internet in the 1990s. Banks were its first big users, and used **test keys**, the first MACs (see [Old ciphers]({{ site.baseurl }}{% link _sec/05-01-old-ciphers.md %})), to stop operators altering payment orders.

The Victorians already faced every e-commerce question: who am I talking to, can I trust them, will the goods arrive, will the money? Their answer was trusted intermediaries: banks offering references, guarantees and letters of credit.

By the 1970s the old system had three problems:

| Problem | Why |
|---|---|
| weak crypto | someone who saw enough test-keyed messages could work out the tables |
| no real dual control | two clerks computed each test together, but nothing stopped one of them computing tests for fake messages |
| cost and errors | each payment was typed three times: into the sender's computer, into the telex, into the receiver's computer. Errors cost more than fraud |

## SWIFT

Banks formed the **Society for Worldwide Interbank Financial Telecommunication** (SWIFT) in the 1970s. Think of it as email between banks with built-in authentication and proof of sending, plus optional encryption. It carries trillions of dollars of payment instructions a day, and its design was copied for other assets, such as bills of lading for ship cargoes.

Its design constraints, and how it met them:

| Constraint | Solution |
|---|---|
| banks don't trust SWIFT's own staff | each pair of banks shares a **MAC** key that SWIFT never sees, so SWIFT can't forge a payment |
| some countries (such as France then) banned civilian encryption | authenticity is separate from confidentiality; encryption is an optional add-on |
| no digital signatures yet | **non-repudiation by logs**: messages are logged at the sender's regional processor, at SWIFT and at the receiver's regional processor, run by different firms in different countries |
| banks need auditable dual control | three people per payment: one enters it, one checks it, one authorises it |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Bank A sends a payment with a MAC to its regional processor, which logs it and passes it to SWIFT, which logs it and passes it to the receiving country's regional processor, which logs it and delivers it to bank B. Bank B checks the MAC with a key it shares only with bank A.">
    <defs><marker id="swift-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M60 78V32H700V76" marker-end="url(#swift-head)" />
    <text class="edge-label" x="380" y="22">MAC key shared only by bank A and bank B</text>
    <path class="edge" d="M121 108H158" marker-end="url(#swift-head)" />
    <path class="edge" d="M281 108H318" marker-end="url(#swift-head)" />
    <path class="edge" d="M441 108H478" marker-end="url(#swift-head)" />
    <path class="edge" d="M601 108H638" marker-end="url(#swift-head)" />
    <g class="node node--proc"><rect x="1" y="80" width="120" height="58" rx="8" /><text x="61" y="98">bank A</text><text x="61" y="120">adds MAC</text></g>
    <g class="node node--muted"><rect x="160" y="80" width="120" height="58" rx="8" /><text x="220" y="98">RGP</text><text x="220" y="120">logs</text></g>
    <g class="node node--call"><rect x="320" y="80" width="120" height="58" rx="8" /><text x="380" y="98">SWIFT</text><text x="380" y="120">logs</text></g>
    <g class="node node--muted"><rect x="480" y="80" width="120" height="58" rx="8" /><text x="540" y="98">RGP</text><text x="540" y="120">logs</text></g>
    <g class="node node--ok"><rect x="640" y="80" width="119" height="58" rx="8" /><text x="700" y="98">bank B</text><text x="700" y="120">checks</text></g>
  </svg>
  <figcaption>SWIFT moves and logs messages but holds no key that could forge one</figcaption>
</figure>

Two details made it robust:

- **Bilateral keys, split in two.** When two banks set up a relationship, managers exchanged keys in person or by post to each other's homes, as two components travelling in opposite directions. A thief would have to read both mailboxes. Authentication was switched on only once both sides confirmed the keys.
- **Logs persuade judges.** A banker who wanted to deny sending a payment would have to corrupt his own SWIFT controls and two independent contractors in two countries. And logs are easier for a court to follow than cryptography.

A final **functional control**: banks reconcile their accounts against statements every day, so a fake payment that slips past entry controls raises an alarm the next business day.

## The crypto got replaced, quietly

| When | Change | Problem |
|---|---|---|
| 1970s | MAC algorithm kept "secret" | it was the ISO 8731 standard, and a published attack recovered keys, though only after about 100,000 messages |
| mid-1990s | SWIFT II: MAC keys exchanged with public-key crypto and signatures | a central CA could certify a false key; one early deployment used 512-bit RSA keys, factorable by about 2000 (see [RSA and Diffie-Hellman]({{ site.baseurl }}{% link _sec/05-06-rsa-and-diffie-hellman.md %})) |
| 2009 | bilateral key exchange replaced by SWIFT's Relationship Management Application, with a SWIFT-run PKI | proprietary mechanisms |
| 2023 to 2025 | messages move from the old MT format to **ISO 20022** | *update:* the coexistence period for cross-border payment messages ended in November 2025; big domestic systems (Europe's T2 and the UK's CHAPS in 2023, the US Fedwire in 2025) moved too. ISO 20022 carries richer, structured data about payer and payee, which helps fraud and sanctions screening |

Governments wanted in. In 2006 the press revealed that US authorities had been secretly reading SWIFT data to track terrorist finance. After a long row with Europe, a 2010 EU-US agreement lets the US Treasury demand data under set rules; Snowden's documents later suggested the NSA collected more. Regulators also demand access to interbank traffic to police insider trading, one reason the system never went fully end-to-end encrypted. SWIFT is also a sanctions lever: Iranian banks were cut off in 2012, and several major Russian banks in 2022.

## What goes wrong

Criminals rarely attack the payment crypto; they attack the **business process** around it. An international wire really means "pay this customer out of our account with you": banks hold **correspondent accounts** with each other, with balances and credit limits, and big payments often need people to release funds. Anti-money-laundering filters flag large transfers. So a programmer who slips a fake payment to his own Swiss account usually gets arrested when he comes to collect the cash.

The book's advice: if you want to get rich from bank fraud, get a law degree and become a bank manager. Most big frauds exploit **procedures**:

| Case | What broke |
|---|---|
| **Rifkin**, Security Pacific (1979) | a consultant overheard the code used to dictate transfers internally, phoned in a $10m transfer, used it to buy diamonds abroad, and timed it before a US bank holiday. Caught because he ran |
| **Johannesburg** (1986) | under South Africa's two exchange rates, a bank manager sent a rich partner's money out at one rate and brought it back at the other, daily for two weeks. He fled to the UK, where exchange-control fraud was not a crime |
| **forged guarantees** | no money moves when a guarantee is issued, so balancing controls never fire; the forgery surfaces only when the loan goes bad and the lender claims |

The lesson: watch for anything that defeats dual control. Critical transactions don't always look critical, so real split control needs **functional separation** designed by someone who understands the business.

## Bangladesh Bank, 2016

The most famous attack *via* SWIFT was not an attack *on* SWIFT. North Korean state hackers (the group called Lazarus, see [Others and attribution]({{ site.baseurl }}{% link _sec/02-04-others-and-attribution.md %})) broke into Bangladesh Bank's network, stole operators' credentials and planted malware in the bank's own SWIFT gateway that hid the confirmations of the fake payments. On the night of 4 to 5 February, at the start of the Bangladeshi weekend, they sent 35 payment orders worth nearly $1bn from the bank's account at the Federal Reserve Bank of New York.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 254" role="img" aria-label="Malware in Bangladesh Bank's SWIFT gateway sent 35 orders worth about 950 million dollars to the New York Fed. The Fed held 30 for review. A 20 million dollar transfer to Sri Lanka was stopped after a spelling error was noticed. 81 million dollars reached accounts in the Philippines and was laundered through casinos.">
    <defs><marker id="bdbank-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 127H213" marker-end="url(#bdbank-head)" />
    <path class="edge" d="M365 127H408" marker-end="url(#bdbank-head)" />
    <path class="edge" d="M530 110L578 42" marker-end="url(#bdbank-head)" />
    <path class="edge" d="M530 127H578" marker-end="url(#bdbank-head)" />
    <path class="edge" d="M530 144L578 212" marker-end="url(#bdbank-head)" />
    <g class="node node--call"><rect x="1" y="97" width="170" height="60" rx="8" /><text x="86" y="117">malware in</text><text x="86" y="139">bank gateway</text></g>
    <g class="node node--proc"><rect x="215" y="97" width="150" height="60" rx="8" /><text x="290" y="117">35 orders</text><text x="290" y="139">about $950m</text></g>
    <g class="node node--proc"><rect x="410" y="97" width="120" height="60" rx="8" /><text x="470" y="117">NY Fed</text><text x="470" y="139">pays out</text></g>
    <g class="node node--ok"><rect x="580" y="10" width="179" height="60" rx="8" /><text x="669" y="30">30 held</text><text x="669" y="52">for review</text></g>
    <g class="node node--ok"><rect x="580" y="97" width="179" height="60" rx="8" /><text x="669" y="117">$20m Sri Lanka</text><text x="669" y="139">typo: reversed</text></g>
    <g class="node node--call"><rect x="580" y="184" width="179" height="60" rx="8" /><text x="669" y="204">$81m Manila</text><text x="669" y="226">casinos</text></g>
  </svg>
  <figcaption>The interbank network worked as designed; the endpoint, and the people around it, did not</figcaption>
</figure>

Only a small part of the $81m was recovered. What it shows:

| Weakness | Lesson |
|---|---|
| the endpoint was the weak link: a poorly protected network and a compromised gateway PC | the strongest network crypto can't help if the sender's own machine creates the message |
| the malware hid the evidence that the bank's daily checks relied on | detection controls need an independent view, not one the attacker can edit |
| weekends and holidays in three countries delayed the response | attackers time wires for when nobody is watching, as Rifkin did |
| the Fed's screening and an alert intermediary stopped most of it | later checks by *other* parties are what saved the bank |

Similar SWIFT thefts hit banks in Ecuador, Vietnam, Taiwan and India, several of them linked to the same group. SWIFT's response was the **Customer Security Programme** (2016): a set of mandatory security controls for each bank's local SWIFT environment, with yearly self-attestation that counterparties can see, plus fraud-pattern reporting across the network. North Korea has since moved on to stealing cryptocurrency, mostly by hacking exchanges.

### Since 2020: instant payments

The book's interbank world was batch transfers with a next-day reconciliation. Retail payments between banks are now increasingly **instant**: the UK's Faster Payments (2008), SEPA Instant in Europe (2017), India's UPI, Brazil's Pix (2020) and the US FedNow (2023). The EU's Instant Payments Regulation (2024) made euro-area banks offer instant transfers from 2025, priced no higher than ordinary ones, together with **verification of payee**, a check that the account name matches the one the payer typed. The UK has run a similar **Confirmation of Payee** since 2020.

Instant and final means the reconciliation alarm the next morning comes too late. Fraud has moved to tricking customers into sending money themselves (authorised push payment scams), covered later in this section.

> **Key idea:** SWIFT's crypto has never been the weak point. Wire fraud comes through the business process and the endpoints: stolen operator access, overheard codes, forged guarantees. Defend with functional separation, independent reconciliation and checks by the parties downstream.
