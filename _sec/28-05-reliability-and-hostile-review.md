---
title: "Growth & review"
order: 5
level: assurance
summary: "How reliability grows with testing (fast for one bug, only linearly for big systems), why attackers have the arithmetic on their side, and why only hostile review, paid or honour-driven, tells you anything."
topics: ["reliability growth", "MTBF", "hostile review", "bug bounty"]
takeaways:
  - "Random testing finds one bug fast, but in large systems failure falls like k over t, so reliability grows only linearly."
  - "To reach an MTBF of a million hours you must test for about a million hours."
  - "Attackers win the arithmetic: they need one bug, the defender must find them all, and correlated classes fall together."
  - "Hostile review works best when reviewers hope the system fails, motivated by honour or money."
  - "A bounty is useless if the vendor does not fix what is reported; fuzzing and AI speed up both sides."
---

Earlier in this section we looked at evaluation schemes that say a product was checked once. Dependability is now a property over the whole life of a product, so we need ways to measure it as it changes. Two things matter: **reliability growth** (systems get better as bugs are found and fixed) and **vulnerability disclosure** (bugs are found, and may or may not be fixed). This module covers growth and review; the next one covers openness and process.

## One bug versus many bugs

Hunting **one bug** by random testing is easy to model. If a bug is triggered by a fraction of the inputs, the chance it is still hidden after *t* random tests falls like e<sup>&minus;Et</sup>: exponentially. The first bug in a system, or the last, is found quickly.

Large systems behave differently. Many studies, starting with the bug history of IBM mainframe operating systems, found that the chance that test number *t* fails is about **k/t**, not e<sup>&minus;Et</sup>. The curve is far flatter:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 330" role="img" aria-label="A schematic chart of failure rate against testing time. Both curves start at the same high failure rate. The amber curve, one dominant bug, falls exponentially and is near zero after a short time. The blue curve, a large system with many independent bugs, falls like k over t and is still well above zero late on. A label notes that a mean time between failures of N hours needs about N hours of testing.">
    <path class="edge" d="M80 20V250H730" />
    <text class="edge-label" x="80" y="12" style="text-anchor:start">failure rate</text>
    <text class="edge-label" x="730" y="278" style="text-anchor:end">testing time</text>
    <path class="edge" style="stroke:var(--amber-500)" d="M80 30 L96 61 L112 87 L128 110 L144 129 L160 146 L176 161 L192 173 L208 184 L224 193 L240 201 L256 208 L272 214 L288 219 L304 223 L320 227 L336 230 L352 233 L368 235 L384 237 L400 239 L432 242 L480 245 L560 248 L720 249" />
    <path class="edge" style="stroke:var(--crashr-600)" d="M80 30 L96 90 L112 124 L128 146 L144 162 L160 173 L176 182 L192 189 L208 195 L224 200 L240 204 L256 207 L272 210 L304 215 L336 219 L368 222 L400 224 L448 227 L496 230 L560 232 L624 234 L720 236" />
    <text class="edge-label" x="250" y="150" style="fill:var(--amber-300);text-anchor:start">one bug: e^(-Et), fixed fast</text>
    <text class="edge-label" x="400" y="190" style="fill:var(--crashr-200);text-anchor:start">many bugs: k/t, a long tail</text>
    <g class="node node--muted"><rect x="80" y="294" width="650" height="34" rx="8" /><text x="405" y="311" style="font-size:14px">MTBF of N hours needs about N hours of testing</text></g>
  </svg>
  <figcaption>Schematic only: the long tail is why complex systems need very long, diverse testing</figcaption>
</figure>

A failure rate of k/t means the mean time between failures (**MTBF**) is about t/k, so reliability grows only **linearly** with testing time. Safety engineers say it plainly: to get an MTBF of a million hours you must test for about a million hours. That is the core argument against complex systems that cannot be fully tested before use. The book gives the missile-defence programme of the 1980s as the standard example.

