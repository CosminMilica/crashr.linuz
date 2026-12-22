---
title: "Naming rules"
order: 5
level: distributed-systems
summary: "Why names are hard in secure systems, how names get resolved (and attacked) on the way, and Needham's ten naming principles updated for today."
topics: ["naming", "DNS", "SIM swap", "Needham principles"]
takeaways:
  - "Names only mean something in a context, and more names mean more complexity."
  - "DNS is a rendezvous chain that can be poisoned or hijacked: DNSSEC proves authenticity, DoH hides queries locally, nothing more."
  - "Needham rules: link names only where data is really shared, and make incorrect names obvious (check digits)."
  - "Today identifier becomes tomorrow password: SSNs and ID numbers got abused once used as secrets."
  - "SIM swap works because the bank depends on a phone company with little to lose; passkeys remove the number from login."
---

## Why names are a security problem

Naming is a small nuisance in ordinary distributed systems and a big one in secure ones. When the first public-key certificates appeared in the 1990s, the question was what name to put in them. "The person called Ross Anderson may administer machine X" is useless once a search engine finds dozens of Ross Andersons. **Names only mean something in a context.**

| Choice | Example | Trade-off |
|---|---|---|
| **hierarchical** name | "the Ross Anderson who teaches at Cambridge" | scales by delegation, but depends on every level above |
| **flat** name | an email address, a passport number | simple, but someone must keep it unique globally |
| **no name, just a key** | a certificate saying "this key may administer X" | a bearer token, like a door key: whoever holds the private key is the admin |
| **key bound to a legal identity** | the certificate names a person who proved it with a passport | one more dependency: compromise the passport system (or have a government issue a false one) and you compromise this too |

**More names mean more complexity.** Two trends push toward bigger, flatter namespaces: governments demanding photo ID for flights, bank transfers, renting a flat and getting a job, which adds new failure modes everywhere; and the big platforms, whose accounts (an email address, a social login, "Sign in with Apple or Google") have become most people's global online name. That sort of solves naming, but leaves plenty of problems.

## Rendezvous: how names get resolved

Binding a name to an address uses **rendezvous**: whoever exports a name advertises it somewhere, and whoever wants it looks it up there. Phone books and file system directories work this way. So does DNS, the Internet's biggest rendezvous service (on Linux, see [Name lookups]({{ site.baseurl }}{% link _modules/09-15-name-lookups.md %}) and [ping & DNS]({{ site.baseurl }}{% link _modules/09-08-ping-and-dns.md %})):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="A client asks its resolver for a name. The resolver asks the root servers, then the top-level domain servers, then the authoritative servers for the domain, and caches the answer. DoT and DoH can encrypt the hop from client to resolver; DNSSEC lets the resolver check that the answers were signed by the domain's owner.">
    <defs><marker id="dns-chain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 100H258" marker-end="url(#dns-chain-head)" />
    <path class="edge" d="M432 100L558 30" marker-end="url(#dns-chain-head)" />
    <path class="edge" d="M432 100H558" marker-end="url(#dns-chain-head)" />
    <path class="edge" d="M432 100L558 170" marker-end="url(#dns-chain-head)" />
    <text class="edge-label" x="205" y="90">DoT / DoH</text>
    <text class="edge-label" x="76" y="140">stub</text>
    <text class="edge-label" x="345" y="140">caches answers</text>
    <text class="edge-label" x="345" y="158">checks DNSSEC</text>
    <g class="node node--proc"><rect x="1" y="80" width="150" height="40" rx="8" /><text x="76" y="100">client</text></g>
    <g class="node node--proc"><rect x="260" y="80" width="170" height="40" rx="8" /><text x="345" y="100">resolver</text></g>
    <g class="node node--muted"><rect x="560" y="10" width="199" height="40" rx="8" /><text x="659" y="30">root  .</text></g>
    <g class="node node--muted"><rect x="560" y="80" width="199" height="40" rx="8" /><text x="659" y="100">TLD  .org</text></g>
    <g class="node node--muted"><rect x="560" y="150" width="199" height="40" rx="8" /><text x="659" y="170">example.org</text></g>
  </svg>
  <figcaption>Every hop is a place to lie: encryption hides the first hop, signatures protect the answers</figcaption>
</figure>

| Attack on the chain | Defence |
|---|---|
| forged answers and **cache poisoning** (the 2008 Kaminsky attack made it practical) | random source ports and query IDs; **DNSSEC** signatures from the root down |
| snooping or tampering between you and your resolver | **DNS over TLS** (DoT) or **DNS over HTTPS** (DoH) |
| hijacking the domain at the registrar or DNS host (stolen account, social engineering) | registrar lock, strong login on the registrar account, monitoring |
| taking over a forgotten record that still points at a released cloud resource ("dangling" DNS) | remove records when you delete the resource |

