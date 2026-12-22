---
title: "Risk register"
order: 1
level: secure-development
summary: "Why there is no secret sauce, how a risk register and annual loss expectancy rank what to protect, where the numbers are guesswork, and how insurance, regulation and fashion bend the result."
topics: ["risk register", "ALE", "cyber insurance", "NIS2"]
takeaways:
  - "There is no silver bullet: secure development is thousands of small things, and fashions pass."
  - "A risk register scores seriousness times probability (1 to 25) and gives every risk a named senior owner."
  - "Annual loss expectancy is loss per incident times incidents per year; the boring frequent loss often outweighs the rare huge one."
  - "Mark which numbers come from data, which from guesses and which from office politics."
  - "NIS2, DORA and NIST CSF 2.0 make you have a risk method and show it; none of them gives you one."
---

## No silver bullet

If you must build or run a system with security requirements, you want a method. The book's opening point is that there is no secret sauce. Fred Brooks said it in the 1960s after leading the IBM S/360 operating system project: *there is no silver bullet*. Every few years a fashion (the Orange Book, then the firewall, PKI, blockchains, agile) is sold as the answer. Managing secure development is "fox knowledge": thousands of small things, not one big one.

Two points frame the rest of the section:

- **Safety and security are entangled.** Both are emergent properties that must be baked in from the start, both ask what can go wrong, by accident or through malice. Accidents expose systems to attack, and attacks make systems unsafe. This is why the section borrows heavily from safety engineering (see [The framework]({{ site.baseurl }}{% link _sec/01-02-framework.md %}) for policy, mechanism, assurance and incentives).
- **Two questions, always.** *Are we building the right system?* (validation) and *are we building it right?* (verification).

## The risk register

Priorities come first: how much to spend on protection against what. The common tool is the **risk register**:

1. List the things that could go wrong.
2. Score each for **seriousness** and **probability**, 1 to 5. Multiply: a score from 1 to 25.
3. Write down the mitigations, then argue in a risk committee about how well each one works. Re-score.
4. Rank the list and give every risk a named senior **owner**.

A university example: losing research contract income in a downturn scores 5 (it is 20% of income) times 4 (downturns are frequent) = 20. A rule that contract money may only pay for contract staff, not tenured posts, brings it down to 16.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 310" role="img" aria-label="A five by five risk matrix. Rows are seriousness from 5 at the top to 1 at the bottom, columns are probability from 1 to 5. Each cell shows the product. Cells from 15 to 25 are amber, 5 to 12 grey, 1 to 4 green. A highlighted cell at seriousness 5, probability 4 scores 20 and is labelled loss of contract income. After mitigation the risk moves to seriousness 4, probability 4, scoring 16.">
        <text class="edge-label" x="110" y="16">seriousness</text>
    <text class="edge-label" x="62" y="56">5</text><text class="edge-label" x="62" y="100">4</text><text class="edge-label" x="62" y="144">3</text><text class="edge-label" x="62" y="188">2</text><text class="edge-label" x="62" y="232">1</text>
    <text class="edge-label" x="110" y="268">1</text><text class="edge-label" x="174" y="268">2</text><text class="edge-label" x="238" y="268">3</text><text class="edge-label" x="302" y="268">4</text><text class="edge-label" x="366" y="268">5</text>
    <text class="edge-label" x="240" y="296">probability</text>
    <g class="node node--muted"><rect x="80" y="34" width="60" height="40" rx="6" /><text x="110.0" y="54.0">5</text></g>
    <g class="node node--call"><rect x="144" y="34" width="60" height="40" rx="6" /><text x="174.0" y="54.0">10</text></g>
    <g class="node node--call"><rect x="208" y="34" width="60" height="40" rx="6" /><text x="238.0" y="54.0">15</text></g>
    <g class="node node--proc"><rect x="272" y="34" width="60" height="40" rx="6" /><text x="302.0" y="54.0">20</text></g>
    <g class="node node--call"><rect x="336" y="34" width="60" height="40" rx="6" /><text x="366.0" y="54.0">25</text></g>
    <g class="node node--ok"><rect x="80" y="78" width="60" height="40" rx="6" /><text x="110.0" y="98.0">4</text></g>
    <g class="node node--muted"><rect x="144" y="78" width="60" height="40" rx="6" /><text x="174.0" y="98.0">8</text></g>
    <g class="node node--call"><rect x="208" y="78" width="60" height="40" rx="6" /><text x="238.0" y="98.0">12</text></g>
    <g class="node node--proc"><rect x="272" y="78" width="60" height="40" rx="6" /><text x="302.0" y="98.0">16</text></g>
    <g class="node node--call"><rect x="336" y="78" width="60" height="40" rx="6" /><text x="366.0" y="98.0">20</text></g>
    <g class="node node--ok"><rect x="80" y="122" width="60" height="40" rx="6" /><text x="110.0" y="142.0">3</text></g>
    <g class="node node--muted"><rect x="144" y="122" width="60" height="40" rx="6" /><text x="174.0" y="142.0">6</text></g>
    <g class="node node--muted"><rect x="208" y="122" width="60" height="40" rx="6" /><text x="238.0" y="142.0">9</text></g>
    <g class="node node--call"><rect x="272" y="122" width="60" height="40" rx="6" /><text x="302.0" y="142.0">12</text></g>
    <g class="node node--call"><rect x="336" y="122" width="60" height="40" rx="6" /><text x="366.0" y="142.0">15</text></g>
    <g class="node node--ok"><rect x="80" y="166" width="60" height="40" rx="6" /><text x="110.0" y="186.0">2</text></g>
    <g class="node node--ok"><rect x="144" y="166" width="60" height="40" rx="6" /><text x="174.0" y="186.0">4</text></g>
    <g class="node node--muted"><rect x="208" y="166" width="60" height="40" rx="6" /><text x="238.0" y="186.0">6</text></g>
    <g class="node node--muted"><rect x="272" y="166" width="60" height="40" rx="6" /><text x="302.0" y="186.0">8</text></g>
    <g class="node node--call"><rect x="336" y="166" width="60" height="40" rx="6" /><text x="366.0" y="186.0">10</text></g>
    <g class="node node--ok"><rect x="80" y="210" width="60" height="40" rx="6" /><text x="110.0" y="230.0">1</text></g>
    <g class="node node--ok"><rect x="144" y="210" width="60" height="40" rx="6" /><text x="174.0" y="230.0">2</text></g>
    <g class="node node--ok"><rect x="208" y="210" width="60" height="40" rx="6" /><text x="238.0" y="230.0">3</text></g>
    <g class="node node--ok"><rect x="272" y="210" width="60" height="40" rx="6" /><text x="302.0" y="230.0">4</text></g>
    <g class="node node--muted"><rect x="336" y="210" width="60" height="40" rx="6" /><text x="366.0" y="230.0">5</text></g>
    <g class="node node--proc"><rect x="432" y="34" width="326" height="44" rx="8" /><text x="595" y="56">blue 20: income may fall</text></g>
    <g class="node node--proc"><rect x="432" y="78" width="326" height="44" rx="8" /><text x="595" y="100">blue 16: after hiring rule</text></g>
    <g class="node node--call"><rect x="432" y="150" width="326" height="40" rx="8" /><text x="595" y="170">15-25 top of the register</text></g>
    <g class="node node--muted"><rect x="432" y="196" width="326" height="40" rx="8" /><text x="595" y="216">5-12 mitigate, own, watch</text></g>
    <g class="node node--ok"><rect x="432" y="242" width="326" height="40" rx="8" /><text x="595" y="262">1-4 accept</text></g>
  </svg>
  <figcaption>A 5 by 5 register: the product ranks risks, mitigation moves them down the grid</figcaption>
