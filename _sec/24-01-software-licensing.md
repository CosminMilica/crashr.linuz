---
title: "Software licensing"
order: 1
level: copyright-drm
summary: "How software went from free to paid, the copy-protection tricks of the 1980s (dongles, bad sectors, license servers, fingerprints), why vendors gave up, and how law, online activation and subscriptions replaced them."
topics: ["copy protection", "dongle", "license server", "SaaS"]
takeaways:
  - "If the secret lives on a machine the attacker owns, the attacker wins in the end."
  - "Time bombs, dongles, bad sectors and fingerprints were all beaten by running the program under a debugger and removing the check."
  - "Vendors kept something vital out of reach (dongle, licence server, cloud) or fell back on law, convenience and price."
  - "Patch Tuesday, audits and online activation moved the weight from tricks to law and accounts."
  - "Subscriptions are the logical end of that road: switching is hard and features vanish when you stop paying."
---

## Why this chapter still matters

The copyright wars of the 1990s and 2000s are mostly over. The book's verdict is that the technology industry won: power in music and film passed from record labels and studios to Apple, Spotify, Amazon and Netflix, and amid all that Amazon came to dominate books. People stopped copying discs and began streaming from servers where subscriptions are easy to manage.

So why read it? Because the same techniques live on: ebooks, FairPlay, DRM in your browser, anti-cheat in games, self-protecting banking apps, and accessory control that locks printers to cartridges. And the fights taught the field some lasting lessons. The one this chapter keeps returning to: **if the secret lives on a machine the attacker owns, the attacker wins in the end**.

Copyright law also sits next to censorship. Both keep information away from people: copyright from those who haven't paid, censorship from those who aren't trusted. A filter built to block pirated files can block other things too. The DMCA (US, 1998) and the EU's copyright directives gave special legal protection to the *mechanisms* that enforce copyright, and those laws have since been used for much else, from taking down phishing sites to stopping cartridge refills and device repair (see [Worth protecting]({{ site.baseurl }}{% link _sec/18-09-worth-protecting.md %})).

## From free to paid

| Era | How software was sold | Piracy problem? |
|---|---|---|
| 1950s to 60s | given away with the hardware, or shared among users; computer **bureaux** sold you the service, not the program | none: hardware was the cost |
| late 1960s | minicomputers; vendors charge for the operating system; system houses sell whole bespoke systems | small |
| mid 1970s | packages: software written for one bakery is parametrised and sold to many | disputes were mostly about staff leaving with code |
| late 1970s to 80s | microcomputers: a mass market of software that needs no technical support to install | real, and the industry noticed |

Two notes. First, the early copyright disputes were about *who wrote what*. Investigators looked for **birthmarks**: details of how something was implemented, such as the order of register pushes in assembly code. That grew into stylometry (identifying authors from style), plagiarism detectors, and today's research on identifying malware authors from their coding habits. Second, a famous 1976 open letter from Bill Gates complained that most hobbyists had not paid for his BASIC. Appeals to fair play only get so far.

## Copy protection, 1980s style

Minicomputers had a processor serial number to tie software to. Micros did not. Vendors tried three ways to get a unique thing to bind to: add one, create one, or use what already exists.

| Technique | How it works | Weak point |
|---|---|---|
| **Time bomb** | the program stops every few months with an encrypted fault code; customer phones the vendor, who supplies a password if the licence is paid | fine against clerks, easy for anyone who understands it |
| **Dongle** | a plug-in device: the simplest holds a serial number, most answer a challenge-response, the best run a vital part of the program | costs money; several dongles conflict; vital code inside is uncopiable |
| **Bad sector or odd master disk** | critical code written to a deliberately damaged sector, or the program demands an unusual "key" diskette | normal copy tools fail, special copiers don't |
| **Licence server** (from 1988) | one machine acts as a shared dongle on a company network, so you can buy "20 users at once" and several vendors can share one server | the application can still be patched |
| **Machine fingerprint** | hash the expansion cards, memory size, disk controller serial numbers; if too much changes, phone the helpline | ad trackers use the same idea to this day |
| **Psychology** | your name and company shown on screen; a university's name and serial number in each downloaded paper | discourages casual sharing, not a pirate (this is *copyright marking*, covered later in this section) |

A distinction matters here: protecting the **copy** versus protecting the **master**. Users usually have a legitimate wish to make a backup, but not to make copies *of the copies*. That is **copy generation control**, and it comes back with video and watermarks.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="Two ways to protect a program. Top: the protection check and the valuable code both run on the user's machine, so an attacker with a debugger removes the check and the program runs unprotected. Bottom: the valuable code runs in a dongle, a licence server or the cloud, so removing the check leaves nothing that works.">
    <defs><marker id="swl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="190" y="96">check and code on the user's machine</text>
    <g class="node node--proc"><rect x="10" y="26" width="140" height="44" rx="8" /><text x="80" y="48">start</text></g>
    <g class="node node--call"><rect x="220" y="26" width="170" height="44" rx="8" /><text x="305" y="48">copy check</text></g>
    <g class="node node--proc"><rect x="460" y="26" width="140" height="44" rx="8" /><text x="530" y="48">program</text></g>
    <path class="edge" d="M150 48H218" marker-end="url(#swl-head)" />
    <path class="edge" d="M390 48H458" marker-end="url(#swl-head)" />
    <path class="edge" d="M150 30C200 4 420 4 458 30" stroke-dasharray="6 5" marker-end="url(#swl-head)" />
    <text class="edge-label" x="540" y="96">dashed: debugger skips the check</text>
    <g class="node node--muted"><rect x="620" y="26" width="90" height="44" rx="8" /><text x="665" y="48">pirated</text></g>
    <path class="edge" d="M600 48H618" marker-end="url(#swl-head)" />
    <text class="edge-label" x="190" y="212">valuable code out of the attacker's reach</text>
    <g class="node node--proc"><rect x="10" y="142" width="140" height="44" rx="8" /><text x="80" y="164">start</text></g>
    <g class="node node--proc"><rect x="220" y="142" width="170" height="44" rx="8" /><text x="305" y="164">local stub</text></g>
    <g class="node node--ok"><rect x="460" y="142" width="250" height="44" rx="8" /><text x="585" y="164">dongle / server / cloud</text></g>
    <path class="edge" d="M150 164H218" marker-end="url(#swl-head)" />
    <path class="edge" d="M390 164H458" marker-end="url(#swl-head)" />
    <text class="edge-label" x="424" y="132">needs it</text>
    <text class="edge-label" x="360" y="236">removing the check removes nothing the program needs</text>
  </svg>
  <figcaption>A check can be patched out; code that runs somewhere else cannot</figcaption>
