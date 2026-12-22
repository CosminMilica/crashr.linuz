---
title: "Ballot machines"
order: 7
level: new-directions
summary: "From open outcry to the secret ballot, then lever machines, punched cards and hanging chads, DRE touch screens and their failures, and optical scan with paper: how each wave of voting technology met a new attack."
topics: ["voting machines", "DRE", "optical scan", "paper ballots"]
takeaways:
  - "Each voting technology fixed the last abuse and created a new one, from the secret ballot to lever machines to touch screens."
  - "With a lever machine or DRE, the code or technician is the result; DREs with no audit trail failed review after review."
  - "California's 2007 review found every DRE had exploitable flaws and withdrew certification."
  - "Optical scan with a paper ballot lets you hand recount, which is why paper won."
  - "A ballot-marking device must print the same thing in text and barcode that the voter checks, or a hacked machine can lie."
---

## Attack and defence, for centuries

Elections are one of the oldest arms races between attack and defence. Small groups decide by consensus; scaling to cities and nations needs mechanisms such as separation of powers, constituencies, term limits and, in Greece and Rome, choosing officials by lot. At each stage, those in power tried to bend the system. Early elections had no privacy: in Rome voters physically queued behind the man they backed, and shouted-out public votes survived in places until the 1800s, which made bribery and intimidation easy. Britain's reforms gradually extended the vote and brought in the **secret ballot** in 1872; in the US the story was more about race, with literacy tests and other laws used to keep black citizens from voting. Women could vote in both countries only after the First World War.

Voting-machine history repeats one pattern: a technology fixes one abuse and creates another.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="Timeline of voting technology and the attack that beat each. Open outcry: bribery and intimidation. Paper ballot with secret voting: stuffed boxes and invented counts. Lever machines: technicians who control the mechanism. Punched cards: hanging chads in 2000. DRE touch screens: no audit trail, insecure software. Optical scan with paper: ballot-marking devices and software bugs, answered by audits.">
    <defs><marker id="bm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 36H134" marker-end="url(#bm-head)" />
    <path class="edge" d="M256 36H268" marker-end="url(#bm-head)" />
    <path class="edge" d="M390 36H402" marker-end="url(#bm-head)" />
    <path class="edge" d="M524 36H536" marker-end="url(#bm-head)" />
    <path class="edge" d="M658 36H670" marker-end="url(#bm-head)" />
    <g class="node node--muted"><rect x="2" y="14" width="120" height="44" rx="8" /><text x="62" y="36">outcry</text></g>
    <g class="node node--muted"><rect x="136" y="14" width="120" height="44" rx="8" /><text x="196" y="36">paper</text></g>
    <g class="node node--muted"><rect x="270" y="14" width="120" height="44" rx="8" /><text x="330" y="36">levers</text></g>
    <g class="node node--muted"><rect x="404" y="14" width="120" height="44" rx="8" /><text x="464" y="36">punch cards</text></g>
    <g class="node node--call"><rect x="538" y="14" width="120" height="44" rx="8" /><text x="598" y="36">DRE</text></g>
    <g class="node node--ok"><rect x="672" y="14" width="86" height="44" rx="8" /><text x="715" y="36">scan</text></g>
    <text class="edge-label" x="62" y="90">bribery</text>
    <text class="edge-label" x="196" y="90">stuffing</text>
    <text class="edge-label" x="330" y="90">technicians</text>
    <text class="edge-label" x="464" y="90">chads</text>
    <text class="edge-label" x="598" y="90">no trail</text>
    <text class="edge-label" x="715" y="90">bugs, BMDs</text>
    <text class="edge-label" x="62" y="140">before 1800s</text>
    <text class="edge-label" x="196" y="140">1872</text>
    <text class="edge-label" x="330" y="140">late 1800s</text>
    <text class="edge-label" x="464" y="140">2000</text>
    <text class="edge-label" x="598" y="140">2000s</text>
    <text class="edge-label" x="715" y="140">today</text>
  </svg>
  <figcaption>Top row: the technology. Below it: the attack or failure that beat it, and roughly when</figcaption>
</figure>

## Lever machines

From the late 1800s, US inventors fought machine politics. Tammany Hall's Boss Tweed stuffed ballot boxes or simply made up results. The answers ranged from transparent boxes to **lever machines** that advanced a mechanical counter. Crooked officials adapted: in Louisiana the Long brothers defeated the seals and set the count. The deeper lesson was that the technicians who maintain and program the machines control the result. A lever machine has only about 100 bits of programmability in pins and linkages that nobody else understands, and wear and tear covers tampering: knock a few teeth off a gearwheel and a candidate is undercounted.

## Punch cards and hanging chads

