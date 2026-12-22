---
title: "Stale state"
order: 1
level: distributed-systems
summary: "Why concurrency is a security problem: races on old data, the cost of spreading revocations, locking and callbacks, and the order of updates."
topics: ["TOCTTOU", "revocation", "callback", "ordering"]
takeaways:
  - "Concurrency, fault tolerance and naming turn into security problems once a service runs on many machines."
  - "Most distributed security bugs decide on old state; limit-overrun races let parallel requests redeem one coupon many times."
  - "Fix races by making check and use one atomic step: row lock, conditional UPDATE, unique constraint or idempotency key."
  - "Pushing revocation everywhere is costly, so bound staleness instead, as short-lived certificates expire without a network."
  - "Centralising trust (a CA) is cheap but a compromise of the centre hits everyone, as with DigiNotar."
---

## Many machines, one truth

Leslie Lamport joked that a distributed system is one where a computer you never heard of can stop yours from working. Once a service runs on many machines, authentication, access control and crypto are not enough. Three old problems of distributed computing turn into security problems:

| Problem | The question | Modules |
|---|---|---|
| **concurrency** | do all parts see the same state, in the same order, at the right time? | this one and [Deadlock & time]({{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %}) |
| **fault tolerance** | what keeps working when parts fail or lie? | [Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %}), [Redundancy & DDoS]({{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %}) |
| **naming** | who or what does this name really refer to? | [Naming rules]({{ site.baseurl }}{% link _sec/07-05-naming-rules.md %}), [Names & identity]({{ site.baseurl }}{% link _sec/07-06-names-and-identity.md %}) |

Two of these trade against security directly: replicating data to survive failures gives thieves more copies to steal, and every extra name for a person or object is one more thing to link, leak or spoof.

## Why concurrency matters

Processes are **concurrent** when they run at the same time. Everything is concurrent now:

- **scale**: big providers run millions of machines;
- **devices**: a car or a phone holds dozens of processors, and each CPU runs instructions in parallel (which gave us Spectre, covered in the Access control section);
- **virtualization**: one server becomes hundreds of virtual CPUs;
- **interaction**: renting a car calls a card network, a credit agency, an insurer, and they call others.

Parallel speed-up has hard limits (see Amdahl's law in [Modeling scale]({{ site.baseurl }}{% link _perf/02-09-modeling-scale.md %})), but the security point is different: **concurrency control, like access control, stops users from interfering with each other**, by accident or on purpose. It goes wrong in six ways, at every layer from hardware to business logic:

| What goes wrong | Covered in |
|---|---|
| processes act on **old data** | below |
| **inconsistent updates** | below (locking) |
| updates applied in the **wrong order** | below |
| **deadlock** | [Deadlock & time]({{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %}) |
| replicas that **never converge** | [Deadlock & time]({{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %}) |
| nobody knows the **right time** | [Deadlock & time]({{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %}) |

## Old data and races

You have already met two concurrency attacks: **replay** (an attacker passes off an old credential as fresh, see the Protocols section) and **races** (two programs compete to change security state). The general pattern is **TOCTTOU**, time-of-check-to-time-of-use: a check is made, the world changes, and the action relies on the old answer.

| Case | The race |
|---|---|
| IBM OS/360 (1960s) | opening a file read it once to check permissions, then again to use it; the user swapped the file in between |
| Unix `mkdir` | a two-step privileged operation could be paused and pointed at another file |
| virtual machines | system-call arguments checked by one layer and changed before the next layer used them |
| web apps (today) | send many requests in parallel to redeem one coupon, withdraw one balance or use one invite: each checks "unused" before any of them marks it used |

The last row is the modern favourite. Researchers showed in 2023 that packing many HTTP requests so they arrive at the same instant makes these **limit-overrun** races easy to hit:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="Two requests run at nearly the same time. Request A checks that a coupon is unused, then redeems it. Request B checks the coupon just after A's check but before A's redeem, so it also sees unused, and redeems it too. The gap between the checks and the redeems is the race window.">
    <defs><marker id="stale-race-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="280" y="4" width="190" height="146" rx="8" />
    <text class="band-label" x="300" y="138">race window</text>
    <text class="edge-label" x="45" y="44">req A</text>
    <text class="edge-label" x="45" y="114">req B</text>
    <path class="edge" d="M282 40H468" marker-end="url(#stale-race-head)" />
    <path class="edge" d="M362 110H548" marker-end="url(#stale-race-head)" />
    <path class="edge" d="M100 172H740" marker-end="url(#stale-race-head)" />
    <text class="edge-label" x="420" y="186">time</text>
    <g class="node node--proc"><rect x="100" y="20" width="180" height="40" rx="8" /><text x="190" y="40">check: unused</text></g>
    <g class="node node--call"><rect x="470" y="20" width="160" height="40" rx="8" /><text x="550" y="40">redeem $50</text></g>
    <g class="node node--proc"><rect x="180" y="90" width="180" height="40" rx="8" /><text x="270" y="110">check: unused</text></g>
    <g class="node node--call"><rect x="550" y="90" width="160" height="40" rx="8" /><text x="630" y="110">redeem $50</text></g>
  </svg>
  <figcaption>Both checks pass before either redeem lands, so one coupon pays out twice</figcaption>
</figure>

The fix is always the same idea: **make check and use one atomic step**. Use a database transaction with a row lock, a conditional update (`UPDATE coupons SET used = true WHERE id = ? AND used = false`, then check that one row changed), a unique constraint, or an idempotency key per request. For files, act on an open file descriptor rather than re-reading a path.

## The price of fresh state: revocation

Preventing stale data everywhere is often too expensive, because **propagating a change in security state costs money and time**. Payment cards are the classic case. Banks must stop stolen ("hot") cards, but they can't push every loss report to millions of terminals at once, and checking every purchase online would fail on planes and in remote places. So checks are tiered, using the fact that most payments are small or local:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="A payment is checked at the terminal if it is below the floor limit. Above that it goes to the merchant's bank, which knows local hot cards. Bigger amounts go to the card network with a global list, and the biggest go to the card-issuing bank, which knows the live account.">
    <defs><marker id="stale-tier-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 45H209" marker-end="url(#stale-tier-head)" />
    <path class="edge" d="M340 45H419" marker-end="url(#stale-tier-head)" />
    <path class="edge" d="M550 45H629" marker-end="url(#stale-tier-head)" />
    <text class="edge-label" x="170" y="35">&gt; limit</text>
    <text class="edge-label" x="380" y="35">bigger</text>
    <text class="edge-label" x="590" y="35">biggest</text>
    <g class="node node--muted"><rect x="1" y="17" width="128" height="56" rx="8" /><text x="65" y="35">terminal</text><text x="65" y="55">floor limit</text></g>
    <g class="node node--proc"><rect x="211" y="17" width="128" height="56" rx="8" /><text x="275" y="35">acquirer</text><text x="275" y="55">local list</text></g>
    <g class="node node--proc"><rect x="421" y="17" width="128" height="56" rx="8" /><text x="485" y="35">network</text><text x="485" y="55">global list</text></g>
    <g class="node node--ok"><rect x="631" y="17" width="128" height="56" rx="8" /><text x="695" y="35">issuer</text><text x="695" y="55">live account</text></g>
  </svg>
  <figcaption>Each step up sees fresher state and costs more: only local or large payments are checked just before use</figcaption>
</figure>

Today chip (EMV) cards carry signed data and offline counters, and most terminals go online, but the trade-off is the same. Two more lessons from the book:

- **Central alerting can beat local lists.** A shared ATM service learned that thieves try a handful of stolen cards one after another at the same machine, so it blocks the few ATMs most recently used for fraud attempts, for a short while. Thieves conclude the cards are dead and throw them away.
- **Global revocation is expensive.** The US Department of Defense issued about 16 million certificates in 1999–2005 and ended up pushing 10 million revoked ones to its servers every day.

The web PKI learned the same lesson. Live revocation checks (CRLs, OCSP) were slow, leaky and usually "soft-fail", so browsers now ship compressed revocation lists and the industry is moving to **short-lived certificates** instead: in 2025 the CA/Browser Forum agreed to cut the maximum TLS certificate lifetime step by step to 47 days by 2029. An expiry date is a revocation that needs no network.

### Centralization and its single point of failure

High propagation costs push toward a few big providers: "Sign in with Google, Apple or Microsoft", and certification authorities that vouch for millions of sites. That is cheaper, but a compromise of the centre hits everyone. In 2011 attackers broke into the Dutch CA **DigiNotar**, issued fake certificates and used them to intercept the Gmail of Iranian users. DigiNotar noticed and stayed quiet; once it became public, browsers removed its root, the company failed, and Dutch government sites that used it were broken for days. The lasting fix was **Certificate Transparency**: every publicly trusted certificate must now be logged in public, so a rogue certificate is visible within hours.

## Locking and callbacks

Two general tools keep copies consistent:

| Tool | How it works | Example |
|---|---|---|
| **locking** | only one writer at a time, or conflicts are flagged | version control, file locks, database row locks |
| **callback** (publish-register-notify) | the source keeps a list of everyone relying on a piece of state and tells them when it changes | a hotel pre-authorizes "up to $500" on your card at check-in; if the card is cancelled overnight, the bank warns the hotel |

The hotel case works because card schemes separate **authorization** (reserve the money now) from **settlement** (take it later). The modern web version is identity providers pushing "this session or account is revoked" events to apps (the OpenID Shared Signals framework) instead of waiting for tokens to expire.

Callbacks have limits. The issuer may not want to run the service, and it learns where you use the credential. Governments don't vouch for every use of an ID card, and most citizens would object to a log of every time they show it; a common objection to India's Aadhaar biometric ID being required in more and more transactions is exactly that audit trail of where people do business.

This points to a useful split:

| Credential type | Example | Use changes state? | Order of use matters? |
|---|---|---|---|
| creates an **obligation** on the issuer | credit card, bank account | yes (money moves) | yes |
| **pure identification** | passport, ID card | at most a log entry | hardly (only issue and expiry dates) |

## The order of updates

A credit of $500,000 and a debit of $400,000 land on an account. For a government, the order hardly matters. For you, debit-first may mean a bounced payment and fees. There is **no clean general solution**: ordering is tied to how far a computation can run in parallel, and good distributed design arranges things so that work is either strictly sequential or fully independent.

| Approach | How it orders | Weakness |
|---|---|---|
| **overnight batch** (traditional banks) | collect the day's journals, apply all credits before all debits | bounced items must be reversed; ATM cash is already gone, so customers end up borrowing without permission |
| **real-time gross settlement** | book each payment in order of arrival | often a real-time layer over an overnight core; results depend on network and human timing |
| **hybrid** (credit cards) | credit limit checked in real time, settlement in batches | two systems to keep consistent |
| **blockchain** | one global append-only order agreed by consensus | costly; in practice many updates happen **off-chain** and are reconciled later, like a checking account |

Two updates since the book. Instant retail payments are now everywhere (UK Faster Payments, India's UPI, Brazil's Pix, the US FedNow): fast and final also means fraud money leaves fast, which feeds the next module's durability problem. And Ethereum moved from proof-of-work to proof-of-stake in 2022, cutting its energy use by over 99%; its "layer 2" rollups batch transactions off-chain and settle them on-chain later, the same reconcile-later pattern. The book argues that no magic ordering solution exists for the general case.

> **Note:** when you design an API that moves value, ask "what if this request arrives twice, or two arrive at once, or they arrive out of order?" Idempotency keys, sequence numbers and atomic conditional updates answer those questions; hoping requests come one at a time does not.

> **Key idea:** most distributed security bugs are concurrency bugs: a decision made on state that is old, half-updated or applied in the wrong order. Make check and use atomic where you can, and where fresh state is too expensive (revocation), bound how stale it can get.
