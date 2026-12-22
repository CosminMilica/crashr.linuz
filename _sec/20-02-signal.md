---
title: "Signal"
order: 2
level: crypto-engineering
summary: "How the Signal protocol sets up keys with someone who is offline, heals after a phone is compromised, and tries to hide metadata, and why the hard parts are still identity, endpoints and law."
topics: ["X3DH", "double ratchet", "sealed sender", "metadata"]
takeaways:
  - "Forward secrecy: a key stolen today does not expose past messages; post-compromise security: later messages are safe again."
  - "X3DH lets Alice start a session with sleeping Bob using his published identity key, signed prekey and one-time prekeys."
  - "The double ratchet gives a new key per message: the hash chain gives forward secrecy, each new DH exchange heals a compromise."
  - "The weak spot is whether Alice has Bob's real key: safety numbers, key transparency and registration lock help."
  - "Metadata leaks through contacts, timing and group lists, and most real failures happen at the ends, not in the protocol."
---

## Why messaging needed new crypto

As smartphones spread, people moved from SMS to apps such as WhatsApp, Telegram and Signal: cheaper, with groups, then voice and video. Email encryption with PGP had stayed a niche because key management was too fiddly ([PGP and GPG]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})). A messaging app could ship encryption on by default, and the Snowden revelations created the demand.

**Signal**, a free app started by a developer known as Moxie Marlinspike, set the standard, and its protocol was adopted by WhatsApp and others. Its design starts from an awkward fact: messages are sensitive (affairs, deals, diplomatic intrigue), yet phones are lost, stolen and sent off for screen repairs. One long-lived private key in an app is not enough, so the protocol aims for two properties (the book calls them forward and backward secrecy, names that are used inconsistently in the literature; the terms below are the usual ones today):

| Property | Meaning |
|---|---|
| **forward secrecy** | a key stolen today doesn't expose messages sent earlier |
| **post-compromise security** | after a break-in, security heals: messages sent later are safe again once fresh key exchanges happen |

The protocol has three parts: **X3DH** to agree a first key, the **double ratchet** to derive a fresh key per message, and **contact discovery** to find which of your contacts use Signal. [End-to-end messaging]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %}) gives the one-table summary; this module goes one level deeper.

## X3DH: a handshake with someone asleep

Plain [Diffie-Hellman]({{ site.baseurl }}{% link _sec/05-06-rsa-and-diffie-hellman.md %}) needs both sides online. In the **Extended Triple Diffie-Hellman** protocol, Bob publishes keys in advance to the server:

| Key | Lifetime | Role |
|---|---|---|
| identity key IK | long-term | who Bob is; signs his prekey |
| signed prekey SPK | rotated every so often | the main key Alice combines with |
| one-time prekeys OPK | used once, optional | add extra freshness |
| ephemeral key EK | Alice's, one session | makes each session unique |

Alice fetches Bob's bundle, checks the prekey signature, generates EK, and computes three Diffie-Hellman values, DH(IK<sub>A</sub>, SPK<sub>B</sub>), DH(EK<sub>A</sub>, IK<sub>B</sub>) and DH(EK<sub>A</sub>, SPK<sub>B</sub>), plus DH(EK<sub>A</sub>, OPK<sub>B</sub>) if a one-time prekey was left. Hashing them together gives the shared key SK. Mixing both identity keys authenticates both sides; mixing the ephemeral keys makes the key fresh. The curves are X25519 for key agreement and XEdDSA for signatures.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 322" role="img" aria-label="X3DH: Bob publishes a key bundle to the server. Later Alice fetches the bundle, makes an ephemeral key, computes three or four Diffie-Hellman values and hashes them into the shared key SK. She sends her identity key, her ephemeral key and a first ciphertext through the server. Bob computes the same Diffie-Hellman values, gets the same SK and decrypts.">
    <defs><marker id="x3dh-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 46V318" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V318" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M650 46V318" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M650 84H384" marker-end="url(#x3dh-head)" />
    <path class="edge" d="M380 130H114" marker-end="url(#x3dh-head)" />
    <path class="edge" d="M110 240H646" marker-end="url(#x3dh-head)" />
    <text class="edge-label" x="515" y="74">1. publish bundle</text>
    <text class="edge-label" x="245" y="120">2. fetch bundle</text>
    <text class="edge-label" x="380" y="230">3. IK, EK, prekey id, ciphertext</text>
    <g class="node node--proc"><rect x="40" y="6" width="140" height="40" rx="8" /><text x="110" y="26">Alice</text></g>
    <g class="node node--muted"><rect x="310" y="6" width="140" height="40" rx="8" /><text x="380" y="26">server</text></g>
    <g class="node node--proc"><rect x="580" y="6" width="140" height="40" rx="8" /><text x="650" y="26">Bob</text></g>
    <g class="node node--call"><rect x="10" y="152" width="200" height="56" rx="8" /><text x="110" y="170">new EK, 3-4 DH</text><text x="110" y="191">hash them: SK</text></g>
    <g class="node node--ok"><rect x="550" y="260" width="200" height="56" rx="8" /><text x="650" y="278">same DH: SK</text><text x="650" y="299">decrypt</text></g>
  </svg>
  <figcaption>Bob can be offline: his prekeys on the server stand in for his half of the exchange</figcaption>
</figure>

*Update:* in 2023 Signal upgraded X3DH to **PQXDH**, which adds a post-quantum key encapsulation (ML-KEM, then called Kyber) to the bundle, so recorded traffic stays safe even if a quantum computer later breaks elliptic curves ([Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %})).

