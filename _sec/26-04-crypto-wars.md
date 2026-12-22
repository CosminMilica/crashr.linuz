---
title: "Crypto wars"
order: 4
level: surveillance
summary: "Thirty years of governments trying to control cryptography: the secret history, DES and Crypto AG, Clipper and key escrow, the 1990s export fight, its second round after Snowden, why exceptional access keeps failing, and today's export controls on crypto, spyware and chips."
topics: ["key escrow", "Clipper", "export control", "exceptional access"]
takeaways:
  - "Governments keep trying to control crypto: weak DES keys, export limits, Clipper escrow, then exceptional access."
  - "Escrow fails for the same reasons: three parties, a central target, scale, jurisdiction and untrustworthy keepers."
  - "Round one ended with the EU signature directive and US export relaxation in 2000, but weak export crypto lingered for decades."
  - "After Snowden, end-to-end encryption spread by default and escrow returned as ghost proposals and client-side scanning."
  - "Controls on crypto, spyware and chips share a flaw: software crosses borders freely, so the rules catch researchers and defenders."
---

## Back story: controlling crypto is old

In the mid-19th century many countries banned ciphers in telegrams, and some banned all but approved languages. Prussia made operators keep plaintext copies. The excuse was sometimes law enforcement (stopping people from getting horse-race results early), but the real concern was national security. The pattern repeated in the 20th century.

After the Second World War the UK and US agreed to carry on sharing signals intelligence (the **BRUSA** agreement of 1946, later joined by Canada, Australia and New Zealand: the Five Eyes). They agreed to limit the spread of cryptographic equipment and know-how. Until the 1980s the only vendors sold to governments and could be trusted. Export licences were handled quietly, by negotiation with officials. The officials steered buyers to weak crypto, or to equipment with a **back door** (a "red thread"), and could discourage a domestic seller with threats to contracts or red tape.

**Crypto AG** shows the end state. This Swiss maker of cipher machines sold to dozens of governments. In 1992 its salesman Hans Bühler was arrested in Iran, which suspected that its traffic had been readable. It later emerged that the firm was secretly owned by US and German intelligence, and that its machines were weakened so the owners could read the traffic of customers, including during the 1982 Falklands war. (This surfaced fully in 2020; see [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %}).)

## DES and the academics

By the 1970s banks wanted a respectable cipher, but the NSA did not want a strong one adopted abroad. The compromise was the **Data Encryption Standard** (DES; see [Block ciphers]({{ site.baseurl }}{% link _sec/05-03-block-ciphers.md %})) with a 56-bit key. The book argues the shortness was deliberate: the NSA then lacked machines for a key search, but the impression that it had them was enough to stop most foreign governments adopting DES. Rotor machines stayed in use abroad, and anyone who encrypted important data with them only marked it as worth collecting. (In 1998 a public machine from the Electronic Frontier Foundation did break DES in a few days.)

A second front was academic research. In the 1970s the NSA harassed researchers; in the 1980s it steered public crypto work towards theory and played down practical work as "done already". One lasting side effect, in the book's account, is that the crypto and computer-security communities drifted apart. By the mid-1990s this had run out of steam: the agencies' own blunders with key escrow showed they weren't far ahead.

