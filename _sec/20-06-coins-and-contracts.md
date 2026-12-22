---
title: "Coins & contracts"
order: 6
level: crypto-engineering
summary: "How Bitcoin works, where wallets lose keys, what miners and stakers can do to the ledger, and why smart contracts fail in ways ordinary code doesn't."
topics: ["Bitcoin", "wallets", "51% attack", "smart contracts"]
takeaways:
  - "Bitcoin is a payment system that is also a trusted computer: coins are unspent outputs, and mining seals blocks by proof of work."
  - "You own a coin if you know its private key, and each wallet type fails differently: brain, hot, cold, custodial."
  - "A 51% attack on a small chain can be rented: about $192,000 of hash power stole millions, so analyse the game too."
  - "Smart contracts are APIs that hold money, face anonymous callers and cannot easily be patched, as The DAO showed."
  - "Front-running, MEV, flash loans and admin keys show that incentives and code, not the hash function, lose the money."
---

## From cypherpunks to an asset class

In 2008 someone calling themselves **Satoshi Nakamoto** released Bitcoin: a white paper plus working code. It spread among cypherpunks, then found its first big market in 2011 on **Silk Road**, a drug marketplace run as a Tor onion service with ratings and escrow; over $1bn of trades went through it before the FBI arrested its founder in 2013. Demand from investors, people escaping exchange controls and buyers seeking a "digital gold" followed, and by December 2017 one bitcoin cost almost $20,000. Thousands of imitation coins followed, most of them scams.

*Update:* the price passed $100,000 in December 2024. US regulators approved **spot bitcoin ETFs** in January 2024, letting ordinary investors buy exposure through a stockbroker, and El Salvador made bitcoin legal tender in 2021 (acceptance became voluntary again in 2025 under an IMF loan deal).

Why it belongs in crypto engineering: Bitcoin is a payment system that is also a **trusted computer**, built from millions of machines with no trusted party except the people who write the software and no known identities. It reaches agreement in a way quite different from the Byzantine fault tolerance in [Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %}). The book's recurring verdict is that elegant cryptography has been let down by shoddy software engineering, little systems thinking and almost no concern for users.

## How Bitcoin works

| Term | Meaning |
|---|---|
| **blockchain** | an append-only file of transactions, grouped in blocks |
| **address** | a pseudonym: the hash of a public key |
| **UTXO** (unspent transaction output) | a coin: an output of an earlier transaction that nobody has spent yet. A transaction spends UTXOs, signed with the matching private keys, and creates new ones |
| **mining** | anyone may collect pending transactions, check them and try to seal them into the next block |
| **proof of work** | to seal a block, a miner varies a number until the block's SHA-256 hash falls below a target. Finding one is a lottery; the target adjusts so a block appears about every ten minutes |
| **block reward** | new coins for the winning miner, halved every 210,000 blocks: 6.25 BTC from May 2020, 3.125 BTC since April 2024 |
| **fees** | inputs minus outputs; users bid them up when blocks are full |
| **longest chain** | if two blocks compete, miners build on the longest chain, so a payment is treated as final after about six more blocks, roughly an hour |
| **fork** | a lasting split into two incompatible chains, as when Bitcoin Cash broke away in 2017 over block size; holders got coins on both |
| **script** | a small language in transactions that makes payments programmable (multisignature, time locks) |

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>prev hash</code><small>links back</small></span>
    <span class="part part--2"><code>Merkle root</code><small>all transactions</small></span>
    <span class="part part--3"><code>time, target</code><small>difficulty</small></span>
    <span class="part part--4"><code>nonce</code><small>miners vary it</small></span>
  </div>
  <figcaption>A block header. Change any old transaction and its block's hash changes, breaking every link after it</figcaption>
</figure>

Hash chains and Merkle trees are covered in [Hash functions]({{ site.baseurl }}{% link _sec/05-05-hash-functions.md %}). The rest of this module and the next follow the book in looking past the mathematics: what goes wrong is usually wallets, incentives, contracts and the businesses around them.

## Wallets

There are no accounts: you own a coin by knowing the private key that can spend it. A **wallet** holds keys and shows the coins they control, and each kind fails differently:

