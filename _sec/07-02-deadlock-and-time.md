---
title: "Deadlock & time"
order: 2
level: distributed-systems
summary: "Deadlock, ACID versus convergence, finality versus recovery after fraud, and why secure time is harder than it looks."
topics: ["deadlock", "ACID", "convergence", "secure time"]
takeaways:
  - "Deadlock is a wait cycle: use lock ordering, timeouts and leases, and fencing tokens that reject writes from an expired holder."
  - "ACID is atomic, consistent, isolated, durable, but many systems only need convergence: copies eventually agree."
  - "Finality fights recoverability: instant payments help fraud money leave fast, and reversal helps victims."
  - "An attacker who moves your clock can replay Kerberos tickets, accept expired certificates or extend one-time codes."
  - "Authenticate time with NTS and use several sources, because plain NTP is easy to spoof and abuse."
---

## Deadlock

**Deadlock** is two parties each waiting for the other to move first. Dijkstra's **dining philosophers** show it: philosophers sit round a table with one chopstick between each pair, and you need both neighbouring chopsticks to eat. If everyone picks up the right-hand one at the same moment, nobody ever eats.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 200" role="img" aria-label="Process 1 holds lock A and waits for lock B. Process 2 holds lock B and waits for lock A. The arrows form a cycle, so neither can continue.">
    <defs><marker id="dead-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 40H418" marker-end="url(#dead-head)" />
    <path class="edge" d="M418 160H222" marker-end="url(#dead-head)" />
    <path class="edge" d="M120 62V138" marker-end="url(#dead-head)" />
    <path class="edge" d="M520 138V62" marker-end="url(#dead-head)" />
    <text class="edge-label" x="320" y="30">holds</text>
    <text class="edge-label" x="320" y="150">holds</text>
    <text class="edge-label" x="176" y="104">waits for</text>
    <text class="edge-label" x="464" y="104">waits for</text>
    <g class="node node--proc"><rect x="20" y="20" width="200" height="40" rx="8" /><text x="120" y="40">process 1</text></g>
    <g class="node node--call"><rect x="420" y="20" width="200" height="40" rx="8" /><text x="520" y="40">lock A</text></g>
    <g class="node node--call"><rect x="20" y="140" width="200" height="40" rx="8" /><text x="120" y="160">lock B</text></g>
    <g class="node node--proc"><rect x="420" y="140" width="200" height="40" rx="8" /><text x="520" y="160">process 2</text></g>
  </svg>
  <figcaption>A cycle of "holds" and "waits for": neither process can ever continue</figcaption>
</figure>

On one machine the textbook fixes work. Across machines, with layers of locks and nodes that crash while holding them, it gets hard:

| Defence | Idea |
|---|---|
| **lock ordering** | everyone takes locks in the same global order, so no cycle can form |
| **timeouts and leases** | a lock expires unless renewed, so a dead holder can't block forever |
| **fencing tokens** | each new lease gets a higher number; storage rejects writes with an old number, so a holder that paused and lost its lease can't do damage |
| **detection** | look for cycles in the wait-for graph and abort one party |

