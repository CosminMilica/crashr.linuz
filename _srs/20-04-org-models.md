---
title: "Org models"
order: 4
level: roles
summary: "Centralized, embedded and hybrid security teams, who security reports to, security champions, and an intake form that teaches while it collects."
topics: ["hybrid model", "security champions", "reporting line", "intake"]
takeaways:
  - "Centralized security is consistent but a bottleneck, embedded is fast but uneven, and hybrid needs a tight communication loop."
  - "Security should report close enough to engineering to be an ally and independent enough to raise issues against launch pressure."
  - "A champion in each product team must have time, authority to decide, and a place in performance reviews."
  - "Agree the split: the central team keeps reviews, audits, policy and safe frameworks; champions drive adoption locally."
  - "Replace a plain ticket queue with a guided questionnaire or issue template whose fields decide the route."
---

## Three ways to place security

| Model | What it is | Strength | Weakness |
|---|---|---|---|
| centralized | one security team serves everyone | consistent standards, deep expertise | far from the product, queues, bottleneck |
| embedded | security engineers sit inside product teams | deep product knowledge, fast | uneven standards, isolated people, hard to hire for every team |
| hybrid | a central team plus a representative in each product team | shared rules, local ownership | needs a tight communication loop |

Large companies usually end up hybrid, with extra dedicated security teams for the largest products (a browser or mobile OS, for instance, where end-to-end product security is itself a big job). Small and mid-size organizations can use the same parts at a smaller scale.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Three panels. Centralized: one security box sends arrows to three product team boxes. Embedded: three product team boxes, each containing its own security engineer. Hybrid: a central security box above three product team boxes, each with a champion box, and arrows linking the central box to each champion.">
    <defs><marker id="roles4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="110" y="14">centralized</text>
    <text class="edge-label" x="380" y="14">embedded</text>
    <text class="edge-label" x="650" y="14">hybrid</text>
    <path class="edge" d="M110 62V108" marker-end="url(#roles4-head)" />
    <path class="edge" d="M50 62V108" marker-end="url(#roles4-head)" />
    <path class="edge" d="M170 62V108" marker-end="url(#roles4-head)" />
    <path class="edge" d="M650 62V86" marker-end="url(#roles4-head)" />
    <path class="edge" d="M590 62V86" marker-end="url(#roles4-head)" />
    <path class="edge" d="M710 62V86" marker-end="url(#roles4-head)" />
    <g class="node node--proc"><rect x="20" y="24" width="180" height="38" rx="8" /><text x="110" y="43">security</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="58" height="40" rx="8" /><text x="30" y="130">A</text></g>
    <g class="node node--muted"><rect x="81" y="110" width="58" height="40" rx="8" /><text x="110" y="130">B</text></g>
    <g class="node node--muted"><rect x="161" y="110" width="58" height="40" rx="8" /><text x="190" y="130">C</text></g>
    <g class="node node--muted"><rect x="280" y="28" width="60" height="100" rx="8" /><text x="310" y="55">A</text></g>
    <g class="node node--muted"><rect x="350" y="28" width="60" height="100" rx="8" /><text x="380" y="55">B</text></g>
    <g class="node node--muted"><rect x="420" y="28" width="60" height="100" rx="8" /><text x="450" y="55">C</text></g>
    <g class="node node--ok"><rect x="286" y="82" width="48" height="36" rx="6" /><text x="310" y="100">sec</text></g>
    <g class="node node--ok"><rect x="356" y="82" width="48" height="36" rx="6" /><text x="380" y="100">sec</text></g>
    <g class="node node--ok"><rect x="426" y="82" width="48" height="36" rx="6" /><text x="450" y="100">sec</text></g>
    <g class="node node--proc"><rect x="560" y="24" width="180" height="38" rx="8" /><text x="650" y="43">central</text></g>
    <g class="node node--ok"><rect x="561" y="88" width="58" height="36" rx="6" /><text x="590" y="106">ch.</text></g>
    <g class="node node--ok"><rect x="621" y="88" width="58" height="36" rx="6" /><text x="650" y="106">ch.</text></g>
    <g class="node node--ok"><rect x="681" y="88" width="58" height="36" rx="6" /><text x="710" y="106">ch.</text></g>
    <g class="node node--muted"><rect x="561" y="126" width="58" height="30" rx="6" /><text x="590" y="141">A</text></g>
    <g class="node node--muted"><rect x="621" y="126" width="58" height="30" rx="6" /><text x="650" y="141">B</text></g>
    <g class="node node--muted"><rect x="681" y="126" width="58" height="30" rx="6" /><text x="710" y="141">C</text></g>
    <g class="node node--call"><rect x="1" y="190" width="758" height="50" rx="8" /><text x="380" y="215">ch. = security champion; sec = embedded engineer; A B C = product teams</text></g>
  </svg>
  <figcaption>Where the security people sit: far, inside, or both</figcaption>
</figure>

## Who security reports to

CISOs and similar leaders report to almost everyone in practice: the CEO, CFO, CIO, COO, general counsel, or engineering. No arrangement is right everywhere. What matters is two properties:

- **close enough to engineering** to be seen as an ally, not an outside auditor;
- **independent enough** to raise serious issues and settle disputes without the conflict of interest a launch-driven leader has. SRE organizations are often set up the same way, with a separate reporting chain from the product teams.

Without that balance, you get a team that cannot flag problems because launches always win, a team seen as a gate to be bypassed by quiet launches, or a team starved of documentation and code access.

> **Note:** regulated industries such as finance or utilities may have other accountability rules. Treat this as a default to adapt, not a standard.

## Security champions

A **security champion** is a person in a product team who is the doorway to the central team.

- Early on: a senior engineer with standing in the team and an interest in security, who becomes the technical lead for security work.
- As the team grows: someone senior enough to **decide**: trade a launch against a security fix, get headcount, settle a conflict.

Agree on the split up front. The central team keeps design reviews and audits, org-wide policies and standards, safe frameworks and shared infrastructure. Champions help decide how those controls work in their team, and then drive adoption there. That needs a steady loop: team charters, cross-team meetings, chat channels, mailing lists.

> **Note:** a champion role handed to someone with no time or authority is decoration. Give it explicit hours and a place in performance reviews.

## Intake that teaches

A plain ticket queue gets vague requests and long back-and-forth. Google replaced the form with a dynamic questionnaire: as you describe your request it asks follow-up questions (memory-safe language? vetted templating framework? sensitive data? critical system?), shows warnings, and routes a structured ticket to the right people. There is an "other" box for one-off, urgent requests, and if many users skip a section, the security team reads that as a sign the question is bad and fixes it.

You can copy the idea without special software: an issue template with a checklist, or a form that creates a ticket, with fields that decide the route (new data store? internet-facing? payment data?).

> **Key idea:** put security where it can both set standards and understand products (usually hybrid, with champions who can decide), keep it independent of launch pressure but allied to engineering, and make asking for help a guided, self-serve step.
