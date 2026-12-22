---
title: "Keeping the books"
order: 1
level: banking
summary: "Why banking matters to security engineers, how double-entry bookkeeping makes fraud need two people, and what a core banking system holds."
topics: ["double-entry", "integrity", "core banking", "dual control"]
takeaways:
  - "Banking is the classic integrity model: records must be correct and unchangeable, and confidentiality barely matters."
  - "Double entry writes every transaction as an equal debit and credit, so the books must always balance."
  - "Different clerks keep different books, so most frauds need two or more people to collude (dual control)."
  - "An out-of-balance ledger is the alarm, so an insider cannot just raise his own balance without a trail."
  - "If every ledger is just a view of one database, a technician with a database editor can bypass all the controls."
---

## Why banking matters

Banks and the bookkeeping systems behind them run everything from card payments to billion-dollar wires. Every larger firm has a smaller copy of the same machinery. They matter to you for four reasons:

| Reason | What it means for you |
|---|---|
| it is core professional knowledge | most fraud is fought with transaction processing and internal controls, and your CFO will judge your proposals by how they help executives meet their legal duties |
| bookkeeping built the computer industry | the first business computer, LEO, did the books for the Lyons tea shops from 1951; banks then became the heaviest users of computing |
| it is the classic **integrity** model | confidentiality barely matters. What matters is that records are correct and can't be changed once written, so nobody (customer, clerk or bank) can cheat, or falsely accuse someone else of cheating |
| it launched civilian cryptography | ATMs and wire transfers drove block ciphers, security protocols and smartcards, and many classic crypto mistakes were made here first |

The book adds a warning: many of this century's global platforms grew by sweeping away the checks that local, manual systems had built up over centuries, and then had to rebuild controls under pressure from fraud or lawmakers.

## A very old security problem

Bookkeeping is as old as farming. In Mesopotamia, from about 8500 BC, clay tokens for each sheep or jar of oil were sealed inside a clay envelope stamped by the warehouse keeper; breaking the seal in front of a witness released the goods. That may be the oldest security protocol we know. Writing, promissory notes and coins all followed.

The next leap came with medieval trade. Once a business grew too big for one family to watch, the owner had to hire outsiders, and needed a way to stop them stealing. The answer was **double-entry bookkeeping** (records survive from twelfth-century Cairo; the first textbook appeared in 1494).

## Double-entry bookkeeping

Every transaction is written into **two** books: a **debit** in one and an equal **credit** in the other. When a bank customer pays $100 into a savings account, the teller debits the cash ledger (the drawer now holds $100 more) and credits the customer's account (the bank now owes them $100 more).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="A $100 deposit is posted twice: a debit of 100 to the cash ledger and a credit of 100 to the customer's savings account. A daily check adds up all ledgers. If the sum is zero the books balance; if not, an alarm goes off and inspectors look for the cause.">
    <defs><marker id="dbl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 80L213 56" marker-end="url(#dbl-head)" />
    <path class="edge" d="M171 100L213 124" marker-end="url(#dbl-head)" />
    <path class="edge" d="M395 56L438 80" marker-end="url(#dbl-head)" />
    <path class="edge" d="M395 124L438 100" marker-end="url(#dbl-head)" />
    <path class="edge" d="M570 80L608 52" marker-end="url(#dbl-head)" />
    <path class="edge" d="M570 100L608 128" marker-end="url(#dbl-head)" />
    <text class="edge-label" x="580" y="50">yes</text>
    <text class="edge-label" x="584" y="136">no</text>
    <g class="node node--proc"><rect x="1" y="68" width="170" height="44" rx="8" /><text x="86" y="90">deposit $100</text></g>
    <g class="node node--proc"><rect x="215" y="20" width="180" height="60" rx="8" /><text x="305" y="40">cash ledger</text><text x="305" y="62">debit 100</text></g>
    <g class="node node--proc"><rect x="215" y="100" width="180" height="60" rx="8" /><text x="305" y="120">savings acct</text><text x="305" y="142">credit 100</text></g>
    <g class="node node--muted"><rect x="440" y="68" width="130" height="44" rx="8" /><text x="505" y="90">sum = 0?</text></g>
    <g class="node node--ok"><rect x="610" y="15" width="149" height="60" rx="8" /><text x="684" y="35">balanced</text><text x="684" y="57">go home</text></g>
    <g class="node node--call"><rect x="610" y="105" width="149" height="60" rx="8" /><text x="684" y="125">alarm</text><text x="684" y="147">inspect</text></g>
  </svg>
  <figcaption>Money moves between ledgers but is never created, so the totals must always cancel out</figcaption>
</figure>

Why this stops fraud:

- **The books must balance.** Add up all the ledgers and you get zero; assets equal liabilities. A clerk who quietly adds money to one account makes the books go out of balance.
- **Different clerks keep different books.** To hide a theft you must fake both sides, so most frauds need **two or more people to collude**. This is **dual control**, today also called **multi-party authorisation** (MPA).
- **Each unit balances on its own.** Every cashier balances the cash tray against the cash ledger before it goes into the vault at night, so a shortfall shows up the same day.
- **Audit backs it up.** Books are audited every year, and inspectors may also turn up without warning and make the branch balance everything before staff go home.

Machines joined in 1879 with James Ritty's "Incorruptible Cashier", a cash register with a bell and a paper roll, invented by a saloon owner whose bar staff were robbing him. His patent became the National Cash Register company, which in turn spun off IBM.

## Inside a core banking system

Banks automated early: cheque processing and payroll in the 1960s, ATMs in the 1970s, online banking in the 1980s, the web in the 1990s. The shiny apps of today still sit on that old back office. A classic **core banking system** holds:

| Data | What it holds |
|---|---|
| **account master file** | each customer's balance and recent transactions (perhaps 90 days) |
| **ledgers** | cash and other assets as they move through the bank |
| **journals** | transactions received from ATMs, tellers and shop terminals but not yet posted |
| **audit trail** | who did what, and when |

The core applies each journal entry to the ledgers and the master file, once as an overnight batch, now increasingly in real time (so mistakes spread faster). Most customer traffic today is balance checks in phone apps, served by a front end that copies data from the core, which keeps load off the core and hides its outages.

The rule that all ledgers sum to zero is the master control. If the bank, or a branch, is out of balance, an alarm sounds, some processing stops and people go looking. So a programmer who wants to enrich himself can't just edit his balance upwards: he has to take the money from some other account, which leaves a trail. Banks add the IT version of different clerks for different books:

- separate development teams own separate subsystems;
- internal auditors review code, and a separate team tests it;
- production runs only approved object code, on machines with no development tools.

> **Note:** "double entry" can be a skin. If every ledger is just a view of one database, a technician with a database editor can bypass all the controls. And loopholes get found: one bank didn't audit address changes, until a cashier learned to change a customer's address, order an extra card to it, and change the address back. Look at the mechanics, not the user interface.

The book notes that DevOps strains the old rule that the people who run production are not the people who wrote the code. Today that separation usually comes from the pipeline: required second reviewers on every change, and deployments that only the build system can make.

For bookkeeping as an insider-fraud control across all kinds of firms, see [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %}); for the bank as one of four example settings, see [Bank to home]({{ site.baseurl }}{% link _sec/01-03-bank-to-home.md %}).

> **Key idea:** double-entry bookkeeping turns theft by one person into a conspiracy of two. Every transaction is a matching debit and credit, the books must always balance, and an imbalance is the alarm.
