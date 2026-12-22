---
title: "Trust the paper"
order: 8
level: new-directions
summary: "Software independence, risk-limiting audits, cryptographic end-to-end verification and its limits, and why election systems are close to a pathological case for engineering: fixed dates, lost know-how, ageing machines, registration fights, ad auctions and the loser as customer."
topics: ["software independence", "risk-limiting audit", "end-to-end verifiable", "election security"]
takeaways:
  - "Software independence: an undetected software error must not be able to cause an undetectable change in the outcome."
  - "A risk-limiting audit hand-counts a random sample of paper ballots and widens it as the race gets closer."
  - "Cryptographic tallies such as ElectionGuard add up encrypted votes, but the voting interface and registration stay open."
  - "Electronic elections are hard: the date cannot move, know-how leaves, and patching is risky."
  - "The election's real customer is the loser, who must accept the result."
---

## Software independence

Counting software will be buggy, and may be malicious. So the right goal is **software independence**: an undetected change or error in the voting software must not be able to cause an undetectable change or error in the outcome. In practice that means the voter's own paper record exists and can be checked, and a manual count is a real fallback.

A full hand recount is slow, though. In the UK's Bedford pilot, candidates guessed a recount would give the same winner with a different majority, and did not want another twenty hours of counting. The practical answer is the **risk-limiting audit (RLA)**.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Risk-limiting audit flow. The machines report a winner. Auditors draw ballots at random and count them by hand. If the sample confirms the reported winner with the required confidence, the audit stops. If not, the sample is enlarged and counted again, up to a full hand count whose result stands.">
    <defs><marker id="rla-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M186 46H210" marker-end="url(#rla-head)" />
    <path class="edge" d="M376 46H400" marker-end="url(#rla-head)" />
    <path class="edge" d="M566 46H590" marker-end="url(#rla-head)" />
    <path class="edge" d="M640 68V100H470V128" marker-end="url(#rla-head)" />
    <path class="edge" d="M700 68V128" marker-end="url(#rla-head)" />
    <path class="edge" d="M250 152H212V70" marker-end="url(#rla-head)" />
    <text class="edge-label" x="560" y="92">no</text>
    <text class="edge-label" x="724" y="104">yes</text>
    <text class="edge-label" x="120" y="150">count again</text>
    <g class="node node--muted"><rect x="4" y="24" width="182" height="44" rx="8" /><text x="95" y="46">machine result</text></g>
    <g class="node node--proc"><rect x="212" y="24" width="164" height="44" rx="8" /><text x="294" y="46">random ballots</text></g>
    <g class="node node--proc"><rect x="402" y="24" width="164" height="44" rx="8" /><text x="484" y="46">hand count</text></g>
    <g class="node node--call"><rect x="592" y="24" width="166" height="44" rx="8" /><text x="675" y="46">confirmed?</text></g>
    <g class="node node--call"><rect x="250" y="130" width="300" height="44" rx="8" /><text x="400" y="152">bigger sample, or full count</text></g>
    <g class="node node--ok"><rect x="642" y="130" width="116" height="44" rx="8" /><text x="700" y="152">stop</text></g>
  </svg>
  <figcaption>A close race needs a large sample; a wide margin needs only a few ballots, so the work scales with the risk</figcaption>
</figure>

The idea: take a random sample of paper ballots, count it by hand, and compare it with the reported result. If the sample statistically confirms the winner to a chosen confidence, stop. If the race is close or discrepancies appear, enlarge the sample, up to a full hand count whose result then stands. It needs a few practical things: ballots kept in bundles or batches tied to each box, so "let's hand-count boxes 17, 37 and 169" is a quick task, and a random choice that observers can watch. The Bush v Gore fight in 2000 already included a quarrel over partial versus statewide recounts.

*Update:* RLAs have spread since 2020. Georgia ran a full statewide hand count of its paper ballots in November 2020 as a risk-limiting audit, and several other states in 2020 and later required or piloted RLAs. Even so, it is far from universal, and rules differ widely from state to state. The same research community also recommends **hand-marked paper ballots** and **voter-verifiable paper** as the base ([Failed dreams]({{ site.baseurl }}{% link _sec/20-08-failed-dreams.md %}) shows why blockchains do not replace this).

## Cryptographic verification

Cryptographers have studied elections since the early 1980s. David Chaum proposed digital ballot tokens made with the same blind-signature ideas as digital cash ([Signing & blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})). The hard requirement is **receipt-freeness**: the voter can check their vote was counted, but cannot prove to a buyer or a bully how they voted.

Modern designs, such as the free **ElectionGuard** from Microsoft Research, encrypt each ballot with a *homomorphic* scheme (ElGamal), where multiplying two encrypted votes has the effect of adding two plaintext votes. Tallies can then be added up without decrypting any single ballot, with extra proofs that every ballot is well formed and the result is decrypted honestly. This gives a software-independent count. It was piloted in 2020 in a Wisconsin election.