Note what each fix does not do: DoH hides queries from the local network but the resolver still sees them, and DNSSEC proves an answer is authentic but not that the domain is honest.

## Needham's ten principles

Roger Needham collected the lessons of a generation of distributed-system builders into ten principles. They still hold, with newer examples:

| # | Principle | What it means for security |
|---|---|---|
| 1 | **names exist to let people share** | a bank account number links last week's deposit to this week's withdrawal. Only link names where data is actually shared: don't tie a bank account to a phone number unless you pay the phone bill from it |
| 2 | **naming data is spread out, so resolving a name is a distributed system** | the linked systems depend on each other, so breaking one breaks both (SIM swap, below) |
| 3 | **don't assume a fixed supply of names** | IPv4 ran out; card numbers grew from 13 to 16 digits (the costliest upgrade cards ever had), and issuer prefixes grew from 6 to 8 digits in 2022 |
| 4 | **global names buy less than you think** | a local name must still be mapped to the global one and back; the global name service is itself a distributed system as big (and as attackable) as the one you protect |
| 5 | **names imply commitments, so keep them flexible** | a UK government email system derived private keys from email addresses, so every reorganization meant rebuilding the key infrastructure |
| 6 | **names may double as tickets or capabilities** | Norway had to make ID numbers private once they were used as passwords; the US SSN went the same way, and so did the "non-sensitive" substitute the Department of Defense created for it. Today: "anyone with the link" sharing URLs |
| 7 | **make incorrect names obvious** | check digits (the last card digit is a Luhn check) catch typos; signatures on chip-card data catch forgeries. Irish police once filed dozens of tickets against "Prawo Jazdy", Polish for "driving licence" |
| 8 | **consistency is hard and often fudged** | replicated directories may let you read but not write; one barcode carries different product names in each firm's database; recalls arrive late |
| 9 | **don't get too smart** | early secure email bound keys to email addresses, which change with jobs; Signal and WhatsApp use phone numbers, and M-Pesa replaced card numbers with phone numbers |
| 10 | **bind late where you can, but know who resolves** | don't hard-code addresses: use configuration or DNS. But the late-binding service becomes an attack point, so track where naming data comes from, how devices get it and how it is updated (the NTP story in [Deadlock & time]({{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %})) |

### Principle 2 in action: SIM swap

Many banks confirm payments with a code sent by SMS. That makes the bank depend on how carefully a **phone company** guards your number, and the phone company has little to lose:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="The attacker tells the mobile carrier that the victim lost their phone. The carrier moves the victim's number to the attacker's SIM. The attacker orders a payment from the victim's bank, and the bank sends its confirmation code by SMS to the number, which now reaches the attacker.">
    <defs><marker id="simswap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 30H288" marker-end="url(#simswap-head)" />
    <path class="edge" d="M472 30H587" marker-end="url(#simswap-head)" />
    <path class="edge" d="M76 52V130H288" marker-end="url(#simswap-head)" />
    <path class="edge" d="M472 130L640 54" marker-end="url(#simswap-head)" />
    <text class="edge-label" x="220" y="20">"lost phone"</text>
    <text class="edge-label" x="530" y="20">number</text>
    <text class="edge-label" x="182" y="120">orders payment</text>
    <text class="edge-label" x="600" y="118">SMS code</text>
    <g class="node node--call"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">attacker</text></g>
    <g class="node node--muted"><rect x="290" y="10" width="180" height="40" rx="8" /><text x="380" y="30">mobile carrier</text></g>
    <g class="node node--call"><rect x="589" y="10" width="170" height="40" rx="8" /><text x="674" y="30">attacker SIM</text></g>
    <g class="node node--proc"><rect x="290" y="110" width="180" height="40" rx="8" /><text x="380" y="130">victim's bank</text></g>
  </svg>
  <figcaption>The bank's security now equals the carrier's help desk: the code goes wherever the number goes</figcaption>
</figure>

Malware that reads SMS codes on the phone does the same job without the carrier. The book's point is about incentives: the party that could stop the attack is not the one that loses money. Since then, regulators have pushed back (the US FCC required carriers to authenticate customers before SIM changes and number transfers in 2023), NIST's SP 800-63B treats SMS codes as a "restricted" authenticator, and **passkeys** remove the phone number from the login path altogether (see the People section).

> **Key idea:** a name is only as trustworthy as the chain that resolves it and the systems it is linked to. Link names only where data is really shared, make bad names easy to spot, assume today's identifier becomes tomorrow's password, and know who controls each step of resolution.
