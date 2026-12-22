---
title: "Email"
order: 3
level: network-attack
summary: "Why email is easy to read and easy to forge: STARTTLS and MTA-STS against interception, SPF, DKIM and DMARC against forged senders, how the spam business runs, and phishing at scale."
topics: ["MTA-STS", "SPF", "DKIM", "DMARC"]
takeaways:
  - "SMTP is neither encrypted nor authenticated by default, giving two problems: bulk interception and bulk forged mail."
  - "Protect the hops, not end to end: STARTTLS is opportunistic, MTA-STS and DANE force TLS, and PGP never caught on."
  - "SPF lists allowed servers, DKIM signs the message, and DMARC needs one of them to pass aligned with the visible From."
  - "DMARC proves mail came from the From domain, not that it is honest; lookalike domains pass perfectly."
  - "Business email compromise costs most; defend with call-back on a known number and verified payment processes."
---

## Two problems

The email standard, **SMTP**, was built for a friendly network. By default mail is neither encrypted nor authenticated, which gives two security problems:

| Problem | Who exploits it | Main countermeasure |
|---|---|---|
| **bulk interception**: anyone who watches the network or a mail server reads it | states, rogue admins | encryption between servers, and concentration at big providers |
| **bulk unwanted mail**: anyone can claim any sender | spammers, phishers, fraudsters | sender authentication plus machine-learning filters |

## Against interception

End-to-end encryption with **PGP** or GPG never caught on outside small groups such as sysadmins and malware researchers. It is a pain to use, and network effects work against it: it's useless unless your friends use it too. Worse, a small group that encrypts stands out; dissidents and spies need anonymity more than confidentiality (see [Tor]({{ site.baseurl }}{% link _sec/20-03-tor.md %})).

What works instead protects the hops:

| Mechanism | What it does | Weakness |
|---|---|---|
| **STARTTLS** | mail servers upgrade their SMTP connection to TLS, widely since the Snowden revelations | opportunistic: a man in the middle can strip the upgrade offer, as reported in some less democratic countries |
| **MTA-STS** | the receiving domain publishes, over HTTPS, a policy "deliver to me only over TLS with a valid certificate"; senders cache it | trust on first use: the first fetch can be blocked |
| **DANE** | puts the mail server's certificate (or its hash) in DNS, signed with DNSSEC | needs DNSSEC, which Google refused to depend on; popular in Germany and the Netherlands |
| **webmail** | most personal mail sits at a few big providers, reached over TLS with certificate pinning and transparency | the provider can read it and must answer warrants, like any outsourced service |

*Update:* Microsoft added DANE support to Exchange Online (outbound in 2022, inbound from 2024), so both standards now have big-provider backing. **TLS-RPT** reports let a domain see when senders fail to reach it securely.

## Proving who sent it

Spam has two parts: legal but unwanted marketing (users often hit "report spam" rather than unsubscribe) and criminal floods, mostly from botnets. Just as DDoS bots forge IP addresses, spam bots forge sender addresses. The big providers fight forgery with records the sending domain publishes in its own DNS:

| Mechanism | What it binds | How | Breaks when |
|---|---|---|---|
| **SPF** | the sending server to the domain | a DNS list of IP addresses allowed to send for the domain (no key, despite what the book says) | mail is forwarded, since the forwarder's IP isn't on the list |
| **DKIM** | the message to the domain | the sending server signs selected headers and the body; the public key is in DNS | a mailing list edits the subject or adds a footer. Spammers can also **replay** one signed message from a big provider; receivers cache signatures and drop ones seen too often |
| **DMARC** | the visible `From:` to the checks above | passes if SPF or DKIM passes **for the same domain** as `From:` (alignment); the owner's policy says what to do with failures, and receivers send reports | the domain owner never moves beyond "monitor only" |
| **ARC** | the results seen by a forwarder | mailing lists and forwarders sign what they saw before they changed the mail | the receiver must trust the forwarder |
| **ML filters** | everything else | trained on authentication results, content, reputation and users' "spam" clicks | tastes differ: one user's spam is another's offer |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 206" role="img" aria-label="An arriving message is checked two ways: SPF asks whether the sending IP address is on the domain's list, and DKIM asks whether the signature verifies with the key in DNS. DMARC then asks whether either check passed for the same domain as the visible From address. If so the mail is delivered to filtering; if not, the domain owner's policy says to deliver anyway, quarantine it or reject it.">
    <defs><marker id="dmarc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 100L198 56" marker-end="url(#dmarc-head)" />
    <path class="edge" d="M152 120L198 164" marker-end="url(#dmarc-head)" />
    <path class="edge" d="M401 56L438 98" marker-end="url(#dmarc-head)" />
    <path class="edge" d="M401 164L438 122" marker-end="url(#dmarc-head)" />
    <path class="edge" d="M581 98L638 52" marker-end="url(#dmarc-head)" />
    <path class="edge" d="M581 110H638" marker-end="url(#dmarc-head)" />
    <path class="edge" d="M581 122L638 168" marker-end="url(#dmarc-head)" />
    <text class="edge-label" x="592" y="62">pass</text>
    <text class="edge-label" x="598" y="168">fail</text>
    <text class="edge-label" x="505" y="78">aligned with From?</text>
    <g class="node node--muted"><rect x="1" y="88" width="150" height="44" rx="8" /><text x="76" y="110">mail arrives</text></g>
    <g class="node node--proc"><rect x="200" y="24" width="200" height="44" rx="8" /><text x="300" y="46">SPF: IP listed?</text></g>
    <g class="node node--proc"><rect x="200" y="152" width="200" height="44" rx="8" /><text x="300" y="174">DKIM: sig valid?</text></g>
    <g class="node node--call"><rect x="440" y="88" width="140" height="44" rx="8" /><text x="510" y="110">DMARC</text></g>
    <g class="node node--ok"><rect x="640" y="20" width="119" height="44" rx="8" /><text x="699" y="42">filters</text></g>
    <g class="node node--muted"><rect x="640" y="88" width="119" height="44" rx="8" /><text x="699" y="110">quarantine</text></g>
    <g class="node node--call"><rect x="640" y="156" width="119" height="44" rx="8" /><text x="699" y="178">reject</text></g>
  </svg>
  <figcaption>On failure, the domain owner's DMARC policy picks quarantine, reject, or (with p=none) normal delivery</figcaption>