A vote punched as a hole in a card is both human-readable and quickly machine-countable, and anonymous once in the box. In the 2000 US presidential election Florida decided the race, and Florida used punched cards. The recount turned on **chads**, the bits of cardboard a voter pushes out: was a "hanging" chad, still attached, a vote? What about a dimple? Counting machines rejected over 100,000 ballots, while the margin was 537. The Supreme Court halted the recount. In 2002, Congress passed the **Help America Vote Act**, allocating about $3.8 billion for new equipment.

A gold rush followed, which alarmed security engineers, who saw the danger in replacing mechanical and paper systems with electronics too quickly. A 1988 US standards-agency report had already spelled out most of what could go wrong.

## DREs: the touch screen takes over

**Direct recording electronic (DRE)** machines show the choices on a screen and record the voter's input. They are the descendants of the lever machine, with the same problem: the code is the technician. Their record of failure:

| Problem | What happened |
|---|---|
| **vote flipping** | studies found roughly a quarter of DRE votes had at least one error against voter intent, and a third of voters missed wrong votes on the review screen. In Sarasota, Florida, in 2006, many votes in one race went missing; it was unclear whether the cause was bad usability or technology |
| **leaked source code** | in 2003 the leading supplier Diebold left its code on a public web site. Researchers found the system was far below normal security standards: voters could vote repeatedly, insiders could identify voters, outsiders could break in. Its chief executive had also pledged to help deliver Ohio's electoral votes to one candidate, which caused uproar |
| **no audit trail** | some DREs kept nothing but an internal memory; an auditor could only ask the machine to print the same result again. A cartridge that records every voter action may break secrecy |
| **state reviews** | in 2007 California had a large team of computer scientists evaluate its systems: every DRE had flaws leading directly to exploitable vulnerabilities, and the state withdrew certification of the machines from Diebold, Hart and Sequoia (and one from ES&S). Florida and Ohio reviews found the same: unencrypted data, badly used cryptography (keys stored beside ciphertext), buffer overflows, SQL injection, forgeable logs, back doors |
| **radio emissions** | in the Netherlands, activists showed an observer outside a polling station could tell which party was chosen on Nedap machines by picking up their emissions ([Tempest]({{ site.baseurl }}{% link _sec/19-02-tempest.md %})); a court decertified the machines |

The remedy security researchers pushed was a **voter-verifiable audit trail**: for example a paper roll behind a window that the voter checks before casting, an idea put forward in 1992. Netherlands and many US states eventually left paperless DREs altogether.

## Optical scan: paper wins

An **optical-scan** machine reads a ballot that the voter has filled in with a pen or a marking device, which then goes into a box. The scanners descend from the machines that mark school tests. California could decertify so boldly in part because perhaps three-quarters of its voters in 2004 already used paper or optical-scan ballots. If you go back to paper ballots, a hand recount is possible when a result is challenged, and most US counties had moved this way by 2006.

*Update:* by the 2020 US election, nearly all American voters used a system that leaves a paper record, and paperless DREs had almost vanished. It is easy to over-read this, though. Things still go wrong:

- **Ballot-marking devices (BMDs).** Hundreds of counties have voters choose on a touch screen, which prints a ballot to check and drop in the box. If the card holds both text and a barcode, a hacked machine can print text that says one candidate and a barcode that says another, so what the voter inspects must be what is counted. In 2022 the US cyber agency CISA published an advisory on vulnerabilities in one widely used machine's software, noting it had seen no evidence they had been used in any election. Hand-marked paper ballots remain the gold standard in the UK; in the US the vendors of BMDs have enlisted disability campaigners to help sell the machines, even though accessibility needs are real.
- **Counting is software too.** The software that counts scans can have bugs or be malicious, so the paper must be usable for a check (see [Software independence]({{ site.baseurl }}{% link _sec/25-08-trust-the-paper.md %})).

### The UK experiment

The UK never adopted voting machines. Its postal and other absentee voting, expanded under the Blair government, was criticised because party workers could pressure voters into postal ballots and then collect and fill them in. In the 2007 local elections, electronic-voting pilots ran in eleven areas. In Bedford, observers saw slower counting than on paper, a high error rate in the optical-scan software, ballots sent to multiple adjudicators with no clear record of whose decision counted, and a ballot printing run in "the wrong shade of black". The returning officer accepted a letter of assurance written on the spot by the vendor. The Open Rights Group, which supplied observers, could not express confidence in the results, and the UK has stayed with hand-marked, hand-counted paper. UK abuses happen in registration, postal voting and campaign finance, so fixing computers would not be enough.

> **Key idea:** each voting technology fixed the last one's abuse and brought a new one, and every machine that hides its record in code hands the result to whoever controls the code. Voter-checked paper, counted by machine and checkable by hand, is the base all later defences build on.
