---
title: "Channels & exchanges"
order: 7
level: crypto-engineering
summary: "Payment channels and Lightning, custodial exchanges that became unregulated banks, crypto crime and tracing, regulation from the travel rule to MiCA, and permissioned blockchains."
topics: ["Lightning", "custodial exchanges", "money laundering", "permissioned blockchains"]
takeaways:
  - "Payment channels keep transactions off-chain and use hashed time-lock contracts across hops, costing liquidity and online keys."
  - "Custodial exchanges are banks: you hold a claim on the whole business, and Mt Gox and FTX failed that way."
  - "Crypto crime is mostly collapsing or hacked platforms, Ponzi schemes and ransomware; North Korea became the biggest thief."
  - "Mixers taint coins and chain tracing catches people; code that runs itself has not been a full defence for developers."
  - "Regulation (AML, KYC, travel rule, MiCA) followed; first ask whether a signed log run by a trusted party would do."
---

## Off-chain payments

A Bitcoin payment takes about an hour to become final, longer when blocks are congested. That suits ransoms and drug deals, but not a shop counter used to card payments in seconds. And Bitcoin handles about 5 transactions a second, while card networks are built for tens of thousands.

The fix is a **layer 2** protocol: transactions happen off the main chain but stay tethered to it. Alice and Bob open a **payment channel** by locking coins on the chain, swap signed updates between themselves as fast as they like, and settle the final balance on the chain when they close it. To pay people you have no channel with, payments hop through intermediaries, secured by a **hashed time-lock contract** (HTLC): "you get this coin if you show me the secret R before time t".

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="Routing a payment from Alice through Bob to Carol. Carol picks a secret R and gives Alice its hash in an invoice. Alice locks a payment to Bob, claimable with R before time t plus 2. Bob locks a payment to Carol, claimable with R before t plus 1. Carol reveals R to claim from Bob, and Bob uses the same R to claim from Alice.">
    <defs><marker id="htlc-route-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M684 78V30H76V76" marker-end="url(#htlc-route-head)" />
    <path class="edge" d="M151 92H303" marker-end="url(#htlc-route-head)" />
    <path class="edge" d="M455 92H607" marker-end="url(#htlc-route-head)" />
    <path class="edge" d="M607 112H457" marker-end="url(#htlc-route-head)" />
    <path class="edge" d="M303 112H153" marker-end="url(#htlc-route-head)" />
    <text class="edge-label" x="380" y="22">invoice: h(R)</text>
    <text class="edge-label" x="227" y="83">lock h(R), t+2</text>
    <text class="edge-label" x="531" y="83">lock h(R), t+1</text>
    <text class="edge-label" x="227" y="134">reveal R</text>
    <text class="edge-label" x="531" y="134">reveal R</text>
    <g class="node node--proc"><rect x="1" y="80" width="150" height="44" rx="8" /><text x="76" y="102">Alice</text></g>
    <g class="node node--muted"><rect x="305" y="80" width="150" height="44" rx="8" /><text x="380" y="102">Bob</text></g>
    <g class="node node--ok"><rect x="609" y="80" width="150" height="44" rx="8" /><text x="684" y="102">Carol</text></g>
  </svg>
  <figcaption>The same secret unlocks every hop, and each lock expires earlier downstream, so Bob can't be left out of pocket</figcaption>
</figure>

Turning this into a payment system takes much more engineering, and each piece has a cost:

| Piece | Cost or risk |
|---|---|
| **dispute resolution** if one side publishes an old balance | both must watch the chain, or pay someone to |
| **routing** across many channels | in practice the network forms **hubs** with channels always open, much like a banking network |
| **liquidity** | every intermediate node must lock up enough coins to forward payments |
| **always online** | keys sit in **hot wallets**; a miner may front-run Bob when he broadcasts R; a network outage could force mass closures at once |
| **free cancellation** | a malicious user can tie up capacity with hundreds of payments for hours, then cancel at no cost |

In 2020 the leading system, the **Lightning Network**, made payments final in seconds and supported QR-code payments from phone apps, but carried only about 1,000 transactions a day and a few million dollars of capital. The book judged it fragile and expected regulators to go after forwarding nodes.