The result follows if bugs are statistically independent, and it is the best case then: nothing you do can beat it by more than a constant factor that depends on starting quality and test scope. Some consequences:

- **Test results don't travel.** The failure time you measure depends on the code's initial quality and on your test scope. It says little about how the system fails in another environment.
- **Reused libraries don't remove the problem.** Well-tested components just mean the failure rate is dominated by the new code.
- **Rarely run code is not safer.** Each bug adds to the failure rate whatever its code's execution frequency, because rare code is also tested less.
- **Testers should work in parallel, not in series,** and be diverse: different testers find different bugs.

Mass-market software gained from this: millions of users, crash reports sent to the vendor, and regression suites running billions of cases overnight. Cloud services can be watched for failure all the time. Mature mechanical designs gain too, because we know statistically how they fail (compare [Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %})).

## Why attackers win the arithmetic

Add an adversary and a second limit appears: the defender must find the bug first. A schematic example, with round numbers:

| | Attacker | Defender |
|---|---|---|
| Resources | a half-dozen people | a state agency with source code, labs and thousands of staff |
| Testing hours per year | about 10,000 | about 100,000,000 |
| Bugs in the product | a million, each failing on average once in 10⁹ hours | the same bugs |
| Bugs found in a year | about 10 | about 100,000 |

The defender finds 100,000 bugs, but the chance that it has found any one particular bug of the attacker's is only about 10%, and the chance that it has found all ten is negligible. The defender's report flood may even make the vendor stop fixing them. The attacker only needs one bug; the defender needs all of them.

Real vulnerabilities are **correlated**: if most are stack overflows and you deploy stack canaries and ASLR, you have effectively removed one big class at once (see [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %})). Two ways out of the trap:

- **Simplicity:** small trusted parts, mandatory access control, guards.
- **A learning system:** one that observes what breaks and fixes it quickly, using monitoring, breach reporting, vulnerability disclosure and fast patching.

## Hostile review

If you really need a property to hold, someone must try to break it. Someone will anyway, and it is cheaper to do it before the product ships. The motivation matters: a reviewer who hopes the system passes finds far less than one who hopes it fails. This is why paid-for evaluations, where the vendor picks and pays the evaluator, are weak (see the Common Criteria earlier in this section). Auditors who miss fraud by the executives who hired them show the same flaw.

You can motivate attackers with **honour** or with **money**:

| Motive | Example |
|---|---|
| **Honour** | Two national laboratories checking each other's nuclear command and control designs. Two teams in one company trying to break each other's cryptography, like a yearly boat race. Academics, who earn their reputation by breaking things. |
| **Honour plus pressure** | Google's Project Zero, which hunts bugs in its own dependencies and in rivals' products and publishes after a fixed notice period (90 days). |
| **Money** | NASA's independent verification contractors, paid a bonus per bug. **Bug bounties:** vendors pay for vulnerability reports, with rewards that now reach seven figures for the most serious phone-kernel bugs. |

The book treats the best bounty prices as a measure of security: if an attack costs a million to buy, the product is at least that hard to break.

### Hostile review today

Since 2020 the tools of hostile review have become cheaper and more automatic:

- **Fuzzing** feeds a program huge numbers of malformed inputs and watches for crashes. Google's OSS-Fuzz runs it continuously for many open-source projects, and finds bugs soon after they are introduced.
- **AI-assisted bug finding** is now used by researchers and by attackers alike. It speeds up both sides of the arithmetic above, so it makes fast fixing more important, not less.
- Regulators now require some of this process: the EU Cyber Resilience Act expects vendors to test regularly and handle reported vulnerabilities (see the module on sustainability).

> **Note:** a bounty only works if the vendor then fixes the bugs. A flood of reports into a team with no time to fix them gives you a long backlog, not security.

> **Key idea:** big systems get reliable only slowly, through long and diverse testing, and a determined attacker out-tests most defenders; so measure security by how hard motivated outsiders find it, not by how well friendly reviewers rate it.
