---
title: "Names & identity"
order: 6
level: distributed-systems
summary: "Zooko's triangle, why a name is not an identity, cultural and legal traps in names, uniqueness and stability, and the many kinds of principal, up to workload identities in the cloud."
topics: ["Zooko's triangle", "identity fraud", "pseudonyms", "workload identity"]
takeaways:
  - "Zooko triangle: a naming system cannot be globally unique, decentralized and human-meaningful all at once."
  - "Identity is the claim that two names are one principal; a passport check makes a chain of claims, each a target."
  - "A service ID is not a legal identity; names vary by culture and change over a lifetime."
  - "Names fail through changed meaning, duplicate numbers and reused names (expired domains); pseudonyms per context are healthy."
  - "Give programs their own short-lived, verifiable workload identity (SPIFFE) instead of long-lived API keys."
---

## Pick two

Needham's principles (see [Naming rules]({{ site.baseurl }}{% link _sec/07-05-naming-rules.md %})) date from the early 1990s, when the owner of a system could impose any naming scheme. Global, interlinked web services taught more lessons. The first is a trilemma known as **Zooko's triangle**: a naming system can't be globally unique, decentralized and human-meaningful all at once.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 220" role="img" aria-label="A triangle with three corners: globally unique, human-meaningful and decentralized. DNS names and URLs are unique and meaningful but need a central registry. Public keys and onion addresses are unique and decentralized but not meaningful. People's names and petnames are meaningful and decentralized but not unique.">
    <path class="edge" d="M270 52L110 168" />
    <path class="edge" d="M370 52L530 168" />
    <path class="edge" d="M212 190H428" />
    <text class="edge-label" x="128" y="104">DNS, URLs</text>
    <text class="edge-label" x="518" y="104">keys, .onion</text>
    <text class="edge-label" x="320" y="180">people, petnames</text>
    <g class="node node--proc"><rect x="220" y="10" width="200" height="40" rx="8" /><text x="320" y="30">globally unique</text></g>
    <g class="node node--ok"><rect x="10" y="170" width="200" height="40" rx="8" /><text x="110" y="190">meaningful</text></g>
    <g class="node node--call"><rect x="430" y="170" width="200" height="40" rx="8" /><text x="530" y="190">decentralized</text></g>
  </svg>
  <figcaption>Each side of the triangle is a real naming system that gave up the opposite corner</figcaption>
</figure>

| Gives up | Keeps | Example |
|---|---|---|
| decentralization | unique + meaningful | DNS names and URLs, run by registries |
| meaning | unique + decentralized | PGP keys, Tor `.onion` addresses, the signing keys that identify Android apps |
| uniqueness | meaningful + decentralized | human names; nicknames you assign yourself ("petnames") |

Social networks showed that names don't need to be unique: you tell two John Smiths apart the way people always have, by their friends and their photo. That works for humans; for machines and for security decisions it is a weak link.

## A name is not an identity

People have many names: account numbers, company numbers, name plus date of birth, phone number, passport number, patient number, user ID. **Identity** is the claim that two names (or two uses of one name) refer to the same principal. Computer scientists would call it an indirect name or symbolic link. A land registry has to handle sellers whose names changed since they bought: marriage, divorce, gender transition, a switch to the middle name.

Identity fraud comes in two kinds:

| Kind | Goal | Example |
|---|---|---|
| **anyone** will do | an account that isn't traceable to the criminal | money-mule accounts to launder fraud proceeds |
| a **specific** person | that person's money or access | SIM swap of a CEO's phone to raid the company account |

"Two utility bills as proof of address" stops neither. Asking for a passport turns a bank record into a chain of claims, each one a target:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="A bank account is linked to a passport number, which is linked to a birth record, which is linked to a real person. At each link attackers have a way in: forged proof of address, passports applied for in other people's names, the records of dead people, and lost or corrupt registers.">
    <defs><marker id="id-chain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 30H198" marker-end="url(#id-chain-head)" />
    <path class="edge" d="M362 30H398" marker-end="url(#id-chain-head)" />
    <path class="edge" d="M562 30H598" marker-end="url(#id-chain-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">bank account</text></g>
    <g class="node node--proc"><rect x="200" y="10" width="160" height="40" rx="8" /><text x="280" y="30">passport no.</text></g>
    <g class="node node--proc"><rect x="400" y="10" width="160" height="40" rx="8" /><text x="480" y="30">birth record</text></g>
    <g class="node node--ok"><rect x="600" y="10" width="159" height="40" rx="8" /><text x="679" y="30">a person</text></g>
    <text class="edge-label" x="81" y="76">fake bills</text>
    <text class="edge-label" x="280" y="76">pre-issue fraud</text>
    <text class="edge-label" x="480" y="76">the dead</text>
    <text class="edge-label" x="679" y="76">lost registers</text>
    <text class="edge-label" x="380" y="108">where attackers get in</text>
  </svg>
  <figcaption>Each arrow is a claim that two names mean the same person: attackers pick the weakest link</figcaption>
</figure>

- **Pre-issue fraud**: apply for a passport in the name of a real citizen who never had one and whose birth certificate is easy to get. Applications in the names of the dead are common too.
- **Public "secrets"**: one virtual world verified age with a driver's licence or social security number; people typed in numbers found online, and it accepted a dead rapper's expired licence.
- **Corrupt issuers**: when deportees came back weeks later with genuine passports in new names, the destination country started taking iris scans of visitors. Many countries issue biometric visas so they need not trust other countries' passport offices.
- **Lost records**: paper registers get lost or burned, and keeping digital records readable for centuries is still unsolved. The book is scornful of "put it on the blockchain" as the cure.

