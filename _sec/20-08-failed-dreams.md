---
title: "Failed dreams"
order: 8
level: crypto-engineering
summary: "Why putting elections on a blockchain doesn't work: two real deployments, how elections are actually stolen, and what election security relies on instead."
topics: ["e-voting", "blockchain voting", "election security", "audits"]
takeaways:
  - "Anonymous, provably accurate elections are a thirty-year goal, and the blockchain version failed in Moscow and with Voatz."
  - "In both, the blockchain played no part in the attacks: keys were breakable, or the phone and server could change votes."
  - "Elections are stolen through rules, voter rolls, campaigns, coercion and the voter's device, none of which a ledger touches."
  - "A voter must trust the count without being able to prove how they voted, so a public linkable record pulls the wrong way."
  - "What works is paper ballots, risk-limiting audits, end-to-end verifiable systems and public scrutiny of internet voting."
---

## An old hope with a new label

Cryptographers have worked for over thirty years on electronic elections that are both **anonymous** and **provably accurate**: blind signatures that separate who voted from what they voted ([Signing & blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})), mix networks that shuffle ballots, encryption that lets you add up votes without opening any of them. During the 2017–18 boom a new version appeared: since a blockchain is supposedly immutable and programmable, put the election on it. The book recalls that "solving world peace by putting elections on the blockchain" became a stock student project.

## Two deployments

| Where | What was built | What went wrong |
|---|---|---|
| **Moscow**, three districts of the city council election (2019; the book says 2018) | vote tallying linked to an Ethereum-based blockchain | a researcher showed the encryption keys were short enough to break in minutes; two crypto flaws were patched just before polling, which broke the link between the tally and the blockchain, and the blockchain disappeared soon after the vote |
| **West Virginia**, 2018 | the first US state to let some voters (overseas and military) vote by phone app, Voatz, which advertised a blockchain | an MIT team reverse-engineered the app and found that an attacker on the phone or the server could see, change or block votes. The blockchain played no part in any of the attacks, and an attacker could even produce a falsified paper trail, defeating the audit the blockchain was supposed to support |

*Update:* West Virginia dropped Voatz in 2020 after the MIT report. Russia has kept using online voting it describes as blockchain-based, including in the 2021 national parliamentary election, where Moscow's delayed online results overturned several opposition leads in ways outsiders could not verify.

## How elections are really stolen

The book argues that this idea makes an experienced security engineer despair, because it doesn't touch the way elections are actually stolen. Those in power change the rules and subvert every layer of the process:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="An election as a pipeline of five stages: rules, registration, campaign, casting and counting. Attacks hit every stage. A blockchain can only help with storing the count, the last stage.">
    <defs><marker id="voting-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 40H155" marker-end="url(#voting-head)" />
    <path class="edge" d="M293 40H311" marker-end="url(#voting-head)" />
    <path class="edge" d="M449 40H467" marker-end="url(#voting-head)" />
    <path class="edge" d="M605 40H623" marker-end="url(#voting-head)" />
    <path class="edge" d="M692 104V64" stroke-dasharray="5 4" marker-end="url(#voting-head)" />
    <text class="edge-label" x="620" y="88">only here</text>
    <g class="node node--call"><rect x="1" y="18" width="136" height="44" rx="8" /><text x="69" y="40">rules</text></g>
    <g class="node node--call"><rect x="157" y="18" width="136" height="44" rx="8" /><text x="225" y="40">registration</text></g>
    <g class="node node--call"><rect x="313" y="18" width="136" height="44" rx="8" /><text x="381" y="40">campaign</text></g>
    <g class="node node--call"><rect x="469" y="18" width="136" height="44" rx="8" /><text x="537" y="40">casting</text></g>
    <g class="node node--call"><rect x="625" y="18" width="134" height="44" rx="8" /><text x="692" y="40">counting</text></g>
    <g class="node node--muted"><rect x="625" y="106" width="134" height="40" rx="8" /><text x="692" y="126">blockchain</text></g>
  </svg>
  <figcaption>Every stage can be attacked; a ledger can only protect records after they are counted</figcaption>
</figure>

| How elections are stolen | Does a blockchain help? |
|---|---|
| redrawing districts, changing the rules, disqualifying candidates | no |
| purging voter rolls, making registration hard | no |
| illegal campaign funding, targeted ads, media censorship | no |
| intimidation and vote buying | no; worse, if a voter can prove how they voted, a buyer or a bully can demand the proof |
| malware on the voter's phone or PC | no: it changes the vote before it is ever signed |
| a crooked insider or a hacked server | no: garbage goes in, and is then recorded immutably |
| altering stored results afterwards | partly, but paper ballots kept under observation already do this |

The core conflict is old: a voter must be able to trust the count without being able to **prove** to anyone else how they voted. A public, permanent, linkable record pulls the wrong way.

## What works instead

*Update:* the expert consensus has hardened since 2020 around a few practices, none of them needing a blockchain:

- **paper ballots** marked by the voter, as the record of truth (the US National Academies' 2018 report recommended them and advised against internet voting, blockchains included);
- **risk-limiting audits**: hand-count a random sample of ballots, enlarging it until the sample statistically confirms or overturns the reported winner;
- **end-to-end verifiable** systems, where each voter can check their encrypted ballot was counted and anyone can check the tally, without revealing votes. Microsoft's open-source ElectionGuard has been piloted in small US elections since 2020;
- **public scrutiny of internet voting** where countries use it: Estonia has voted online since 2005 without a blockchain and still draws criticism; Switzerland suspended online voting in 2019 after researchers found flaws in its cryptographic proofs during a public test, and restarted it in a few cantons in 2023 with a redesigned system.

The general test applies to every crypto dream: does the mechanism address the way the system is **actually** attacked? Mathematics can make one link of a process tamper-evident; it can't make the people who control the other links honest.

> **Key idea:** a blockchain secures only the stored record, while elections are stolen through the rules, the rolls, the campaign, coercion and the voter's device. Paper ballots plus statistical audits defend the real attack surface; a ledger does not.