| Wallet | Where the key lives | Typical loss |
|---|---|---|
| **brain wallet** | derived from a passphrase you remember | attackers hash guessable phrases and compare with every address on the public chain; weak ones were emptied within a day |
| **software (hot) wallet** | on your disk or phone, encrypted with a passphrase | malware, theft of the device, a forgotten passphrase |
| **hardware (cold) wallet** | a small HSM, often kept offline | the display and the host it trusts, tampered devices (see [Beyond the chip]({{ site.baseurl }}{% link _sec/18-08-beyond-the-chip.md %})) |
| **hosted (custodial) wallet** | the exchange holds the key; you have a login | the exchange's fraud, hack or collapse ([Channels & exchanges]({{ site.baseurl }}{% link _sec/20-07-channels-and-exchanges.md %})), and SIM swaps on your login ([Account takeover]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %})) |

A known holder is also a target for plain robbery: sole custody of a wallet is like keeping your savings in gold coins under the bed, and a hosted wallet doesn't help, since the robber just makes you log in.

*Update:* wallets now back up keys as a **seed phrase** of 12 or 24 words from which all keys are derived, so whoever photographs the words owns everything. Institutions spread signing across several keys (**multisignature**, see [Signing & blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})) or split one key with multiparty computation. Neither helps if the signers approve what a compromised screen shows them: that is how the Bybit theft of 2025 worked. Violent "wrench attacks" on known holders have grown too; in January 2025 a co-founder of the hardware-wallet maker Ledger was kidnapped in France for a crypto ransom.

## Miners

Mining moved from PCs to GPUs, FPGAs and then **ASICs** so much faster that nothing else can compete. Miners settle where electricity is cheap or where officials can be squared. The book puts mining's 2019 energy use at about 75 TWh, with CO2 emissions comparable to New Zealand's.

*Update:* China banned mining in 2021 and the United States became the largest mining country. Cambridge's estimates of Bitcoin's electricity use have since run above 100 TWh a year.

Miners pool their work to smooth out earnings, and a handful of pools find most blocks. Hash power can also be **rented**, which makes a **51% attack** affordable against a small chain: a majority of mining power can rewrite recent history and spend the same coins twice.

| Attack | What happened | Lesson |
|---|---|---|
| Ethereum Classic, January 2019 | over $1m double-spent with reorganisations dozens of blocks deep, on a coin worth over $500m | the price barely moved, so the attack paid |
| Ethereum Classic, August 2020 | in one attack about $192,000 of rented hash power stole about $5.6m | a thief who takes a little, not most of it, doesn't destroy the value of the loot |

Early commentators assumed any 51% attack would kill a currency's credibility. Reality was messier, so you have to reason about the **game**, not just the cryptography (see [Games]({{ site.baseurl }}{% link _sec/08-03-games.md %})).

*Update:* in **the Merge** (September 2022) Ethereum switched from proof of work to **proof of stake**, cutting its energy use by more than 99%. Validators lock up 32 ETH each; misbehaviour is punished by destroying part of the stake (**slashing**); a block is final once validators holding two-thirds of the stake vote for it, which takes about 13 minutes. Concentration moved from mining pools to a few large staking services.

## Smart contracts

Bitcoin's script is deliberately limited. **Ethereum** runs a Turing-complete virtual machine, usually programmed in **Solidity**, so a **smart contract** can hold money and move it by arbitrary rules. During the bubble it was sold as the base for autonomous organisations, machine-to-machine IoT deals and pay-per-use storage; the book links this to the "redecentralize" movement, which had good tools for sharing static content but none for decentralised transactions. By 2020 the main real use was **decentralised exchanges** (DEXs) that swap one token for another with no human in the loop.

### New incentive failures

Bitcoin's consensus is believed to be **incentive compatible**: miners do best by following the rules. That breaks when the transactions themselves carry value a block producer can grab by reordering them. Arbitrage bots **front-run** DEX trades: they see your pending order and pay higher fees (**gas** on Ethereum) to trade just ahead of it, in **priority gas auctions** that have run into hundreds of millions. They also profit from bugs in contracts, and the book warns that bots with enough money could in theory take over a market's governance and loot it.

