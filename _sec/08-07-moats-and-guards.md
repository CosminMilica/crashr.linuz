---
title: "Moats and guards"
order: 7
level: economics
summary: "How dominant firms protect their markets, how competition law answers, and why guards often prefer not to find problems."
topics: ["antitrust", "Digital Markets Act", "moats", "perverse incentives"]
takeaways:
  - "Moats such as network effects, data and lock-in keep competitors out, and the EU Digital Markets Act targets them."
  - "Under the DMA, gatekeepers may restrict sideloading only as far as strictly necessary and proportionate for security."
  - "Ending software updates quietly retires a product, so EU and UK rules now set minimum support periods."
  - "Guards often prefer not to find problems, because every fraud, bug or fake click found costs them money."
  - "Before adding a control, ask what happens to the person who raises the alarm, and pick someone with the opposite incentive."
---

## Moats

Big firms controlling whole ecosystems is nothing new: railway barons and food giants did it a century ago, and antitrust law was born to fight them. The book argues that big tech has built the same kind of power, from ads through operating systems to data centres.

Investors call the barriers that keep competitors out **moats** (a term made famous by Warren Buffett). Network effects and lock-in are only two of them:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>network effects</code><small>users already here</small></span>
    <span class="part part--2"><code> lock-in </code><small>costly to leave</small></span>
    <span class="part part--3"><code>  data  </code><small>rivals lack it</small></span>
    <span class="part part--4"><code>patents, rules</code><small>legal barriers</small></span>
    <span class="part part--plain"><code> mergers </code><small>buy the rival</small></span>
  </div>
  <figcaption>A dominant firm's moat has several layers; security mechanisms can deepen most of them</figcaption>
</figure>

The book reports that over the first two decades of this century the economy became more concentrated, with IT a big part of the reason, and that US markets grew steadily less competitive while European ones grew slightly more so.

## Two legal traditions

| | United States (to 2020) | European Union |
|---|---|---|
| main test | **consumer welfare**: are prices higher? (free services pass easily) | also protects the competitive process |
| key rule | narrowed by the courts for 40 years | a firm dominant in one market may not use that to win another |
| regulators | fewer big cases since the Microsoft case was settled in 2001 | independent, many rulings against big tech |

A 2019 report for the European Commission added a point that matters for security: big platforms control more and more **data**, which gives them **economies of scope** (winning one business makes winning the next easier). Regulators should watch multihoming, switching, interoperability, data portability and aftermarkets.

### Since 2020

- The **EU Digital Markets Act** has applied since May 2023. It names **gatekeepers** (in 2023: Alphabet, Amazon, Apple, ByteDance, Meta and Microsoft; Booking followed in 2024) and gives them fixed duties: allow alternative app stores and sideloading, let rivals interoperate, don't favour their own services. Fines can reach 10% of worldwide turnover. In April 2025 the Commission fined Apple €500 million and Meta €200 million for breaches.
- The DMA's security clause is where the economics shows: gatekeepers may restrict sideloading or interoperability only as far as is **strictly necessary and proportionate** to protect the device, and messaging interoperability must keep end-to-end encryption. Apple argues openness harms security; critics answer that "security" is also a moat. Both can be partly right, which is why the law asks for proportionality.
- In the US, the FTC under Lina Khan (2021 to 2025) took the broader view the book describes, and in 2024 a federal court found that Google had illegally maintained a monopoly in search.

## Planned obsolescence

Security can also tie products together, and ending software updates is a quiet way to retire a product early. The EU's **Sale of Goods Directive** (from 2022) makes sellers keep the software in goods with digital parts updated for at least two years, and longer where customers reasonably expect it (likely about ten years for cars and appliances). Newer rules go further: EU ecodesign rules require phones and tablets sold from June 2025 to get operating system updates for at least five years after the model leaves the market; the UK has banned universal default passwords on connected devices and made sellers state a minimum support period since April 2024; and the Cyber Resilience Act (see [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %})) sets a support period for almost everything with software in it.

## Guards who would rather not see

The second half of the problem is inside organisations. Often the people paid to find a problem lose out when they find it:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="A guard looks harder, so finds more abuse, so must own the loss. That gives the guard an incentive to look less.">
    <defs><marker id="guards-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 35H293" marker-end="url(#guards-head)" />
    <path class="edge" d="M465 35H587" marker-end="url(#guards-head)" />
    <path class="edge" d="M674 57V110H86V61" marker-end="url(#guards-head)" />
    <text class="edge-label" x="232" y="25">finds</text>
    <text class="edge-label" x="526" y="25">so must</text>
    <text class="edge-label" x="380" y="132">incentive: look less</text>
    <g class="node node--proc"><rect x="1" y="15" width="170" height="40" rx="8" /><text x="86" y="35">guard looks</text></g>
    <g class="node node--call"><rect x="295" y="15" width="170" height="40" rx="8" /><text x="380" y="35">more abuse</text></g>
    <g class="node node--call"><rect x="589" y="15" width="170" height="40" rx="8" /><text x="674" y="35">own the loss</text></g>
  </svg>
  <figcaption>When finding a problem means paying for it, guards stop looking</figcaption>
</figure>

| Guard | Supposed to find | Why they would rather not |
|---|---|---|
| police | cybercrime | easier to discourage reports; crime figures then seemed to fall while crime moved online |
| banks (anti-money-laundering) | criminal customers | no banker wants to learn a client is a gangster, so banks lobby for box-ticking rules (which IDs, which checks) instead of judgement |
| payment providers | new fraud patterns | once a pattern is known, they must carry the loss instead of blaming the customer; so they wait for others to find it |
| ad platforms | click fraud from botnets | every fake click found is revenue lost; a dominant platform earns less the harder it fights |
| software vendors | subtle exploitable bugs | every bug found must be fixed, and static analysis can find thousands and slip the ship date |
| boards and auditors | insider and executive fraud | directors prefer to believe the best of their company, so security managers pitch "evil hackers" to get budget for internal controls |

The book argues that much corporate security policy is now set by big audit firms whose real client is the CEO, so effort goes to irritating rituals (monthly password changes, original paper receipts) rather than catching executive fraud. Some of those rituals are now officially discouraged: NIST's SP 800-63B says not to force regular password changes.

A political example: in the UK MPs' expenses scandal of 2009, officials had little reason to treat the expenses data as sensitive or the members as suspects, until leaked claims cost ministers their jobs.

For bugs, the cheap fix is to start right: checking from day one, or a memory-safe language such as Rust instead of C. Since 2020 governments push the same way: US agencies (CISA, NSA, the White House in 2024) have urged vendors to move to memory-safe languages.

> **Note:** when you design a control, ask what happens to the person who raises the alarm. If finding fraud costs their team money or friends, expect them not to find it, and give the job to someone with the opposite incentive.

> **Key idea:** dominant firms use network effects, data and lock-in as moats, and competition law now pushes back on security claims that double as barriers. Inside organisations, guards look away when finding a problem means paying for it, so line up the incentive with the alarm.