Deadlock is not only technical. A **Catch-22** (after Heller's novel) is a bureaucratic deadlock: "to recover your account, enter the code we sent to the phone you lost". When a human runs the process, someone finds a way round it; when software runs it, there may be no way out.

A business version is the **battle of the forms**: each company sends its own terms and conditions, trade goes ahead, and nobody knows whose terms apply until a court decides. Online, the winner is whoever makes the other side trade on its website and click its terms. Firms design things to fail in their own favour; the Economics section looks at the liability games that follow.

## ACID or convergence

The classic goal for transactions is **ACID**:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>   A   </code><small>atomic</small></span>
    <span class="part part--2"><code>   C   </code><small>consistent</small></span>
    <span class="part part--3"><code>   I   </code><small>isolated</small></span>
    <span class="part part--4"><code>   D   </code><small>durable</small></span>
  </div>
  <figcaption>The four classic properties of a transaction</figcaption>
</figure>

| Property | Meaning | Banking example |
|---|---|---|
| **atomic** | all or nothing, so recovery after a crash is simple | a transfer never debits without crediting |
| **consistent** | an invariant always holds | credits and debits of every transaction sum to zero, so the books balance |
| **isolated** | concurrent transactions give the same result as some serial order | two transfers can't interleave halfway |
| **durable** | once committed, it stays done | a confirmed payment survives a power cut |

ACID can be too much and too little at once. Each property can fail or be attacked in obscure ways, and for many systems it is enough to be **convergent**: if new updates stopped, all copies would eventually agree. Convergence usually comes from simple tricks: timestamps, version numbers, and appending records rather than overwriting them. (Modern data stores build on the same idea with vector clocks and conflict-free replicated data types, CRDTs.)

Real systems also fight **entropy**. Unexplained deficits and surpluses keep appearing; national payment formats disagree on which fields are mandatory, so gateways guess, sometimes wrongly; some gaps are exploited long before anyone understands them. In the end auditors often book a correction factor and aim to keep it under a yearly threshold.

## Final or recoverable?

**Durability** clashes with recovery from fraud. At any moment a small share of bank accounts is controlled by criminals through phishing and malware. When a bank spots one, it freezes it and tries to **reverse** recent payments. Criminals therefore route money through banks and countries that reverse slowly or not at all.

| Want | Pulls toward |
|---|---|
| **finality** (a payment once made stays made) | fast, cheap payments; merchants can trust them |
| **recoverability** (bad payments can be undone) | victims get money back; the system heals after attacks |

Instant payments sharpened this. In the UK, **authorized push payment** fraud (victims tricked into sending money themselves) grew with Faster Payments, and since October 2024 UK payment firms must reimburse most victims, up to £85,000, splitting the cost between the sending and receiving bank. Cryptocurrency sits at the other extreme: transfers are final by design, which is one reason ransomware is paid in it.

## Secure time

Security often depends on the clock, and an attacker who can move your clock can break it:

| Depends on time | Clock attack |
|---|---|
| **Kerberos** tickets (default tolerance about 5 minutes) | set the clock back and an old, captured ticket looks fresh again |
| **certificate validity** | set it back to accept an expired or revoked certificate; forward to make valid ones fail |
| **one-time codes** (TOTP) | push a token's clock forward and the codes it shows today become valid later, for whoever collected them |
| **licences with time locks** | the book's "Cinderella attack": wind the clock forward and the firewall's licence expires, turning it into a pumpkin |
| **logs** | events can't be put in order across machines |

Time is harder than it looks. **Leap seconds** are announced only months ahead, so some minutes have 61 seconds; the 2012 leap second hung many Linux servers, and a negative time difference during the 2017 one broke part of Cloudflare's DNS. In 2022 the world's metrology body decided to stop adding leap seconds by 2035. Calendars and time zones add more traps.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="Three time sources feed a client clock: GPS, which can be jammed or spoofed; plain NTP, which can be spoofed on the path; and NTS, which is authenticated. The client compares sources and votes. Its clock is then used for Kerberos ticket checks, TLS certificate validity, one-time codes and log order.">
    <defs><marker id="time-src-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 45L268 95" marker-end="url(#time-src-head)" />
    <path class="edge" d="M172 105H268" marker-end="url(#time-src-head)" />
    <path class="edge" d="M172 165L268 115" marker-end="url(#time-src-head)" />
    <path class="edge" d="M432 105L498 30" marker-end="url(#time-src-head)" />
    <path class="edge" d="M432 105L498 80" marker-end="url(#time-src-head)" />
    <path class="edge" d="M432 105L498 130" marker-end="url(#time-src-head)" />
    <path class="edge" d="M432 105L498 180" marker-end="url(#time-src-head)" />
    <g class="node node--call"><rect x="1" y="25" width="170" height="40" rx="8" /><text x="86" y="45">GPS: jammable</text></g>
    <g class="node node--muted"><rect x="1" y="85" width="170" height="40" rx="8" /><text x="86" y="105">plain NTP</text></g>
    <g class="node node--ok"><rect x="1" y="145" width="170" height="40" rx="8" /><text x="86" y="165">NTS: signed</text></g>
    <g class="node node--proc"><rect x="270" y="77" width="160" height="56" rx="8" /><text x="350" y="95">client</text><text x="350" y="115">votes</text></g>
    <g class="node node--muted"><rect x="500" y="10" width="259" height="40" rx="8" /><text x="629" y="30">Kerberos tickets</text></g>
    <g class="node node--muted"><rect x="500" y="60" width="259" height="40" rx="8" /><text x="629" y="80">TLS validity</text></g>
    <g class="node node--muted"><rect x="500" y="110" width="259" height="40" rx="8" /><text x="629" y="130">one-time codes</text></g>
    <g class="node node--muted"><rect x="500" y="160" width="259" height="40" rx="8" /><text x="629" y="180">log order</text></g>
  </svg>
  <figcaption>Several sources, some authenticated, checked against each other: one bad clock source shouldn't move everything that trusts the clock</figcaption>
</figure>

| Approach | Strength | Weakness |
|---|---|---|
| **radio clock or GPS** in every device | independent of the network | jammed or spoofed with cheap kit; GPS jamming and spoofing near conflict zones have been widespread since 2022 |
| **logical (Lamport) clocks** | you only need "A happened before B", not the date | no absolute time, so no expiry |
| **avoid time** | e.g. Google's internal certificates use serial-number ranges plus revocation instead of dates | needs a working revocation system |
| **NTP** with several servers | servers vote; good enough for many uses | original authentication was rarely deployed; traffic is easy to spoof |
| **NTS** (Network Time Security, RFC 8915, 2020) | authenticates NTP replies with keys agreed over TLS | needs NTS-capable servers and clients (chrony supports it) |
| **Roughtime** | signed timestamps; asking several servers in a chain gives proof if one lies | coarse (seconds), meant for checking rather than precise sync |

On Linux, see [System time]({{ site.baseurl }}{% link _modules/07-05-system-time.md %}) for how the kernel clock, chrony and timesyncd fit together.

NTP also fails socially. Netgear hard-coded one university's NTP server into its home routers, flooding it with hundreds of thousands of packets a second; Netgear paid $375,000 to keep the service running. And since 2014, open NTP servers have been abused as **amplifiers** in denial-of-service floods (see [Redundancy & DDoS]({{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %})), so many networks filter NTP. If you ship many devices that need time, choose your servers deliberately and use authenticated time.

> **Key idea:** distributed state needs rules for waiting (avoid lock cycles, use leases), for agreeing (ACID where it pays, convergence elsewhere) and for undoing (finality versus recovery). Anything that relies on the clock is only as secure as the time source, so authenticate it and use more than one.
