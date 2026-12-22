---
title: "Beyond 'no'"
order: 9
level: assurance
summary: "The course in one page: how security engineering grew from technology to economics, usability, psychology and politics, and the three open problems the book ends on: complexity, sustainability and politics."
topics: ["conclusion", "complexity", "sustainability", "politics"]
takeaways:
  - "Security engineering means dependability against malice, and also against error, mischance and coercion."
  - "Many lasting failures are incentive or usability failures, and goals can conflict, as accountability does with deniability."
  - "Watch three things: social complexity, sustainability over 20 to 40 years, and politics."
  - "Security is a relationship about who holds power, so ask who gains when the computer says no."
  - "Engineers speed up societal learning by joining the policy debate."
---

## From islands to bridges

Around 2000, security was an archipelago: cryptologists, operating-system people, the burglar-alarm trade and the chemists who made banknote ink, each thinking the world ended at their own shore. By 2010 the islands had bridges, because practitioners saw they had to look beyond their comfort zones. A security engineer who can only talk about confidentiality, or an ink chemist who ignores digital watermarks, gets left behind.

Today the job is making systems **predictably dependable against malice**, from bombers to botnets, and also resilient to error, mischance and coercion. People (staff, customers, users and bystanders) matter as much as the technology. Goals can also conflict: one party wants accountability while another wants deniability.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="A timeline of how security engineering widened. First the technology: cryptography, protection, alarms, seals. Around 2001 incentives and security economics, because whoever guards a system should bear the cost of failure. Around 2008 usability. In the 2010s psychology. The 2020s, the book predicts, add politics: who gains and who loses when the computer says no.">
    <defs><marker id="end-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126 55H162" marker-end="url(#end-head)" />
    <path class="edge" d="M282 55H318" marker-end="url(#end-head)" />
    <path class="edge" d="M438 55H474" marker-end="url(#end-head)" />
    <path class="edge" d="M594 55H630" marker-end="url(#end-head)" />
    <g class="node node--muted"><rect x="8" y="30" width="116" height="50" rx="8" /><text x="66" y="55">technology</text></g>
    <g class="node node--proc"><rect x="164" y="30" width="116" height="50" rx="8" /><text x="222" y="55">incentives</text></g>
    <text class="edge-label" x="222" y="110">2001</text>
    <g class="node node--proc"><rect x="320" y="30" width="116" height="50" rx="8" /><text x="378" y="55">usability</text></g>
    <text class="edge-label" x="378" y="110">2008</text>
    <g class="node node--proc"><rect x="476" y="30" width="116" height="50" rx="8" /><text x="534" y="55">psychology</text></g>
    <text class="edge-label" x="534" y="110">2010s</text>
    <g class="node node--call"><rect x="632" y="30" width="116" height="50" rx="8" /><text x="690" y="55">politics</text></g>
    <text class="edge-label" x="690" y="110">2020s</text>
  </svg>
  <figcaption>Each decade added a way of seeing that the previous one missed</figcaption>
</figure>

Two lessons carried through the whole course: many lasting security failures are **incentive failures** (if Alice guards a system while Bob pays for failure, expect trouble, see [Incentives]({{ site.baseurl }}{% link _sec/08-01-incentives.md %})), and many are **usability failures** (see [Hacking people]({{ site.baseurl }}{% link _sec/03-01-hacking-people.md %})).

## Three things to watch

| Problem | The point |
|---|---|
| **Complexity** | We have tools for technical complexity but are hitting **social** complexity. Cars can drive on a motorway but not in a crowded town. We can encrypt messages but not hide social structure. "Computer says no" is a fast way to lose customers: design for many interacting people, not one user. |
| **Sustainability** | Everything has software and is online, so everything needs patching. Cars, pacemakers and substations may need support for 20 or even 40 years, and nobody knows yet how to do that. "Smart" devices that must be thrown away early make automation worse for the planet. |
| **Politics** | Security is not a quantity, it is a **relationship**, about who holds power. Who gains and who loses when the computer says no? The cybercrime picture stayed the same while the technology changed, so it is not mainly about technology. The book suggests engineers read political science too, because governance may be the hard problem of the decade. |

## What you can do

Societies learn from experience, and democracy is the main way they do it. Engineers help by joining the **policy debate**: the more we engage with questions of complexity, sustainability and power, the faster societies adapt. The laws in the last two modules, on support periods and product liability for software, came about partly because researchers took part in that debate.

> **Key idea:** security engineering is about dependable systems used by real people in a world of power and incentives, so the next frontier is not a new algorithm but keeping systems working and fair for decades; engineers should join the debate.
