---
title: "Free software"
order: 2
level: copyright-drm
summary: "Free software and open licences (GPL, BSD, Creative Commons), open access in academia, business models beyond selling copies, and what has happened since 2020: supply-chain risk, relicensing, and lawsuits over AI training."
topics: ["GPL", "Creative Commons", "open source", "relicensing"]
takeaways:
  - "GPL copyleft makes modified versions share their source; BSD, MIT and Apache let you build closed products."
  - "Open licences exist so a work with hundreds of authors does not carry hundreds of conflicting copyright claims."
  - "Free-culture and open-access arguments rest on near-zero copying cost; the business moves to services, data or subscriptions."
  - "Open-source supply chains depend on unpaid maintainers: Log4Shell and the xz backdoor made that a security topic."
  - "A licence is a lever and a fork is the counter, as OpenTofu and Valkey show."
---

## Sharing came first

Early software was shared, especially among academics, who built communities of practice around a platform. In the 1970s the book's author wanted IBM mainframes rather than the British government's favoured ICL machines, because other academics had written software for IBM, and porting it was a hassle. Home computers and the PC added hobbyist clubs, diskettes and bulletin boards.

In 1983 IBM began shipping **object code only**, and others followed. That made it hard to understand the platform you depended on. Richard Stallman's reaction in 1985 (a Xerox printer driver whose source he couldn't get) was the GNU project and the Free Software Foundation.

## The licences

**Free software** means users may run it for any purpose, study and change it, and redistribute it, modified or not. "Free as in speech, not as in beer."

| Licence | What it requires | Effect |
|---|---|---|
| **GPL** (copyleft) | anyone who distributes a modified version must publish the source under the same licence | the work stays in the commons; the "viral" property |
| **BSD / MIT / Apache** (permissive) | keep the notice; otherwise use for anything | can be built into closed products |
| **Creative Commons** (2001) | pick the conditions: attribution, share-alike, non-commercial, no derivatives | the same idea for writing, music, images, papers |

Why licences are needed at all: an operating system written by 500 people over 20 years contains 500 copyright claims, and any one of those people could go to court against a user. A clear open licence prevents a thicket of conflicting claims. Proprietary vendors get the copyright in code their employees write (rules vary by country, so get a written agreement).

Linux (1991, GPL) is the base of Android; the BSD line produced FreeBSD and, through Apple, macOS and iOS. Apache (1995) was set up by firms worried that Microsoft would own both ends of the web, and it kept the web open long enough for Google and others to start.

> **Note:** the book says a BSD variant was adapted for Wikipedia. That's not right: Wikipedia text is under Creative Commons Attribution-ShareAlike (and was dual-licensed with the GNU Free Documentation License until 2009).

## Culture builds on culture

The argument extends beyond code. Folk musicians adapt old tunes, DJs sample, novelists reuse plots, comedians recycle jokes. Law written for large corporate rights-holders deals poorly with that, and labels pushed musicians toward "clean" new tunes rather than adapting traditional ones.

Academia has its own twist: researchers are rewarded for being *used*, not paid per copy. So from the 1970s computer scientists put code and papers online and ignored the exclusivity clauses in publishers' forms. Two 1994 pieces framed the debate: Andrew Odlyzko's estimate that the US spent about as much on publishing mathematics as on doing it, and John Perry Barlow's essay arguing that since the marginal cost of copying is zero, information "wants to be free" and businesses should rely on performance and service, as the Grateful Dead did by letting fans tape concerts.

Barlow's warning to lawyers: laws that fight the social consensus fail. The book adds that **copyright and censorship** are cousins: the same notice-and-takedown tools and filters can block both pirated films and political speech.

*Update:* the open-access fight largely went the way Odlyzko hoped, with a twist. Most public funders now require funded research to be freely readable, and in 2022 a US White House memo told federal agencies to make results free on publication by the end of 2025. Publishers adapted by charging authors fees. Sites such as Sci-Hub, which publish paywalled papers regardless of copyright, remain legally contested.

## Business models without selling copies

| Model | Example |
|---|---|
| **freemium** | free basic version, paid premium |
| **services around free software** | support, consulting, hosting |
| **advertising or data** | free to use, the user's attention or data is the product |
| **hybrid** | get users hooked on a free product, then sell storage or an ad-free tier |

The book sums up the film business the same way: it changed from a wholesale trade (studios selling to distributors) to a retail one where the core skill is maximising subscription revenue.

## Platform law: who must remove what

In 1996 the US Communications Decency Act, section 230, said that a service is not the publisher of what its users post. The book credits this with making platforms such as Google and Facebook possible, while corporate lawyers went after individual file sharers.

*Correction:* section 230 doesn't cover copyright; copyright takedown has its own safe harbour in the DMCA. [Policy & accessories]({{ site.baseurl }}{% link _sec/24-08-policy-and-accessories.md %}) covers takedown, the EU's upload-filter rules and who gains from them.

## Since 2020

**Open-source supply chain.** Modern software is mostly open-source components, often maintained by a handful of unpaid volunteers. Two events made this a security topic:

- **Log4Shell** (December 2021): a remote code execution flaw in the Log4j logging library found in an enormous number of Java applications; many organisations spent weeks just finding where it ran.
- **The xz backdoor** (2024): an attacker spent years winning the trust of the maintainer of a compression library, then slipped in a backdoor aimed at SSH servers. It was caught by chance before reaching stable distributions (see [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %}) and [Links and lock-in]({{ site.baseurl }}{% link _sec/08-06-links-and-lock-in.md %})).

Policy answered with **software bills of materials** (SBOMs: a list of the components inside a product), pushed by US Executive Order 14028 in 2021 for software sold to the federal government. The EU **Cyber Resilience Act** (in force from December 2024, with most obligations applying from 2027) sets security duties for products with digital elements. After lobbying by the open-source community it gives non-profit open-source "stewards" a lighter regime than commercial manufacturers. Whether that is enough, and who pays for maintenance, are still argued.

**Source-available relicensing.** Several companies that built a business on open-source projects felt cloud providers were reselling their work, and moved to licences that are readable but not open source by the usual definition. HashiCorp switched Terraform and its other tools to the Business Source License in 2023; the community forked Terraform as **OpenTofu** under the Linux Foundation. Redis moved from BSD to dual source-available licences in 2024 and the Linux Foundation backed a fork called **Valkey**; Redis later added an AGPL option again. The pattern: the licence is the lever, and a fork is the community's counter.

**AI training and copyright.** Authors, news publishers and coders have sued companies that trained models on their work, for example the New York Times against OpenAI and Microsoft (2023), groups of authors against several AI firms, and a case over GitHub Copilot and open-source code. Courts have not settled the central question of whether training is fair use (in the US) or falls under text-and-data-mining exceptions (in the EU). Decisions so far turn on the facts, such as how the training data was acquired, and some cases have ended in settlements. Open-source licences are part of the argument too, since many require attribution that a model's output does not give.

> **Key idea:** open licences solve the problem of many owners of one work by giving everyone permission in advance, and they run most of the world's software. Their weak points are people (unpaid maintainers, trust in contributors) and money (relicensing to stop others profiting), and now new questions about training machines on everything.