Since the book, remote identity checks (a selfie video plus a photo of an ID) have spread, and attackers answer with **deepfakes** and **synthetic identities** stitched from real and invented data. The EU's digital identity wallet (eIDAS 2.0, which member states must offer by the end of 2026) aims to give people a signed, selectively disclosed credential instead.

## Names across cultures and laws

Assumptions about names change at every border:

| Assumption | Where it breaks |
|---|---|
| everyone has a first name and a family name | in parts of South India, Indonesia and Mongolia a single name is common; Icelanders have a patronymic or matronymic, not a surname; Hong Kong names may put an English given name first and a Chinese one last |
| a name never changes | marriage, divorce, gender transition, religious conversion, fleeing an abusive partner, and in some cultures having children |
| you may use any alias | some countries forbid aliases or require them to be registered |
| an ID number is stable | a German ID card number changes with each new card; an Icelandic one is birth date plus digits, for life, and appears in bank account numbers |
| everyone can get ID | registration is political: groups are left unregistered or made stateless, and the UN goal of legal identity for all is far from met |

The book's examples include a professor who published under her own name but was on the payroll under her married one, so the publication tracker asked her every year why she had published nothing; and the UK **Windrush** scandal, where legal residents were deported for lacking paperwork. The engineering rule: **a service ID is not a legal identity**. Governments keep trying to merge the two, and it keeps causing pain.

## Meaning, uniqueness and stability

| Property | Trap | Example or rule |
|---|---|---|
| **meaning changes** | switching the key from account number to name and address links accounts nobody meant to link | a bank merged a customer's accounts and sent a private account's statement to his spouse; anonymous transport and loyalty cards get linked to bank cards over time |
| **uniqueness** | two things share a "unique" number | a bank took transaction numbers from pre-printed forms; a correction payment reused the number and SWIFT dropped it as a duplicate |
| **reuse** | an expired name gets a new owner | expired domains bought by criminals still receive email and trust; names derived from hashes of keys can never be reused |
| **stability** | addresses change | in a key directory, changed email addresses, not lost keys, caused almost all updates. Big email providers don't reissue addresses; many others do |
| **composite names** | "email + card number" as a customer ID | people have several of each |
| **scope** | the more uses a credential lists, the sooner it goes stale | Kent's law |

**Pseudonyms** are healthy: separate names for separate contexts keep a teenager's posts away from a job search, and a per-shop email address reveals who leaked or sold it. Some names come with **legal limits** on use (the US SSN, hospital patient numbers kept separate for research), and the law's definition of a name matters too: in UK law, police access to "communications data" covers a web address only up to the first slash, because the rest (a search query, say) is content.

## Kinds of name

Names refer to far more than people:

| Kind | Example |
|---|---|
| person, and machines acting for them | Alice; Alice's laptop |
| organization, group, role | Acme Ltd; branch accountants; "the officer of the watch" |
| compound principal | Alice **as** manager; Alice **for** Bob (delegation); Alice **and** Bob (both needed) |
| service | an NFS server, a public-key infrastructure |
| channel | a wire, a port, a crypto key |

The usual rule is to treat each role as a **separate principal**: Alice playing games on a laptop should have fewer rights than Alice the administrator. Organizations now separate "Alice in person", "a program on Alice's laptop" and "a program running for Alice in the cloud" (the Access control section covers the mechanisms).

For programs, the modern answer is **workload identity**: instead of a long-lived password or API key, each service gets a short-lived, automatically rotated credential naming what it is. SPIFFE is the open standard (SPIRE is its reference implementation); its credentials, X.509 certificates or JWTs called SVIDs, carry an ID like this:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>spiffe://</code><small>scheme</small></span>
    <span class="part part--1"><code>prod.example.org</code><small>trust domain</small></span>
    <span class="part part--2"><code>/ns/payments</code><small>namespace</small></span>
    <span class="part part--3"><code>/sa/api</code><small>service account</small></span>
  </div>
  <figcaption>A SPIFFE ID names a workload, not a machine or an address</figcaption>
</figure>

Cloud IAM roles for workloads and Kubernetes service accounts follow the same idea, and service meshes use these IDs for mutual TLS between services. Users and programs are covered on Linux in [Identity & access]({{ site.baseurl }}{% link _modules/07-09-identity-and-access.md %}).

Network names are slippery too. **DNS round robin** puts many machines with different addresses behind one name; **anycast** puts many machines behind one address; **VRRP** and Cisco's HSRP move an address (and MAC address) from one router to another on failure. None of these is a fixed one-to-one map.

Incentives explain many tensions: business mostly wants to get paid (your card number), government wants to identify you uniquely (your passport number). For any naming system, decide: open or closed? local or global? does it keep state? And do its operators pay when it fails? As systems grow, scope names carefully, know who controls the names you rely on, and design to stay dependable when they slip.

> **Key idea:** names are local, plural and unstable; identity is a chain of claims linking them, and attackers go for its weakest link. Never let a service ID quietly become a legal identity or a password, and give programs their own short-lived, verifiable names.