</figure>

A DMARC policy is a DNS text record at `_dmarc.example.com`:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>v=DMARC1;</code><small>version</small></span>
    <span class="part part--2"><code>p=reject;</code><small>policy on failure</small></span>
    <span class="part part--3"><code>adkim=s;</code><small>strict alignment</small></span>
    <span class="part part--4"><code>rua=mailto:dmarc@example.com</code><small>where reports go</small></span>
  </div>
  <figcaption>Start with p=none and read the reports, then tighten to quarantine and reject</figcaption>
</figure>

> **Note:** DMARC proves that mail came from the domain in `From:`, not that the domain is honest. A crook who registers `examp1e-payments.com` can pass SPF, DKIM and DMARC perfectly, and mail from a hijacked real account passes too.

## The spam business

The criminal side of spam is a specialised business run by a few large gangs, and its volume has been "lumpy" since the mid-2000s: big campaigns, then quiet. As of 2020 a typical operation stole IP address space with false BGP announcements (see [Routes & names]({{ site.baseurl }}{% link _sec/21-01-routes-and-names.md %})), registered thousands of domains and sent a few hundred messages from each before the filters learned to block them.

Spam works on tiny margins: a 2008 study that infiltrated the Storm botnet found about one sale per 12.5 million pharmacy spams, profitable only because sending is almost free. A 2011 follow-up found that most spam-advertised sales were paid through just three banks, a **chokepoint** worth more than chasing senders (see [Cybercrime economics]({{ site.baseurl }}{% link _sec/08-09-cybercrime-economics.md %})).

## Phishing at scale

Spam filters are good at bulk junk; phishing is designed to look like normal mail. (How people are fooled and how phishing-resistant login stops it is in [Phishing & opsec]({{ site.baseurl }}{% link _sec/03-06-phishing.md %}); fake supplier invoices in [Fraud & insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %}).) On the network side, the tricks are about getting past the filters:

| Technique | Why filters miss it | Defence |
|---|---|---|
| **lookalike domains** | freshly registered, fully authenticated | new-domain reputation, "external sender" banners, brand monitoring |
| **compromised accounts** at a real supplier | passes every check, often continues a real thread | call-back on a known number before paying; MFA at the supplier |
| **legitimate services** as hosts (cloud storage, form builders, URL shorteners) | the link domain is trusted | time-of-click link checking, sandboxing |
| **QR codes** in mail or PDFs ("quishing") | there's no clickable link to scan, and the victim opens it on a phone outside corporate protection | image analysis; teach that a QR code is just a link |
| **AI-written lures** | fluent, personalised, in any language, and each one different | authentication and payment processes that don't depend on spotting bad writing |

## Since 2020

- **Big providers enforce authentication.** From February 2024 Gmail and Yahoo require anyone sending more than about 5,000 messages a day to their users to have SPF, DKIM and DMARC (at least `p=none`) with an aligned `From:`, one-click unsubscribe, and a complaint rate below 0.3%. Microsoft's consumer Outlook followed in 2025. DMARC adoption among bulk senders jumped as a result, though many domains still sit at "monitor only".
- **BIMI** lets domains with an enforcing DMARC policy show their verified logo in Gmail and other clients.
- **Business email compromise** (BEC) is the costliest kind of email crime reported to the FBI: close to $3 billion a year in losses reported in each of 2023 and 2024, far more than ransomware payments reported to it.
- **AI and QR codes** changed phishing style, but not its economics: lures got cheaper and better, so defences moved further from "spot the fake" to phishing-resistant login and verified payment processes.

> **Key idea:** email was designed for a trusting network. TLS between servers (backed by MTA-STS or DANE) protects it in transit, and SPF, DKIM and DMARC let a domain stop others forging its name, but none of them can tell an honest sender from a crook with a domain of their own.