## Crypto War 1: Clipper and key escrow

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="A timeline in two rows. Crypto War 1, top row: 1977 DES with a 56-bit key; 1991 PGP published in a book; 1993 the Clipper escrow chip; 1994 Blaze cracks the LEAF; 1999 the EU rejects key escrow; 2000 the US eases export rules. Crypto War 2, bottom row: 2013 Snowden and Bullrun; 2014 iOS 8 encrypts by default; 2015 the Keys Under Doormats paper; 2016 the FBI against Apple; 2018 the Australian assistance law and a ghost-user proposal; 2021 the Bugs in Our Pockets paper on scanning.">
    <defs><marker id="cw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="14">Crypto War 1: export controls and key escrow</text>
    <text class="edge-label" x="380" y="122">Crypto War 2: after Snowden, exceptional access</text>
    <path class="edge" d="M119 59H128" marker-end="url(#cw-head)" />
    <path class="edge" d="M247 59H256" marker-end="url(#cw-head)" />
    <path class="edge" d="M375 59H384" marker-end="url(#cw-head)" />
    <path class="edge" d="M503 59H512" marker-end="url(#cw-head)" />
    <path class="edge" d="M631 59H640" marker-end="url(#cw-head)" />
    <path class="edge" d="M119 167H128" marker-end="url(#cw-head)" />
    <path class="edge" d="M247 167H256" marker-end="url(#cw-head)" />
    <path class="edge" d="M375 167H384" marker-end="url(#cw-head)" />
    <path class="edge" d="M503 167H512" marker-end="url(#cw-head)" />
    <path class="edge" d="M631 167H640" marker-end="url(#cw-head)" />
    <g class="node node--muted"><rect x="1" y="28" width="118" height="62" rx="8" /><text x="60" y="48">1977 DES</text><text x="60" y="70">56-bit key</text></g>
    <g class="node node--proc"><rect x="129" y="28" width="118" height="62" rx="8" /><text x="188" y="48">1991 PGP</text><text x="188" y="70">in a book</text></g>
    <g class="node node--call"><rect x="257" y="28" width="118" height="62" rx="8" /><text x="316" y="48">1993 Clipper</text><text x="316" y="70">escrow chip</text></g>
    <g class="node node--proc"><rect x="385" y="28" width="118" height="62" rx="8" /><text x="444" y="48">1994 Blaze</text><text x="444" y="70">LEAF cracked</text></g>
    <g class="node node--ok"><rect x="513" y="28" width="118" height="62" rx="8" /><text x="572" y="48">1999 EU</text><text x="572" y="70">no escrow</text></g>
    <g class="node node--ok"><rect x="641" y="28" width="118" height="62" rx="8" /><text x="700" y="48">2000 US</text><text x="700" y="70">eases export</text></g>
    <g class="node node--muted"><rect x="1" y="136" width="118" height="62" rx="8" /><text x="60" y="156">2013 Snowden</text><text x="60" y="178">Bullrun</text></g>
    <g class="node node--proc"><rect x="129" y="136" width="118" height="62" rx="8" /><text x="188" y="156">2014 iOS 8</text><text x="188" y="178">encrypted</text></g>
    <g class="node node--proc"><rect x="257" y="136" width="118" height="62" rx="8" /><text x="316" y="156">2015 Keys</text><text x="316" y="178">Doormats</text></g>
    <g class="node node--call"><rect x="385" y="136" width="118" height="62" rx="8" /><text x="444" y="156">2016 FBI v</text><text x="444" y="178">Apple</text></g>
    <g class="node node--call"><rect x="513" y="136" width="118" height="62" rx="8" /><text x="572" y="156">2018 AU Act</text><text x="572" y="178">+ ghosts</text></g>
    <g class="node node--proc"><rect x="641" y="136" width="118" height="62" rx="8" /><text x="700" y="156">2021 Bugs</text><text x="700" y="178">in Pockets</text></g>
    <text class="edge-label" x="380" y="222">the arguments return in new forms each time</text>
  </svg>
  <figcaption>Two rounds of the same argument, thirty years apart</figcaption>
</figure>

**Clipper (1993).** AT&T planned an encrypting phone using Diffie-Hellman and triple DES. The NSA persuaded the Clinton administration to push a different design: a classified cipher, **Skipjack**, in a tamper-resistant chip, with a protocol that kept a spare, **escrowed**, key for agencies. The outcry was loud, and Matt Blaze found a flaw that let users defeat the escrow field; the proposal was dropped. The mechanics are in [Big chips]({{ site.baseurl }}{% link _sec/18-07-big-chips.md %}).

**Renaming.** Several more attempts followed under new names: key recovery, and **trusted third parties** (certification authorities holding clients' private keys), a name that fits the NSA's own definition of a trusted component as one that can break your security. The UK designed an escrow scheme for government, and researchers found flaws in it too.

**The arguments.** Pro-escrow: confidentiality helps criminals, so there must be a way around it. Anti-escrow: privacy needs crypto that nobody can defeat. The book finds reality more complex:

- most uses of crypto are **authentication**, which helps police;
- criminals want to be *unobtrusive*, and in the 1990s an encrypted call drew attention, whereas a prepaid phone didn't;
- most privacy violations come from insiders abusing authorised access;
- the harder problem for police is finding *admissible evidence*, which good authentication also helps.

**The fight over export.** Software with strong crypto counted as a munition in the US. Putting code on a website was treated as exporting it. **Phil Zimmermann** was investigated after his PGP program spread abroad (the case was dropped without charges), and code was printed in books as free speech (see [Signing & blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})). US courts, in *Bernstein v US*, were moving towards treating source code as speech.