## The double ratchet

Once Alice and Bob share SK, the **double ratchet** turns it into a stream of message keys. It has two mechanisms:

- **Symmetric ratchet.** Each side keeps a sending chain and a receiving chain. For every message, a key derivation function (a one-way hash) turns the chain key into a message key and a new chain key. Old keys are deleted, and you can't run a hash backwards, so a thief can't recover earlier messages: forward secrecy.
- **Diffie-Hellman ratchet.** Every message carries a new DH public key. When the conversation changes direction, the new DH output is mixed into a root key, which starts fresh chains. A thief who copied the keys at one moment is locked out again as soon as a new DH exchange happens: post-compromise security.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="Each new turn of the conversation brings a new Diffie-Hellman output, which goes into the root KDF to make a new chain key. For each message, the chain KDF turns the chain key into a one-time message key and the next chain key.">
    <defs><marker id="ratchet-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M119 58H159" marker-end="url(#ratchet-head)" />
    <path class="edge" d="M279 58H319" marker-end="url(#ratchet-head)" />
    <path class="edge" d="M439 58H479" marker-end="url(#ratchet-head)" />
    <path class="edge" d="M599 58H639" marker-end="url(#ratchet-head)" />
    <path class="edge" d="M540 86V112H380V88" marker-end="url(#ratchet-head)" />
    <text class="edge-label" x="140" y="20">each turn</text>
    <text class="edge-label" x="460" y="132">next message</text>
    <g class="node node--call"><rect x="1" y="30" width="118" height="56" rx="8" /><text x="60" y="48">new DH</text><text x="60" y="69">output</text></g>
    <g class="node node--proc"><rect x="161" y="30" width="118" height="56" rx="8" /><text x="220" y="58">root KDF</text></g>
    <g class="node node--proc"><rect x="321" y="30" width="118" height="56" rx="8" /><text x="380" y="58">chain key</text></g>
    <g class="node node--proc"><rect x="481" y="30" width="118" height="56" rx="8" /><text x="540" y="58">chain KDF</text></g>
    <g class="node node--ok"><rect x="641" y="30" width="118" height="56" rx="8" /><text x="700" y="58">message key</text></g>
  </svg>
  <figcaption>Two ratchets: a hash step per message, a DH step per turn. Each message key is used once and deleted</figcaption>
</figure>

The real details are fiddlier, because messages arrive out of order: a phone keeps keys for skipped messages for a while. The aim is that an opponent must compromise Alice's or Bob's phone **continuously** to keep reading their traffic.

*Update:* in 2025 Signal added a post-quantum ratchet based on ML-KEM (SPQR) that runs alongside the double ratchet, giving post-quantum forward secrecy and healing as well; Signal calls the combination the triple ratchet.

## The weak spot: is that really Bob?

All of this assumes Alice got Bob's real identity key. If Charlie controls the server and hands Alice his own key, the maths protects Charlie's eavesdropping. Some intelligence agencies attack messaging this way.

- **Ghost users.** Apple's iMessage sends a keyring with one key per device. In 2018 two GCHQ officials, Ian Levy and Crispin Robinson, proposed that providers be legally compelled to add a silent law-enforcement key to a target's keyring. Signal's defence is to be open source, so that a silent extra member is easier to spot, and to show a **safety number** users can compare.
- **Key transparency** *(update)*: WhatsApp (2023) publishes users' keys in an auditable log, and Apple added iMessage Contact Key Verification (2023), so a key swapped by the server can be detected without users comparing numbers by hand.
- **Stealing the account.** Charlie can also take over Bob's phone or number: hack or steal the phone, intercept SMS codes through SS7, or **SIM swap** Bob's number ([Phones as second factors]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %})). Signal's **registration lock** PIN stops a new handset from taking over the number without it.
- **State opponents** have phone exploits and SS7 access. If they are in your threat model, the book's advice is a phone whose number they don't know, never carried switched on alongside a phone they know is yours, or the two location traces will be correlated ([Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})).

