---
title: "Risk analysis"
order: 2
level: disaster-planning
summary: "Find the systems whose loss would stop you, list the disasters that can hit them, and rank them on a likelihood and impact matrix."
topics: ["risk matrix", "criticality tiers", "RTO and RPO"]
takeaways:
  - "Tier systems as mission-essential, mission-important or nonessential; dependencies like DNS and identity inherit the tier."
  - "Rate each scenario on likelihood and impact separately, with a written scale, and multiply to rank."
  - "Review outliers by hand: rare but critical events, like losing a cloud account or ransomware hitting backups, need a plan."
  - "RTO is how long you can be down; RPO is how much recent data you can lose, and both set what preparation costs."
---

## Start with what you cannot lose

You cannot prepare for everything, so first decide what matters most. A disaster risk analysis answers three questions:

| Question | Output |
|---|---|
| Which systems, if broken or offline, would stop the business? | a list with a tier for each |
| What would responders need to get things back? | people, tools, access, money |
| Which disasters could realistically hit each system? | a scenario list with likelihood and impact |

### Tier your systems

A simple three-level tier is enough to start:

| Tier | Meaning | Example |
|---|---|---|
| mission-essential | the business stops without it | the checkout flow, the primary database |
| mission-important | painful, but you can work around it for a while | reporting, internal admin tools |
| nonessential | you can live without it for days | a demo site, a wiki |

Count the **dependencies** too. A tier-one service that cannot start without DNS, the identity provider, the secrets store, the CI system or one cloud account makes all of those tier-one as well. Many disasters are really dependency failures that nobody had on the list.

## Rank with a matrix

Gut feeling works for a small system, but a written method stops groupthink and surfaces risks nobody mentioned. Rate every scenario twice, then multiply:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 266" role="img" aria-label="A risk matrix with three likelihood rows (likely, possible, rare) and four impact columns (low, medium, high, critical). Each cell shows the score, likelihood times impact, from 1 in the rare and low corner to 12 in the likely and critical corner. Low scores are teal, middle scores grey, scores of 6 and above amber. Example risks are placed in four cells: a disk failure, a bad deploy, a leaked credential and the loss of a region. The loss of a region is rare but critical, and is flagged amber as an outlier.">
    <text class="edge-label" x="55" y="20">likelihood</text>
    <text class="edge-label" x="215" y="20">low (1)</text>
    <text class="edge-label" x="365" y="20">medium (2)</text>
    <text class="edge-label" x="515" y="20">high (3)</text>
    <text class="edge-label" x="665" y="20">critical (4)</text>
    <text class="edge-label" x="55" y="73">likely (3)</text>
    <text class="edge-label" x="55" y="133">possible (2)</text>
    <text class="edge-label" x="55" y="193">rare (1)</text>
    <g class="node node--muted"><rect x="140" y="40" width="150" height="56" rx="8" /><text x="215" y="58">3</text><text x="215" y="80">disk fails</text></g>
    <g class="node node--call"><rect x="290" y="40" width="150" height="56" rx="8" /><text x="365" y="58">6</text><text x="365" y="80">bad deploy</text></g>
    <g class="node node--call"><rect x="440" y="40" width="150" height="56" rx="8" /><text x="515" y="68">9</text></g>
    <g class="node node--call"><rect x="590" y="40" width="150" height="56" rx="8" /><text x="665" y="68">12</text></g>
    <g class="node node--ok"><rect x="140" y="100" width="150" height="56" rx="8" /><text x="215" y="128">2</text></g>
    <g class="node node--muted"><rect x="290" y="100" width="150" height="56" rx="8" /><text x="365" y="128">4</text></g>
    <g class="node node--call"><rect x="440" y="100" width="150" height="56" rx="8" /><text x="515" y="118">6</text><text x="515" y="140">key leaked</text></g>
    <g class="node node--call"><rect x="590" y="100" width="150" height="56" rx="8" /><text x="665" y="128">8</text></g>
    <g class="node node--ok"><rect x="140" y="160" width="150" height="56" rx="8" /><text x="215" y="188">1</text></g>
    <g class="node node--ok"><rect x="290" y="160" width="150" height="56" rx="8" /><text x="365" y="188">2</text></g>
    <g class="node node--muted"><rect x="440" y="160" width="150" height="56" rx="8" /><text x="515" y="188">3</text></g>
    <g class="node node--call"><rect x="590" y="160" width="150" height="56" rx="8" /><text x="665" y="178">4</text><text x="665" y="200">region lost</text></g>
    <text class="edge-label" x="440" y="244">score = likelihood x impact; the amber 4 is an outlier, reviewed anyway</text>
  </svg>
  <figcaption>A three-by-four matrix. Amber cells get attention first, but check the rare-and-critical corner by hand</figcaption>
</figure>

Use a scale your team can agree on: define "high" impact in words (for example "customers cannot pay for more than an hour" or "personal data of more than 1000 people") and "likely" in time ("once a year or more"). Then:

1. List scenarios per tier-one system, and per environment or site.
2. Rate likelihood and impact separately, preferably in a short workshop with people from operations, security, product and support.
3. Sort by score and read the list top to bottom.
4. **Look for outliers.** A very unlikely event with a critical impact can score low and still deserve a plan, such as losing a whole cloud account or region, or ransomware that also reaches the backups.
5. Ask someone outside the team to review the list for hidden dependencies.

> **Note:** the score is a guide to where to look first, not a verdict. A reviewer who says "that is rarer than you think" or "that depends on a system you forgot" is worth more than a more precise formula.

## Set recovery targets

Each tier-one system needs two numbers agreed with the business, because they decide how much preparation costs:

| Target | Question | Drives |
|---|---|---|
| RTO (recovery time objective) | how long can it be down? | failover design, staffing, automation |
| RPO (recovery point objective) | how much recent data can you lose? | backup and replication frequency |

An RPO of "zero" means synchronous replication, a cost that must be justified; an RPO of "one day" is a nightly backup. Write the targets next to the tier so the plan, the backups and the tests all aim at the same figure.

## Where the risk lives

The list changes with where and how you run things:

- **Location.** A site in a typhoon or hurricane zone needs those scenarios; a cloud workload needs "zone down" and "region down" instead of "building burns", plus the question of who can change it when your cloud account is locked.
- **Third parties.** Identity providers, payment providers, CDNs, source hosts and SaaS tools are all dependencies. Their outage is yours.
- **Maturity.** Redundancy lowers some ratings. Large organizations should run the analysis globally and per site.
- **Time.** Review at least yearly and after every big change: new regions, a new vendor, an acquisition, or an incident that showed a risk you had underrated.

Small teams can do this in an afternoon: pick the one system whose loss would hurt most, list five ways to lose it, and write down what you would do about each. Then widen.

> **Key idea:** tier your systems including their dependencies, rate each scenario on likelihood and impact with a written scale, set RTO and RPO for the critical ones, and review the rare-but-critical outliers by hand.
