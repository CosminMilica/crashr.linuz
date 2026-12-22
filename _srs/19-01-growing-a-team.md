---
title: "Growing a team"
order: 1
level: chrome-security
summary: "How a security team inside a product grows in four stages, from no team to a hybrid engineering team with a mission and focus areas."
topics: ["team stages", "hybrid team", "focus areas", "hiring"]
takeaways:
  - "The browser team grew in steps: no team at launch, a dedicated team once users arrived, a bug bounty, then written principles."
  - "Bugs at launch are normal for fast C++ code: fix them, add a regression test, then design the whole class away."
  - "Security engineers who fix bugs themselves become a hybrid engineering team, and their advice is practical."
  - "Write the mission down and split work into a few durable focus areas, each with a named lead."
  - "Hire people whose expertise is next to security; they learn the rest on the job."
---

## Why a browser is a hard case

A web browser downloads code from strangers and runs it, all day, on your machine. It parses dozens of file formats, draws pages, talks to the network and stores your passwords. That makes it as complex as an operating system, and most of it is security-critical. When Google started its browser project in 2006, three facts made security harder still:

- the code was **C++ written for speed**, a language where one memory mistake can be an exploit;
- the company's central security team knew servers and web apps, not **desktop client software**;
- the project was **open source** from day one, so it could not lean on internal corporate tooling.

The result, Chrome, shipped in 2008. Its security team did not appear at launch: it grew in steps. The steps are worth knowing, because any product team that starts without a security team goes through something like them.

## Four stages

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="A timeline of four stages. Stage 0.1, launch in 2008: no security team, advice from outside experts, critical bugs found in the first weeks. Stage 1.0, about 2009: a dedicated team. Stage 2.0, 2010: a bug bounty and a flood of reports, so the team fixes bugs itself. Stage 3.0, 2012 to 2013: published principles, a mission statement and five focus areas. Below, five focus area boxes: security reviews, bug finding and fixing, architecture and exploit mitigation, usable security, web platform security.">
    <defs><marker id="grow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H199" marker-end="url(#grow-head)" />
    <path class="edge" d="M381 40H399" marker-end="url(#grow-head)" />
    <path class="edge" d="M581 40H599" marker-end="url(#grow-head)" />
    <g class="node node--muted"><rect x="1" y="12" width="180" height="56" rx="8" /><text x="91" y="32">v0.1 launch</text><text x="91" y="54">no team</text></g>
    <g class="node node--proc"><rect x="201" y="12" width="180" height="56" rx="8" /><text x="291" y="32">v1.0 +1 year</text><text x="291" y="54">dedicated team</text></g>
    <g class="node node--proc"><rect x="401" y="12" width="180" height="56" rx="8" /><text x="491" y="32">v2.0 bug bounty</text><text x="491" y="54">fix bugs itself</text></g>
    <g class="node node--ok"><rect x="601" y="12" width="158" height="56" rx="8" /><text x="680" y="32">v3.0 mission</text><text x="680" y="54">focus areas</text></g>
    <path class="edge" d="M680 70V108" marker-end="url(#grow-head)" />
    <g class="node node--call"><rect x="1" y="110" width="146" height="56" rx="8" /><text x="74" y="130">reviews</text><text x="74" y="152">design help</text></g>
    <g class="node node--call"><rect x="155" y="110" width="146" height="56" rx="8" /><text x="228" y="130">find and fix</text><text x="228" y="152">bugs fast</text></g>
    <g class="node node--call"><rect x="309" y="110" width="146" height="56" rx="8" /><text x="382" y="130">architecture</text><text x="382" y="152">exploit limits</text></g>
    <g class="node node--call"><rect x="463" y="110" width="146" height="56" rx="8" /><text x="536" y="130">usable</text><text x="536" y="152">security</text></g>
    <g class="node node--call"><rect x="617" y="110" width="142" height="56" rx="8" /><text x="688" y="130">web platform</text><text x="688" y="152">security</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="758" height="44" rx="8" /><text x="380" y="212">leads per area, shared knowledge, swarming on big problems, no silos</text></g>
  </svg>
  <figcaption>The team grew from nothing to a mission and five standing focus areas, each with an accountable lead</figcaption>
</figure>

| Stage | What happened | Lesson |
|---|---|---|
| **v0.1** (launch, 2008) | No formal security team. Engineers, the central security team and outside vendors advised. Critical buffer overflows turned up in the first two weeks | Bugs at launch are normal for fast C++ code. Plan to find them, fix them, add a regression test, then design the whole class away |
| **v1.0** (about a year later) | A dedicated team of central-team engineers plus new hires, once real usage began to grow | Staff a team when users and attackers arrive, not before |
| **v2.0** (2010) | A public bug bounty (a **vulnerability reward program**) brought a flood of reports on code the product team barely knew | The expedient fix was to read the code and fix the bugs themselves |
| **v3.0** (2012 to 2013) | Published principles, a team mission, and standing focus areas | Writing the mission and principles down is what lets a team scale |

## A hybrid team

The v2.0 decision shaped the culture. Because the security engineers fixed bugs instead of only reporting them, the team became **a hybrid engineering team of security experts**, not a group of outside consultants. That brings real advantages:

- they feel how hard it is to write and fix code, so their advice is practical;
- the "us against them" mood between security and developers has less room to grow;
- they see which parts of daily development make mistakes likely, and can change those parts.

The same lesson shows up in small companies: a security person who ships code is trusted more than one who only files tickets.

## Mission and focus areas

At a 2013 team offsite, everyone wrote ideas on sticky notes, the team clustered them, and the clusters became **evergreen focus areas**. The mission they wrote: give users the most secure platform for using the web, and advance security on the web in general. The five areas were:

| Focus area | What it covers |
|---|---|
| security reviews | design reviews and review of risky changes; scaled through docs, training and code ownership of the critical parts |
| bug finding and fixing | tools that help hundreds of developers find and fix bugs quickly |
| architecture and exploit mitigation | limiting what one bug can do, per operating system |
| usable security | helping fallible users decide safely |
| web platform security | making it easy for site developers to build safe pages |

Each area has a named lead, and the leads share information and swarm on big problems so no area becomes a silo. The same structure works for any product: pick a few durable areas, name an owner for each, and keep them talking.

## Hiring

- Everyone on the team interviews and gives growth-oriented feedback. The right people matter more than any org chart.
- Recruit through networks, interns and people whose public work shows they care, and keep widening those networks.
- Hire people whose expertise is **next to security**. One hire came from site reliability engineering, cared about keeping people safe and learned security on the job. Mixed backgrounds are a strength.
- Working in the open helps: a public wiki of what the team does lets candidates judge the work before they apply.

> **Note:** this chapter is a case study from one very large browser team. Treat the stages as a pattern, not a schedule: a ten-person product may reach "v1.0" with one security-minded engineer and a part-time reviewer.

> **Key idea:** a product security team does not have to exist at launch, but it should grow into a hybrid group that writes code and fixes bugs, states a mission, and splits its work into a few durable focus areas with named leads.