*Update:* this value is now called **MEV** (maximal extractable value). A typical form is the **sandwich**: buy just before your trade and sell just after. Since the Merge most Ethereum blocks are assembled by specialised **builders** that bid for the right to order transactions, so the extraction is industrialised rather than gone.

### Bugs you can't patch

In 2016 **The DAO**, an investment fund written as a smart contract, raised over $150m from more than 10,000 investors. An attacker used a flaw to drain a large part of it:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Reentrancy. withdraw is called, checks that the balance covers x, and sends x to the caller. Sending runs the attacker's code, which calls withdraw again before the balance is set to zero, so the check passes again and again. The balance is set to zero only at the end.">
    <defs><marker id="dao-reenter-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 42H198" marker-end="url(#dao-reenter-head)" />
    <path class="edge" d="M380 42H408" marker-end="url(#dao-reenter-head)" />
    <path class="edge" d="M580 42H608" marker-end="url(#dao-reenter-head)" />
    <path class="edge" d="M495 64V128" marker-end="url(#dao-reenter-head)" />
    <path class="edge" d="M410 152H86V66" marker-end="url(#dao-reenter-head)" />
    <text class="edge-label" x="684" y="88">runs last</text>
    <text class="edge-label" x="548" y="100">calls back</text>
    <text class="edge-label" x="250" y="143">re-enters</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="44" rx="8" /><text x="86" y="42">withdraw(x)</text></g>
    <g class="node node--proc"><rect x="200" y="20" width="180" height="44" rx="8" /><text x="290" y="42">balance ≥ x ?</text></g>
    <g class="node node--call"><rect x="410" y="20" width="170" height="44" rx="8" /><text x="495" y="42">send x</text></g>
    <g class="node node--muted"><rect x="610" y="20" width="149" height="44" rx="8" /><text x="684" y="42">balance = 0</text></g>
    <g class="node node--call"><rect x="410" y="130" width="170" height="44" rx="8" /><text x="495" y="152">attacker code</text></g>
  </svg>
  <figcaption>Reentrancy: the contract paid out before updating its books. Update state first, then send</figcaption>
</figure>

After much argument, Ethereum's developers changed the software to move the money to a recovery account. That was a **hard fork**: those who refused it kept the old chain, now **Ethereum Classic**. A footnote in the book gives the purist view: if the contract *is* the code, the attacker only did what the code allowed, and nobody stole anything.

A Danish study shows the problems even without an attacker. The proposal was to handle benefits for parents caring for sick children with a smart contract, recording hashes of case documents on Ethereum so the rules would be applied promptly. It ran into:

- **insiders, hackers and mistakes**: local governments get hacked and pay ransoms like anyone else;
- **change**: who updates the contract when the law changes or a bug turns up, if the chain is immutable by design?
- **control**: the councils would not give up control of the process, which was the deal-breaker;
- **discretion**: real officials sometimes bend rules to get things done;
- **language**: programmers write more bugs in an unfamiliar language like Solidity than in one they know.

*Update:* **decentralised finance** (DeFi) grew into a large target. Recurring patterns:

| Pattern | Example |
|---|---|
| **flash loans**: borrow a fortune and repay it within one transaction, so manipulating a price feed costs no capital | many lending protocols drained through their price oracles |
| **bridges** between chains hold huge pools guarded by a few keys | Ronin (2022, about $620m): attackers got five of the nine validator keys |
| **frozen funds** | a 2017 bug in a shared Parity wallet library let a user disable it, freezing over 500,000 ETH for good |
| **admin keys** | many "trustless" contracts keep upgrade keys so humans can step in: prudent engineering, but it undercuts the claim |

> **Note:** a smart contract is an API that holds money, faces anonymous callers and can't easily be patched. Everything the HSM API attacks earlier in this section taught applies, with less room to recover.

> **Key idea:** Bitcoin's cryptography is sound, but the money is lost at the edges: weak wallet keys, miners and builders who profit by bending the order of history, and contracts that can't be patched. Analyse the incentives and the code, not just the hash function.