**How round 1 ended.**

1. **EU, 1999.** The Electronic Signature Directive banned compulsory licensing of certification authorities. That killed the demand that all private *signing* keys be escrowed. Germany objected that escrowed signature keys would let agencies forge messages, destroying trust in e-commerce, and the EU followed the German line. To appease the US, the EU extended export controls from physical goods to software and other intangibles.
2. **US, 2000.** The administration called a halt and relaxed crypto exports. In the book's account, the agencies agreed to stop pushing for vulnerabilities to be built in and to exploit naturally occurring ones, and the NSA gained a place in the patching cycle (it learns of a reported bug and has a month or two to use it).

Legacy: the weak crypto the rules demanded lingered for decades. It made DVDs easy to rip, cars easier to steal, Bluetooth and many door locks easy to attack (see [Cryptography strength]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %}) and the FREAK-style attacks on "export grade" suites in [Certificates & TLS]({{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %})). Authoritarian states passed their own crypto laws, and the UK's 2000 Regulation of Investigatory Powers Act lets police demand a key or password.

### Why escrow is hard

The book's co-authored 1997 report on key recovery, and its 2015 sequel, give the engineering lessons:

| Problem | Why |
|---|---|
| **three parties, not two** | turning a two-party protocol into a three-party one adds complexity, and so design errors |
| **a central target** | an escrow database or master key attracts every attacker, and thieves and insiders |
| **scale** | a system that needs customised central control becomes a vast project that runs late or fails. The UK scheme derived everyone's private key from their email address, which broke whenever departments were renamed. Officials ended up on private email or consumer cloud services instead |
| **jurisdiction** | if a message crosses France and Argentina, whose warrant counts, and do the NSA and others get a copy too? |
| **the keepers** | agencies have a history of abusing or losing the access they hold. EternalBlue was stolen and misused |

Where escrow is needed, simple and local often works best: in one army, each officer writes a passphrase on paper, seals it, and hands it to a superior's safe, next to the documents it protects. There is no central database to bomb or steal.

## Crypto War 2: after Snowden

The 2013 revelations (see [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})) showed that the agencies had never stopped: they had gone underground, with a programme named Bullrun that cost about $100 million a year to weaken commercial crypto through standards, implementations and supply chains. They also hacked allies' telcos, tapped data-centre links and used legal orders on US firms to read foreigners' data. A UK court ruled in 2015 that obtaining mass data on UK residents this way had been unlawful.

The effects:

- **Providers cleaned up.** Google, Microsoft and Yahoo encrypted internal links, so the only way in was through the front door with a warrant.
- **End-to-end encryption spread.** Apple made iPhones encrypt by default (2014). Messaging apps added E2EE, partly so firms didn't have to handle warrants (see [Signal]({{ site.baseurl }}{% link _sec/20-02-signal.md %})).
- **Jurisdiction became the theme.** The UK worked on faster access to US data (see the CLOUD Act in the previous module). Other countries chose **data localisation**: India for BlackBerry messages, China by banning foreign platforms, and many states for financial data.
- **Escrow returned as "exceptional access".** The FBI and GCHQ argued that messaging providers should add law enforcement as a silent **ghost** participant in a conversation under warrant. A 2015 report, *Keys Under Doormats*, explained why the 1990s problems come back when you mandate access to *data* rather than keys, and why it is now worse: more dependence on the Internet, and features such as forward secrecy would have to go.

**San Bernardino (2016).** The FBI tried to make Apple build a version of iOS that would unlock a terrorist's locked iPhone. Apple fought in court. The FBI found a commercial exploit and dropped the case. (Details in [Big chips]({{ site.baseurl }}{% link _sec/18-07-big-chips.md %}).)

**The ghost proposal (2018).** Two GCHQ officials suggested adding a government key silently to the target's conversation. It would work in some systems (for example one where the server controls group membership) but not others. Bruce Schneier objected that the property is a bug being fixed with transparency tools, and mandating it would stop the fix.

**Even the wiretap system is a target.** In 2010 Chinese hackers got into Google's system for servicing wiretap requests, apparently to learn which of their agents the US was watching. In 2024, the Salt Typhoon intrusions into US carriers (see [Signalling & switches]({{ site.baseurl }}{% link _sec/22-02-signalling-and-switches.md %})) reached lawful-intercept systems again, and US agencies advised people to use end-to-end encrypted messaging.