</figure>

National risk registers work the same way, with severity measured in lives. The UK register put pandemic influenza at the top in 2017, yet the book argues most of the resilience budget went on terrorism, partly because the security agencies dominated the National Security Council and talked up scarier threats to justify their budgets. The lesson: **a register is only as honest as the politics around it.**

## Annual loss expectancy

Where you have data, you can be quantitative. The **annual loss expectancy (ALE)** of a scenario is the loss per incident times the incidents expected per year. A bank's table might look like this (figures from the book's illustration):

| Loss | Per incident | Incidents / year | ALE |
|---|---|---|---|
| SWIFT fraud | $50,000,000 | 0.005 | $250,000 |
| ATM fraud, large | $250,000 | 0.2 | $100,000 |
| ATM fraud, small | $20,000 | 0.5 | $10,000 |
| Teller theft | $3,240 | 200 | $648,000 |

Note the last row: the boring, frequent loss is the biggest, and it is also the one with solid data. The rare, huge loss (SWIFT, see [SWIFT and wires]({{ site.baseurl }}{% link _sec/12-04-swift.md %})) is mostly a guess. Rows for rare events can be sanity-checked against insurance quotes.

> **Note:** ALE tables for rare threats tend to be iterative guesswork: list every threat, attach notional probabilities, add up, then tweak the total to fit the budget the CISO says is politically possible. Always mark which numbers come from data, which from guesses and which from office politics. People also misjudge rare, dreadful risks systematically (see [Mental shortcuts]({{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %})).

## Product risks and regulation

For **products** (cars, aircraft, medical devices, railway signals) each sector's rules grew out of its own accidents and lobbying. The software must follow approved development procedures, specific analyses (the next modules) and specific tests. The book argues the EU has become the world's safety regulator because it is the biggest market and it is easier to build one product to the strictest rule.

Regulation now reaches ordinary IT too. *Update:* the EU's **NIS2 directive** (member states had to transpose it by October 2024) obliges many more sectors than its predecessor to run risk management and report significant incidents, and puts duties on management. **DORA** (applies since January 2025) does something similar for financial firms and their ICT suppliers. The US **NIST Cybersecurity Framework 2.0** (February 2024) added a sixth function, **Govern**, to Identify, Protect, Detect, Respond and Recover: risk decisions are a leadership job, not only a technical one. None of these gives you a method for scoring risk; they make you have one and show it.

## Insurance and fashion

**Insurance** transfers the large, unlikely risks, but it is a weak signal of true risk. The book notes that since about 2017 a flood of new cyber insurers squeezed margins, so customers refused intrusive questionnaires and the insurers' ability to assess risk shrank. They also fear **correlated** losses (one flaw hits thousands of clients at once), so such risks are excluded or expensive. *Update:* ransomware losses from about 2020 pushed premiums up sharply, and insurers responded by demanding baseline controls such as multi-factor authentication and tested backups before they would quote. Cyber cover is now one more lever for pushing controls onto customers, but it prices risk crudely.

Much corporate risk behaviour protects **executives** rather than shareholders. Professional negligence is judged against what a reasonably competent peer would do, so the safe move is to follow the herd. Hence the fashion cycle (hackers, viruses, firewalls, PKI, blockchains): spending follows what is discussed in the boardroom. The security professional's job is to keep a level head and find the real threats.

> **Key idea:** a risk register or ALE table is a tool for arguing about priorities, not a measurement: score seriousness and probability, give every risk an owner, and keep track of which numbers are data, which are guesses and which are politics.