*Update:* Lightning has grown but stays a niche, with public channel capacity of a few thousand bitcoins; many users reach it through custodial wallets and exchanges, which brings back the trusted middleman. On Ethereum, scaling went another way: **rollups** (Arbitrum, Optimism, Base, zkSync and others) run transactions off-chain and post compressed data or validity proofs back to the main chain, and since a 2024 upgrade made that data much cheaper they carry most of Ethereum's traffic. Many still depend on one operator to order transactions and on keys that can upgrade the system.

## Exchanges became banks

Few people mine their own coins (see [Coins & contracts]({{ site.baseurl }}{% link _sec/20-06-coins-and-contracts.md %})), so from 2010 **exchanges** sprang up to trade bitcoin for ordinary money. Most went bust: hacked, or robbed by insiders who then claimed a hack. In 2010–13, 18 of the first 40 exchanges collapsed. **Mt Gox** in Japan led the market by 2011 and failed in 2014, claiming a $460m hack; reports described chaotic internal controls and software development.

Its bigger innovation came in 2013, when it became **custodial**: instead of a wallet per customer, it held all the coins in its own wallets and showed each customer a balance on a web page.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="Self-custody: you hold the key and your payment goes straight onto the blockchain. Custodial exchange: you hold a password, the exchange edits a number in its own database, and the blockchain is touched only when coins enter or leave the pooled wallet.">
    <defs><marker id="custody-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="70" rx="10" />
    <rect class="band" x="0" y="86" width="760" height="118" rx="10" />
    <text class="band-label" x="14" y="22">Self-custody</text>
    <text class="band-label" x="14" y="102">Custodial</text>
    <path class="edge" d="M310 50H538" marker-end="url(#custody-head)" />
    <text class="edge-label" x="424" y="41">signed transaction</text>
    <path class="edge" d="M310 140H388" marker-end="url(#custody-head)" />
    <path class="edge" d="M580 140H648" marker-end="url(#custody-head)" />
    <text class="edge-label" x="349" y="131">login</text>
    <text class="edge-label" x="609" y="131">rarely</text>
    <g class="node node--proc"><rect x="110" y="28" width="200" height="44" rx="8" /><text x="210" y="50">you: private key</text></g>
    <g class="node node--ok"><rect x="540" y="28" width="200" height="44" rx="8" /><text x="640" y="50">blockchain</text></g>
    <g class="node node--proc"><rect x="110" y="118" width="200" height="44" rx="8" /><text x="210" y="140">you: password</text></g>
    <g class="node node--call"><rect x="390" y="118" width="180" height="44" rx="8" /><text x="480" y="140">exchange ledger</text></g>
    <g class="node node--ok"><rect x="650" y="118" width="100" height="44" rx="8" /><text x="700" y="140">chain</text></g>
    <text class="edge-label" x="480" y="188">your "bitcoin" is a number in their database</text>
  </svg>
  <figcaption>A custodial exchange is a bank without the banking rules: you hold a claim on its assets, not coins</figcaption>
</figure>

This is the step eighteenth-century goldsmiths took when they turned into banks: the customer no longer owns a particular bag of coins in the vault, only a claim on the whole business. Mt Gox customers saw outgoing transactions they never made, and after the collapse many of their "trades" turned out never to have touched the blockchain. When two customers of the same exchange pay each other, the chain usually isn't involved at all.

*Update:* the pattern repeated at scale. In 2022 the lenders Celsius and Voyager failed, and in November **FTX**, then one of the largest exchanges, collapsed after customer deposits were found to have been secretly moved to its sister trading firm; its founder Sam Bankman-Fried was convicted of fraud in 2023 and sentenced to 25 years. Exchanges responded with "proof of reserves" (Merkle-tree attestations of what they hold), which proves little unless it also covers what they owe. In November 2023 **Binance**, the largest exchange, pleaded guilty in the US to anti-money-laundering and sanctions violations and agreed to pay about $4.3bn. Mt Gox's trustee finally began repaying creditors in 2024.

## Crypto crime

The book's view is that most victims of crypto crime were robbed by exchanges that collapsed, were hacked, or pretended to be. Beyond that:

| Crime | Up to 2020 (the book) | Since |
|---|---|---|
| **exchange and platform hacks** | about $1bn stolen from exchanges in 2018, mostly by two gangs, one later linked to North Korea | North Korea became the biggest thief: the Ronin bridge (about $620m, 2022) and **Bybit** (about $1.5bn, February 2025, the largest crypto theft so far), where attackers tampered with the multisig wallet's web interface so signers approved a malicious transaction. See [Others & attribution]({{ site.baseurl }}{% link _sec/02-04-others-and-attribution.md %}) |
| **market manipulation** | research linking the 2017 boom to trading in **Tether**, a dollar-pegged token; much reported volume came from unregulated exchanges | in 2021 Tether settled with New York's attorney general and the US CFTC over claims about its reserves |
| **Ponzi schemes and collapses** | **PlusToken**: about $3bn from Chinese investors before arrests in 2019 | **Terra/Luna** (May 2022): an "algorithmic" stablecoin lost its peg and tens of billions of dollars of value vanished within days; its founder Do Kwon pleaded guilty in the US in 2025 |
| **ransomware** | bitcoin made ransoms easy to collect and the crime grew; gift cards are also used | ransoms are now paid almost entirely in crypto. In 2021 Colonial Pipeline paid about $4.4m and the FBI later recovered about half. See [Cybercrime economics]({{ site.baseurl }}{% link _sec/08-09-cybercrime-economics.md %}) |
| **darknet markets** | about $600m of turnover in 2018; bulletproof hosting moving to crypto | the largest market, Russia's Hydra, was taken down in 2022 |
| **investment scams** | (not covered) | "pig-butchering" romance-investment scams run from compounds in Southeast Asia; US victims reported over $9bn of crypto-related fraud losses to the FBI for 2024 |
| **cryptojacking** | over 4% of all Monero mined by malware on other people's machines | still common in hijacked cloud accounts |

### Tracing and mixing

Bitcoin addresses are pseudonyms, but the chain keeps every transaction forever, and as with any data set, context lets you link records to people ([Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %})). Police traced the operator of Welcome to Video, the largest dark-web child-abuse site, through its bitcoin payments and shut it down in 2018.

Criminals launder in steps:

```
proceeds  ->  exchange A (country 1)  ->  swap into another coin, exchange B (country 2)
          ->  OTC broker or exchange C (country 3)  ->  bank transfer out
```

To break the trail, users try **mixers** (tumblers) that split, shuffle and recombine payments. But mixed coins are **tainted** by the attempt; the book estimates about 10% of all bitcoin has been stolen or passed through a laundering service at least once, and the operator of the Helix mixer, which laundered about $300m, pleaded guilty in 2021. Privacy coins go further: **Zcash** and **Monero**, the latter offering the strongest privacy (and since delisted by many exchanges).

*Update:* the **Tornado Cash** case tested whether code can be sanctioned:

| Date | Event |
|---|---|
| August 2022 | the US Treasury's OFAC sanctions Tornado Cash, an Ethereum mixer built from immutable smart contracts, saying it laundered over $7bn, including North Korean loot |
| May 2024 | a Dutch court convicts developer Alexey Pertsev of money laundering (he appealed) |
| November 2024 | the US Fifth Circuit rules that immutable contracts nobody can own or control are not "property" that OFAC may block |
| March 2025 | Treasury removes the sanctions |
| August 2025 | a US jury convicts developer Roman Storm of conspiring to run an unlicensed money-transmitting business but cannot agree on the money-laundering and sanctions charges |

> **Note:** removing a tool from a sanctions list does not make laundering through it legal, and developers have still been prosecuted. "The code runs itself" has not, so far, been a full defence for the people who build and run it.

## Regulation

Governments push back mostly through financial law: **anti-money-laundering** (AML) and **know-your-customer** (KYC) rules, driven by the US Treasury's FinCEN and the FATF and copied into national law, such as the EU's 5th Anti-Money-Laundering Directive. Germany's regulator BaFin required exchanges to be licensed and blocked one that wasn't. In 2019 the **travel rule** was extended to crypto: firms moving value must pass on the identities of sender and recipient.

The book argues that if exchanges keep customers' coins and move balances in their own books, they are money-service businesses and should be regulated as such: as payment institutions with consumer protection, or at least like stockbrokers, so customers' coins can't be used for the firm's own trades. It notes that while banks worked hard against **SIM swaps**, most exchanges did nothing, even though exchange logins were a main target of SIM-swap gangs.

*Update:* much of that has happened since:

| Rule | Where, since | What it does |
|---|---|---|
| **travel rule** | US: applied to crypto in 2019, for transfers of $3,000 or more; EU: Transfer of Funds Regulation, since December 2024 | sender and recipient details travel with crypto transfers; the EU sets no minimum amount between providers |
| **MiCA** | EU; stablecoin rules from June 2024, fully applied December 2024 | licences for exchanges and custodians, segregation of client assets, reserve and redemption rules for stablecoins (see [Beyond banks]({{ site.baseurl }}{% link _sec/12-12-beyond-banks.md %})) |
| **spot bitcoin ETFs** | US, January 2024 | regulated funds holding bitcoin, sold through stockbrokers |
| **GENIUS Act** | US, July 2025 | federal licensing for payment stablecoin issuers, with reserves held one-for-one in cash and short-term government debt |

## Permissioned blockchains

From about 2015, executives came back from Davos convinced they needed a blockchain, and their IT departments had to find one that did useful work without Bitcoin's energy bill, illegal content and illegal users. The result was projects such as Hyperledger and the Enterprise Ethereum Alliance: **permissioned** ledgers where known members reach agreement with **Byzantine fault tolerance** ([Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %})) instead of proof of work, often still running smart contracts. Some leaned on SGX for consensus, such as Intel's proof of elapsed time, which inherits every risk in [Building on enclaves]({{ site.baseurl }}{% link _sec/20-05-building-on-enclaves.md %}): one leaked chip key can undermine the whole ledger.

JP Morgan's work from 2015 on a shared ledger for mortgages and derivatives reached sober conclusions:

- for the vast majority of applications you **don't need a blockchain**: a forward-secure, sealed append-only log will do;
- where a blockchain might help, it **can't be a public one**;
- above all it must work with **legacy systems** and must not add new application bugs or usability hazards.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="Do you need a blockchain? If there is a party everyone trusts to keep the record, use a database or a sealed append-only log. If not, ask whether anyone at all must be able to join: if not, use a permissioned ledger with Byzantine fault tolerance; if so, a public chain, with its costs.">
    <defs><marker id="needchain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M381 32H478" marker-end="url(#needchain-head)" />
    <path class="edge" d="M191 54V98" marker-end="url(#needchain-head)" />
    <path class="edge" d="M381 122H478" marker-end="url(#needchain-head)" />
    <path class="edge" d="M191 144V188" marker-end="url(#needchain-head)" />
    <text class="edge-label" x="430" y="23">yes</text>
    <text class="edge-label" x="214" y="80">no</text>
    <text class="edge-label" x="430" y="113">no</text>
    <text class="edge-label" x="216" y="170">yes</text>
    <g class="node node--proc"><rect x="1" y="10" width="380" height="44" rx="8" /><text x="191" y="32">a party everyone trusts?</text></g>
    <g class="node node--ok"><rect x="480" y="10" width="279" height="44" rx="8" /><text x="619" y="32">database or sealed log</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="380" height="44" rx="8" /><text x="191" y="122">must anyone be able to join?</text></g>
    <g class="node node--ok"><rect x="480" y="100" width="279" height="44" rx="8" /><text x="619" y="122">permissioned ledger</text></g>
    <g class="node node--call"><rect x="1" y="190" width="380" height="44" rx="8" /><text x="191" y="212">public chain, with its costs</text></g>
  </svg>
  <figcaption>Most business cases stop at the first answer</figcaption>
</figure>

Failures help the point along: Argentina put its official gazette on a blockchain and declared that version legally valid, and someone hacked it to publish fake coronavirus news. The most contested project of 2019–20 was Facebook's **Libra**, a payment token pegged to a basket of currencies and run by a consortium; central banks objected and Visa, Mastercard and PayPal walked out.

*Update:* Libra, renamed Diem, was abandoned in 2022. IBM and Maersk shut down their TradeLens shipping ledger in 2023, and the Australian stock exchange abandoned its blockchain-based settlement replacement in 2022 with a write-off of about A$250m. The survivors are mostly interbank networks such as JP Morgan's (now called Kinexys). Central banks studied **digital currencies** (CBDCs) of their own, usually on ordinary central ledgers rather than blockchains: China has piloted the **e-CNY** since 2020, the European Central Bank is preparing a **digital euro** that still needs EU legislation, and the US government ruled out a CBDC by executive order in January 2025.

> **Key idea:** off-chain channels, custodial exchanges and permissioned ledgers all bring back trusted intermediaries, and with them the old problems of banking: insolvency, insider theft, laundering and the need for regulation. Before using a blockchain, ask whether a signed log run by a trusted party would do.