### Since 2020

| Development | What it shows |
|---|---|
| **Client-side scanning** | in 2021 Apple proposed scanning photos on the device for child-abuse images and, after heavy criticism, dropped the plan in 2022 (see [Processing & providers]({{ site.baseurl }}{% link _sec/26-03-algorithms-and-providers.md %})). The same year a group of cryptographers and security researchers, including the book's author, published *Bugs in Our Pockets*, arguing that scanning on the device is exceptional access under another name |
| **Laws** | Australia's 2018 Assistance and Access Act and the UK's Investigatory Powers Act (amended 2024) let authorities order firms to give technical help, including notices that firms may not disclose |
| **EU and UK child-safety rules** | the EU "chat control" proposal and the UK Online Safety Act's powers over private messages are covered in [Signal]({{ site.baseurl }}{% link _sec/20-02-signal.md %}). Both are contested. Supporters point to child-protection duties; critics say any scanning of encrypted messages weakens everyone |
| **Apple's UK withdrawal (2025)** | covered in [Disk encryption]({{ site.baseurl }}{% link _sec/20-01-disk-encryption.md %}) |

## Export control

**What it is.** International agreements bind most governments to control exports of dual-use goods, those with civil and military uses. **COCOM** was the Cold War body; since 1996 the **Wassenaar Arrangement** has done the job. In the EU a regulation requires member states to license dual-use exports. Cryptanalytic products fall under the military regime; software that merely uses cryptography falls under dual-use.

**What the book objects to.** In the 1990s European researchers could publish crypto software, while US ones were constrained by the arms-export rules. After US lobbying the EU extended controls to **intangibles**, so that software and technical data count as exports. The book says this turned tens of thousands of academics and small companies into unwitting lawbreakers, because exporting includes giving away code or sharing a script, and that this makes them open to pressure from agencies. The book's workaround is to publish on a website (a "public domain" exemption) and to rely on the fact that whoever clicks the link does the exporting. The same rules cover items such as ion-beam workstations used in hardware attack research. National open general licences exist, but you need to understand and file them.

**The Syria case (2012).** NGOs asked the UK government to stop a British company selling bulk surveillance equipment to the Assad government, arguing that it belonged on the military list. The government resisted, partly for intelligence reasons, and the issue faded. A side effect the book blames on the same row: the UK **ATAS** scheme, which makes graduate students from some countries get clearance before studying sensitive subjects.

### Since 2020: from crypto to spyware and chips

Export control has widened from encryption to the tools of surveillance, and to computing power itself.

| Year | Move |
|---|---|
| 2013 | Wassenaar added intrusion software and network-surveillance equipment. The first wording caught legitimate security research and was later narrowed |
| 2021 | the **Pegasus Project** reported that NSO Group's spyware had been used against journalists, activists and politicians (see [App stores & beyond]({{ site.baseurl }}{% link _sec/22-09-app-store-and-beyond.md %}) for how the exploits worked). In November the US put NSO Group and another spyware firm, Candiru, on its **Entity List**, restricting US exports to them |
| 2021 | the EU's **dual-use regulation recast** (Regulation 2021/821, in force from September 2021) added cyber-surveillance items and human-rights criteria to the licensing decision |
| 2022 | the US restricted exports of advanced AI chips and chip-making equipment to China, tightened in 2023. The goal is military and surveillance capability, not just weapons |
| 2023 | the US added other spyware vendors, including Intellexa and Cytrox, to the Entity List; a US executive order restricted federal agencies from using commercial spyware that poses risks to security or human rights. In 2024 the UK and France launched the **Pall Mall Process** to set norms for the commercial spyware market |

> **Note:** controls on spyware, crypto and chips share a weakness: the thing controlled is software or a design that crosses borders freely, so enforcement falls on companies and researchers, and a rule written for one threat can catch the people who defend against it.

> **Key idea:** governments repeatedly tried to get access to encrypted data by controlling exports, escrowing keys or mandating exceptional access, and each time the engineering objections were the same: more complexity, central targets, jurisdiction conflicts, and a hole that others use too. The argument now returns as scanning on the device, and export control has moved from ciphers to spyware and chips.