## Metadata

Much of the value of interception comes from **metadata**: who talked to whom, and when. For a whistleblower, what matters is the **anonymity set**, the people who will be suspected along with you ([Privacy set and anonymity set]({{ site.baseurl }}{% link _sec/11-06-anonymity-gap.md %})). A senior official who is one of ten people who knew the story may be the only one of the ten who uses Signal. For a union organiser among hundreds of low-level targets, Signal does help against systematic mapping of contacts.

| Leak | Problem | Signal's answer |
|---|---|---|
| **contact discovery** | apps upload your address book to see who else uses them, handing the provider your social graph. Signal's early hashed phone numbers didn't help: researchers enumerated all 505 million US numbers with 100 accounts in 25 days and found 2.5 million Signal users | private contact discovery inside a hardware enclave (enclaves are covered later in this section) |
| **joining is visible** | when you install Signal, your contacts who use it are told ("Fred is about to leak something?") | none; *update:* since 2024, usernames let you hide your phone number from people you message |
| **who sends to whom** | the server must know the recipient | **sealed sender** (2018): the sender's identity goes inside the encrypted envelope, so the server sees only the recipient. *Update:* researchers showed in 2021 that delivery receipts and timing can still link senders statistically |
| **group membership** | the server could keep member lists | private groups (2020): the server stores encrypted member lists, and members prove membership with anonymous credentials, so members know each other but the server doesn't |
| **stored data** | undelivered messages, profiles, backups | messages deleted after delivery; profile data encrypted; a PIN-protected backup of contacts held in an enclave |

None of this stops a **disloyal member** of your group from forwarding what you say.

## Governance

In July 2020 a Signal update made users choose a PIN, to keep each user's contacts encrypted in an enclave for recovery on a new phone. It caused an outcry: users feared message content would be stored, or that the PIN was too weak, or disliked any central data at all. It also raised a bigger question: should millions depend on an app whose chief maintainer used a pseudonym and whose money came partly from government and partly from a billionaire (WhatsApp co-founder Brian Acton)? And what if a secret court order forced Signal to keep traffic records and lie about it? That leads to anonymity, in the next module.

*Update:* Marlinspike stepped down as CEO in 2022; the nonprofit Signal Foundation is run by a president, Meredith Whittaker, and funded mostly by donations.

## Since 2020

| Development | What changed |
|---|---|
| **default encryption** | WhatsApp has been end-to-end encrypted since 2016; Facebook Messenger made it the default for personal chats in late 2023; Google Messages uses the Signal protocol for RCS chats; Apple moved iMessage to the post-quantum **PQ3** protocol in 2024. Telegram is still not end-to-end encrypted by default (only "secret chats") |
| **MLS** | the IETF's Messaging Layer Security (RFC 9420, 2023) uses a tree of keys so that groups of thousands can update keys efficiently; the GSMA's RCS standard adopted it for cross-platform end-to-end encryption in 2025 |
| **interoperability** | the EU Digital Markets Act obliges designated "gatekeeper" messengers (WhatsApp and Messenger) to let other apps exchange messages with their users; Meta requires partners to offer comparable encryption. Every bridge is a new place where keys and metadata are handled |
| **the March 2025 group chat** | senior US officials planned strikes in Yemen in a Signal group to which the national security adviser had accidentally added a journalist. The crypto worked; the failure was who was in the group, and using a consumer app for classified work. Weeks later TeleMessage, a modified Signal clone some officials used for record keeping, was hacked and archived messages were exposed |
| **EU "chat control"** | a 2022 Commission proposal to fight child sexual abuse material would have let authorities order services, including end-to-end encrypted ones, to scan messages, which in practice means **client-side scanning** on the phone. Cryptographers (the author among them) objected that it breaks the security promise for everyone. The Parliament excluded encrypted services, and in late 2025 the Council agreed a position without mandatory scanning; the final text was still being negotiated after that |
| **UK Online Safety Act 2023** | the regulator Ofcom can require a service to use "accredited technology" to find child abuse material, even in private messages. The government said it would not use the power until that is technically feasible; Signal and WhatsApp said they would leave the UK rather than weaken encryption |

> **Note:** end-to-end encryption moves the attack to the ends: the phone, the account, the group membership list, the backup and the archive. Most real Signal failures since 2020 happened there, not in the protocol.

> **Key idea:** Signal's ratchets make a stolen key worth little: fresh keys per message, and security that heals after a compromise. What crypto can't fix is knowing who is really on the other end, who is in the group, and what the metadata and the law reveal.
