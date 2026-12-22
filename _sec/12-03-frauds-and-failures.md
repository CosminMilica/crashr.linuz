---
title: "Frauds and failures"
order: 3
level: banking
summary: "Insider and executive fraud, why auditors miss it, accounting systems that are simply wrong, and how to find the weak spots in your own firm."
topics: ["insider fraud", "executive fraud", "audit", "Post Office Horizon"]
takeaways:
  - "Most theft is by insiders, and the biggest nine-figure frauds involve senior insiders where internal controls do not reach."
  - "Only about a fifth of frauds were found by the bodies paid to find them; employees blew the whistle most often."
  - "Horizon shows never to call a system foolproof, because zero failure probability means no evidence can change your mind."
  - "Ecological validity: check the books against the outside world, as Wirecard's missing cash shows (confirm it with the bank)."
  - "Ask of every role who could damage us and how, and design controls people can follow without workarounds."
---

## Insider frauds

Most theft from a typical company is by insiders, and automation makes cases rarer but bigger. When banking happened in branches, English-speaking banks fired about **1% of staff every year**, mostly for small embezzlements. Nobody found a way to predict who would go bad: loyal staff can be tipped over by a divorce or a hated new boss. Call centres cut this, because customers are routed to staff at random (hard to collude with a friend), staff must take callers through security questions, and phones, pens and paper are often banned on the floor.

| Case | Pattern |
|---|---|
| Lloyds, 2013 to 2015 | a Glasgow gangster with two bribed staff picked firms holding over £1m, set up batches of payments in their online banking, then phoned the finance director "from the bank" and had them compute a code on their token "to authenticate", which released the batch. At least £113m stolen; 11 years in jail |
| HSBC and AT&T | a password-reset clerk changed the password on AT&T's account; over $20m went offshore and was never recovered |
| spear-phished clerks | instead of bribing two clerks, phish both their PCs and make many medium-sized payments that stay below the bank's alarms. In the US, a firm that doesn't spot a bad payment by the next day often can't get it back |

The last pattern is now mainstream: see business email compromise in [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %}) and real-time code relaying in [Phishing]({{ site.baseurl }}{% link _sec/03-06-phishing.md %}).

## Executive frauds

Every famous fraud of nine figures or more involved senior insiders. Either the bosses were grossly negligent or they were the crooks:

| Case | What happened |
|---|---|
| **Barings** (1995) | managers, dazzled by the bonuses from rogue trader Nick Leeson's "profits", never checked him, and his losses sank the bank |
| **Equity Funding** (1973) | management invented thousands of people on the computer, insured them and sold the policies to reinsurers |
| **Maxwell** (1991) | a newspaper owner looted his staff's pension funds |
| **Wells Fargo** (fined $3bn in 2020) | staff opened millions of accounts customers never asked for: Equity Funding again |

### Who watches whom

Economists call this an **agency problem**: a principal hires an agent to run an asset and has to monitor the agent. Firms answer it with two loops:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="Shareholders appoint external auditors, who check the CEO and executives. The executives run internal audit and internal controls, which check the staff. Big frauds start at the top, so only the outer loop applies to them.">
    <defs><marker id="agency-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H268" marker-end="url(#agency-head)" />
    <path class="edge" d="M470 40H557" marker-end="url(#agency-head)" />
    <path class="edge" d="M659 70V108" marker-end="url(#agency-head)" />
    <path class="edge" d="M559 140H183" marker-end="url(#agency-head)" />
    <text class="edge-label" x="225" y="30">appoint</text>
    <text class="edge-label" x="514" y="30">check</text>
    <text class="edge-label" x="694" y="94">run</text>
    <text class="edge-label" x="370" y="130">check</text>
    <g class="node node--muted"><rect x="1" y="10" width="180" height="60" rx="8" /><text x="91" y="30">shareholders</text><text x="91" y="52">principal</text></g>
    <g class="node node--call"><rect x="270" y="10" width="200" height="60" rx="8" /><text x="370" y="30">external audit</text><text x="370" y="52">once a year</text></g>
    <g class="node node--proc"><rect x="559" y="10" width="200" height="60" rx="8" /><text x="659" y="30">CEO, executives</text><text x="659" y="52">agents</text></g>
    <g class="node node--ok"><rect x="559" y="110" width="200" height="60" rx="8" /><text x="659" y="130">internal audit</text><text x="659" y="152">and controls</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="180" height="60" rx="8" /><text x="91" y="130">staff</text><text x="91" y="152">agents</text></g>
  </svg>
  <figcaption>The inner loop is strong but serves the CEO; only the weaker outer loop covers the CEO</figcaption>
</figure>

In practice the outer loop is weak. A survey of 230 US corporate frauds from 1996 to 2004 (Dyck, Morse and Zingales) found who actually raised the alarm:

| Discovered by | Share |
|---|---|
| employees | 19% |
| industry regulators | 16% |
| auditors | 14% |
| financial analysts | 14% |
| the media | 14% |
| the stock-market regulator (SEC) | 6% |

The bodies paid to find fraud found only about a fifth (after Sarbanes-Oxley, just over half). What mattered was **who knew** what was going on, and whether they were **rewarded** for speaking up. Employees blew the whistle most often although many were fired for it.

Why auditors miss it, as the book sees it:

- **They sell to the CFO.** Audit committee members tend to be friendly with the CEO; audit firms used to win clients with cheap audits and earn their real money from consulting. In 2020 the UK regulator ordered the big firms to separate their audit businesses.
- **They push their own controls list,** whatever the client's real risks, and compliance pays.
- **Nobody wants to know.** People avoid information that means pain or extra work. Nobody at Barings wanted to think their star trader was a crook, and a risk managers won't face is a risk they can't control.

## When the system itself is wrong

Executives are also slow to believe their *accounting system* is broken, and lawyers advise them to deny everything.

**The Post Office Horizon scandal** is the case to study. UK Post Office branches are mostly run by sub-postmasters, small shopkeepers with a franchise. Bugs in Horizon, the accounting system built by Fujitsu to control them, showed shortfalls they did not owe. The Post Office made them pay, sacked some, and prosecuted hundreds, some of whom went to jail. In 2019 more than 500 of them won a group lawsuit; the judge found Horizon "not remotely robust". Most of the roughly £58m settlement went to lawyers and the litigation funder.

*Update since the book:* courts began quashing convictions in 2020 and 2021, a public inquiry examined what went wrong and who knew, and after a 2024 TV drama put the scandal in front of the nation, Parliament passed a law (2024) quashing Horizon-based convictions in bulk. Compensation schemes are still paying out.

> **Note:** English law, like many systems, presumes that a computer was working properly unless someone shows otherwise. In Horizon, the claimants needed years of litigation just to get access to the software and its error logs. If your system produces evidence against people, it must survive a hostile expert, not just an audit.

Most failures are less dramatic but still costly:

| Failure | Example | Lesson |
|---|---|---|
| **technical debt** | a 2012 upgrade at NatWest went wrong and cut 6.5 million customers off for weeks (£42m fine). *Update:* in 2018 TSB's move to a new core platform locked almost 2 million customers out for weeks; regulators fined it about £49m in 2022 | old cores are fragile, and replacing one is a multi-year project with its own risks |
| **project overrun** | the book's own university spent £11m on a £3m finance system, and sued the installer | buying the "standard" package is not the end of the risk |
| **concentrated interests** | 35 finance clerks shaped that system more than 1,500 professors | the group that uses a system all day wins the design, even if others lose more time in total |

## Do the books match reality?

Consistent books can still describe things that don't exist. Checking the books against the outside world is called **ecological validity**:

| Case | The assets that weren't there |
|---|---|
| **McKesson & Robbins** (1938) | 20% of the drug firm's assets were fake, run through a bogus foreign business; auditors never checked stock or confirmed debts with customers. This case shaped modern auditing |
| **Salad oil scandal** (1963) | loans against tanks of soybean oil that were mostly water; American Express lost $58m |
| **Enron** (2001) | collapsed with its auditor Arthur Andersen and led to Sarbanes-Oxley |
| **Wirecard** (2020) | a German payments firm in the DAX 30 index; €1.9bn "held in the Philippines" did not exist. Its auditor EY had relied on documents supplied by the company instead of confirming balances with the banks. When the Financial Times reported the red flags in 2019, the regulator BaFin filed a criminal complaint against the journalists and banned short selling of the shares |

*Update on Wirecard:* the former CEO went on trial in Munich in December 2022; the operations chief fled and is believed to be in Russia. Germany tightened its audit and supervision rules in 2021 and its audit regulator sanctioned EY. The lesson is the one from 1938: confirm the cash with the bank.

The same gap haunts **blockchains**: they can guarantee that a ledger is consistent and agreed, but say nothing about whether the house or the shipment it records is real or sound.

### How controls evolve

In theory a firm tunes its controls from experience in a loop: assess risks, design controls, monitor them, repeat. That is the **COSO** framework; **COBIT** (from ISACA) extends it to IT, and **ISO 27001** certifies a security management process. In practice the experience arrives filtered through the auditors. The book observes that nearly every big breach happened at a firm with ISO 27001 certification: these standards are the minimum everyone could agree on, not proof of security.

## Finding the weak spots

A trusted person is one who can hurt you. So ask, for every role: **who could damage us, and how?**

- Could a branch manager lend to his cousin's shaky firm against forged collateral?
- Could an agent sell life policies to people who don't exist, then forge their death certificates?
- Could an operations manager take bribes from a supplier?
- Could call-centre staff sell customer data to a phishing gang?

Lessons from the book:

- **Someone senior must own the controls,** because the environment keeps changing.
- **Listen.** If customer or staff complaints are your alarm, make them easy to raise and take them seriously; firms that make themselves hard to reach lose the signal. Protect whistleblowers.
- **Ask your own people** how they would defraud the company.
- **Think about people,** not just processes: incentives, social norms, who can intimidate whom.
- **Design controls people can follow.** Full compliance never happens; workarounds create holes, so make the workaround unnecessary.
- **Never call a system foolproof.** If you assign failure a probability of zero, no evidence can change your mind, which is exactly what happened with Horizon.
- **Pay your way.** If you make password resets need fewer staff, or the fraud engine reject fewer good customers, the board listens to the rest.

> **Key idea:** the biggest frauds come from the top or from the system itself, where internal controls don't reach. Check the books against the outside world, take complaints seriously, and never treat any system as infallible.