</figure>

The generic attack on all of these is the same: run the program under a **debugger** and remove the calls to the protection routines. Hobbyists did it for sport and raced to publish "cracked" versions first. Even people who had paid preferred the cracked copies, which they could back up and which crashed less. The defence is to keep something critical out of the attacker's reach: in a dongle, on a licence server, nowadays in the cloud. This is one reason why closed platforms such as games consoles and the iPhone run only **signed code** (compare [Apple & Android]({{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %})).

> **Note:** vendors sometimes added nasty surprises for suspected pirates, such as a program that trashed its own disk when it detected a debugger. A protection that can destroy a legitimate user's data is a liability: expect bugs, false alarms and lawsuits.

## Why vendors gave up on technical protection

In the late 1980s the market split. **Games** moved to hardware protection and ended up on closed consoles with proprietary cartridges. Since buyers care about the sticker price more than lifetime cost, it pays to subsidise the console and earn the money on software; the same logic gave **accessory control** (printers and cartridges, covered in the last modules of this section). **Business software** moved from dongles to licence servers for high-value products such as CAD, often sold with support.

For mass-market software, vendors mostly stopped:

- Without dongle hardware doing real work, the scheme will be defeated by people for whom it's a puzzle, and the cracked version will be posted anonymously.
- Protection is a nuisance: dongles collide, backups and recovery break, and tools from different vendors stop coexisting.
- Is the licence tied to the user (so it moves to a new machine) or to the machine (so you can sell the computer with the software)? Both are common, and schemes that forced one broke the other.
- Viruses made firms clean up their software estate, so casual copying was no longer tolerated, and antivirus tools disliked the non-standard system tricks protection used.
- Home users make casual use and throw the product away rather than pay.
- **A certain amount of sharing is good for business.** People who get a pirated tool and like it often buy it or persuade their employer to. In 1998 Gates said that if people in China were going to use unlicensed software, he wanted it to be Microsoft's.
- **Competition cut prices.** Borland's Turbo Pascal in 1983 cost under $50, beat the $500 compilers and came with a decent manual. "Pile it high and sell it cheap" beat protection.

## Law, audits and activation

The industry then turned to law. IBM had already decided in 1969, when it unbundled software from hardware, to rely on law rather than technical protection. From 1988 Microsoft and trade bodies such as the Business Software Alliance prosecuted large firms and sent audit demands to smaller ones. Copyright infringement is typically a crime only at commercial scale, so suing individuals for a few dollars is uneconomic, but against a large company it can pay.

The law also sets limits. In 1993 an English software director was convicted under the Computer Misuse Act after he used a lock-out mechanism in his own software to force payment of a disputed invoice. Protecting your property does not license you to disable the customer's business.

Three developments moved the weight off clever tricks:

1. **Licence servers** for the huge corporate customers that pay most of the money, where unlicensed use became unattractive after a few firms were sued.
2. **Patch Tuesday** (2003): once security fixes mattered, running unlicensed software, and so being cut off from updates, was no longer sensible.
3. **Online registration and activation**: make the product talk to the vendor's website for downloads, rates or updates, and counterfeiting at scale shows up in the serial numbers. When Microsoft got registration working, it found a third of the Office copies sold in Germany were fakes, traced to a factory near Cambridge whose staff mostly believed they were a genuine supplier.

> **Note:** the book's 2008 prediction was that software as a service would be "the ultimate copyright protection", since you cannot buy it, freeze the version or use it offline, and the vendor holds your data too, so lock-in is strong. It is the model the industry has converged on. See [Links and lock-in]({{ site.baseurl }}{% link _sec/08-06-links-and-lock-in.md %}).

## Since 2020

- **Subscriptions took over.** Adobe moved to subscription in 2013, and Microsoft sells Office mostly as Microsoft 365; many products now run partly or wholly in the cloud, where the vendor holds the critical code. Copy protection became account management. The cost is the one the book predicted: switching is hard, prices can rise, and features can disappear when you stop paying.
- **Software copyright in the courts.** In *Google v. Oracle* (2021) the US Supreme Court held that Google's copying of Java API declarations for Android was fair use, without settling whether such interfaces are copyrightable at all.
- Dongles survive in niches (industrial and engineering software, some music tools), and licence servers remain standard in corporate CAD and design software.

> **Key idea:** a protection check that runs on the attacker's machine will eventually be patched out, so vendors either keep something vital out of reach (dongle, server, cloud) or give up and use law, convenience and price. Subscription software is the logical end of that road.