The label **end-to-end verifiable** overstates it, however. The cryptography covers only the tally:

| Still open | Why |
|---|---|
| **the voting interface** | a hacked ballot-marking device or scanner can show one thing and encrypt another; there is no trusted user interface (compare signing devices in [Beyond the chip]({{ site.baseurl }}{% link _sec/18-08-beyond-the-chip.md %})) |
| **registration, pollbooks, aggregation, announcements** | attacks outside the tally |
| **voting by phone app** | adds vote-buying, coercion and phone malware, as with postal ballots; an evaluation of one US app found dozens of problems |
| **audit still needed** | encryption does not remove the need to check against paper |

## Why electronic elections are hard

The book calls the computer systems that register voters, record votes and tally them "almost a pathological case" for engineering:

- **The date cannot move.** Ready or not, the software must run on election day.
- **Requirements differ by place and drift over time.**
- **Know-how leaves** in the long gap between elections.
- **Patching is risky.** Updates fix flaws but can break security: one Windows update made a voting machine highlight the previous voter's choice for the next voter. And most US machines are no longer made, so where do updates come from and who tests them?
- **Stress** raises error rates on the day.

Then there is politics. The "customer" for an election is the **loser**, who must accept the result. Nobody is the designer who makes laws, machines and processes line up along the whole electoral cycle: the incumbent typically changes the laws, buys the machines and takes whatever advantage the local culture will tolerate. And winners rarely want an investigation of what went wrong, as seen in both the US and UK in 2016.

### The pipeline is long

A secure count is one link. The book lists other attacks (see also [Votes & doctrine]({{ site.baseurl }}{% link _sec/23-08-votes-and-doctrine.md %}) for influence operations and the stages before and after the vote):

| Stage | Examples from the book |
|---|---|
| **registration** | re-issuing ID cards in a way that makes them hard to get for groups less likely to back the ruler; in 2000 more Florida voters lost their vote to registration abuses than to disputed chads; India's 2019 citizenship law, which critics said disenfranchised many Muslims |
| **access** | making it harder to vote if you have no car or no computer; ballots so complex they disenfranchise the less educated; in 2020, Georgia was ordered to replace its systems and the new ones failed at capacity in the June primary |
| **suppression and force** | censoring opposition websites, denial of service, bogus charges, even kidnapping; Belarus 2020, where the president claimed over 80% against exit polls that suggested otherwise, and Mali, where a coup followed allegations of a stolen election |
| **campaign** | social media: ad auctions favour ads that get clicked and shared, so inflammatory ads are cheaper (see [Incentives]({{ site.baseurl }}{% link _sec/08-01-incentives.md %})); Russian troll farms and the hack of a campaign chair's mail in 2016 |
| **money** | campaign-finance limits that are weakly enforced: in Brexit both Leave campaigns overspent and paid only the £20,000 maximum fine |

The book's opinion, which is political, is that banning *all* paid political advertising on large platforms, as many European countries already do on TV, would limit targeted ads that fragment discourse. Others disagree, and India's 2019 ban on Facebook ads shows it is no cure-all.

## Since 2020

*Update:* several developments, stated neutrally:

- **The 2020 US election and its aftermath.** Paper records, audits and recounts, including Georgia's hand count, confirmed the reported results, and the federal election-security agency called it the most secure in American history. The claims of fraud brought dozens of lawsuits that failed. In 2023 Dominion Voting Systems settled its defamation suit against Fox for about $787 million, after Fox had aired claims about Dominion's machines that were not proven. The episode shows the book's point: a count can be sound while confidence in it is still attacked.
- **Internet voting.** Estonia has voted online since 2005; in its 2023 parliamentary election about half of the votes were cast online. Switzerland suspended online voting in 2019 after flaws were found in a public test, and in 2023 allowed limited trials again in a few cantons with a redesigned system. Experts outside these countries mostly still advise against it for high-stakes elections.
- **India.** India uses electronic voting machines with a printed paper slip shown to the voter (VVPAT). In 2024 its Supreme Court rejected petitions for a return to paper ballots or for counting every slip, while ordering extra checks, such as letting candidates request a check of the machines' memory by engineers after the count. Critics and defenders keep arguing about what proportion of slips should be matched.

> **Note:** machines and law may differ by state or country. The engineering point is general: choose the design where a failure of software shows up in paper that people can check.

> **Key idea:** assume the software is wrong and make sure the paper can prove it: voter-checked ballots, random hand audits sized by the margin. Everything else, from cryptographic tallies to apps, adds to that base but cannot replace it, and no mechanism replaces a political consensus that the loser accepts.
