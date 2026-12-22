---
title: "Mismanaged risk"
order: 8
level: secure-development
summary: "How organisations, not technology, cause failures: scale and communication, project disasters, checklists that hide risk, weak CISOs, risk dumping and unaccountable decisions."
topics: ["project failure", "checklists", "CISO", "moral hazard"]
takeaways:
  - "Team size matters: communication links grow like N squared, so keep teams to about two pizzas."
  - "Large projects mostly fail on requirements nobody understood, as the London Ambulance dispatch system did."
  - "Security risk is open-ended, so box-ticking is not enough; you need a process that learns from incidents."
  - "Almost every firm hit by a big breach held an ISO 27001 certificate."
  - "Risk gets dumped on third parties and unaccountable deciders; ask who will be blamed and whether the board cares."
---

## Size changes everything

Organisational faults are often not a side factor in a failure but its **primary cause**, and the effect grows with project size. **Bezos's law**: do not run a team larger than two pizzas can feed. Eight people is about the limit, and six such teams in parallel do not go six times as fast. Between teams, people cannot talk at random (chaos), nor route everything through the lowest common manager (no bandwidth). Coordination breeds middle managers, staff departments and committees.

| Structure | Communication links | Result |
|---|---|---|
| strict chain of command, no sideways talk | grows like log N | clean but slow and blind |
| everyone consults everyone | grows like N² | needs endless meetings |
| any subset may form a committee | heads towards 2<sup>N</sup> | paralysis |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="Three small diagrams of five people each. Left: a tree, strict chain of command, four links. Middle: all five people linked to each other, ten links. Right: the same five people with a dashed region around a subset showing a committee, links grow towards two to the power of N.">
    <g stroke="var(--ink-400)" stroke-width="2" fill="none">
      <path d="M120 30L60 90M120 30L180 90M60 90L30 150M60 90L90 150" />
      <path d="M380 30L330 80M380 30L430 80M380 30L350 150M380 30L410 150M330 80L430 80M330 80L350 150M330 80L410 150M430 80L350 150M430 80L410 150M350 150L410 150" />
      <path d="M640 30L590 80M640 30L690 80M640 30L610 150M640 30L670 150M590 80L690 80M590 80L610 150M590 80L670 150M690 80L610 150M690 80L670 150M610 150L670 150" opacity="0.35" />
    </g>
    <rect x="570" y="58" width="140" height="116" rx="14" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="6 5" />
    <g fill="var(--crashr-950)" stroke="var(--crashr-600)" stroke-width="2"><circle cx="120" cy="30" r="14" /><circle cx="60" cy="90" r="14" /><circle cx="180" cy="90" r="14" /><circle cx="30" cy="150" r="14" /><circle cx="90" cy="150" r="14" /></g>
    <g fill="var(--crashr-950)" stroke="var(--crashr-600)" stroke-width="2"><circle cx="380" cy="30" r="14" /><circle cx="330" cy="80" r="14" /><circle cx="430" cy="80" r="14" /><circle cx="350" cy="150" r="14" /><circle cx="410" cy="150" r="14" /></g>
    <g fill="var(--amber-950)" stroke="var(--amber-500)" stroke-width="2"><circle cx="640" cy="30" r="14" /><circle cx="590" cy="80" r="14" /><circle cx="690" cy="80" r="14" /><circle cx="610" cy="150" r="14" /><circle cx="670" cy="150" r="14" /></g>
    <text class="edge-label" x="105" y="200">chain: ~log N</text>
    <text class="edge-label" x="380" y="200">all pairs: ~N^2</text>
    <text class="edge-label" x="640" y="200">committees: ~2^N</text>
  </svg>
  <figcaption>The same five people, three ways to organise them: the cost of keeping everyone informed explodes as you let more links form</figcaption>
</figure>

Business schools write about this mostly through case studies, and **project failures** in the engineering literature are the security person's best teacher: safety, security and "it never worked" disasters look much alike.

## Learning from disasters

- **Requirements.** A classic study (Curtis, Krasner and Iscoe) found that large software projects mostly fail because the requirements are not understood: thin application knowledge gives fluctuating, conflicting requirements, then broken communication. The **London Ambulance Service** dispatch system (1992) is the book's favourite example: an over-ambitious project, an inadequate specification and almost no testing left the city without proper ambulance cover for a day. The public inquiry report is worth reading.
- **Y2K.** Many predicted chaos at the end of 1999. It did not come, partly because the requirement was perfectly known: "keep working exactly as now into 2000 and beyond". That supports the thesis. A clear, expressive set of security requirements lets developers build a tight system, even if they are not gurus.

The failure is not usually technology, and it was often visible beforehand. For the same lesson in a famous scandal, see the Horizon case in [Frauds and failures]({{ site.baseurl }}{% link _sec/12-03-frauds-and-failures.md %}).

## Uncertainty, checklists and compliance

Organisations hate uncertainty because it blocks objectives and plans. Capable teams **tackle the hard problem first** to shrink it (DARPA's job, the heart of the spiral model). But faced with a hard problem, people often attack a similar easier one instead.

Security is worse because the risk is **open-ended**: we cannot know where the next surprise comes from. Smartcards looked secure until differential power analysis; cloud CPUs looked safe to share until Spectre; Macs had no malware and face recognition was no threat, until they were.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 226" role="img" aria-label="How a checklist hides risk. A hard open-ended risk is replaced by a checklist, which is ticked, which gives certification; the uncertainty is hidden, and a surprise then arrives that nothing on the list covered. A second path, open learning from alerts, frauds and complaints, leads to updated requirements.">
    <defs><marker id="chk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 32H199" marker-end="url(#chk-head)" />
    <path class="edge" d="M351 32H399" marker-end="url(#chk-head)" />
    <path class="edge" d="M551 32H599" marker-end="url(#chk-head)" />
    <path class="edge" d="M76 54V148" marker-end="url(#chk-head)" />
    <path class="edge" d="M151 170H199" marker-end="url(#chk-head)" />
    <path class="edge" d="M351 170H399" marker-end="url(#chk-head)" />
    <text class="edge-label" x="175" y="22">swap</text>
    <text class="edge-label" x="375" y="22">tick</text>
    <text class="edge-label" x="575" y="22">audit</text>
    <g class="node node--call"><rect x="1" y="10" width="150" height="44" rx="8" /><text x="76" y="32">hard risk</text></g>
    <g class="node node--muted"><rect x="201" y="10" width="150" height="44" rx="8" /><text x="276" y="32">checklist</text></g>
    <g class="node node--muted"><rect x="401" y="10" width="150" height="44" rx="8" /><text x="476" y="32">box ticked</text></g>
    <g class="node node--call"><rect x="601" y="10" width="158" height="44" rx="8" /><text x="680" y="32">certified</text></g>
    <g class="node node--proc"><rect x="1" y="148" width="150" height="44" rx="8" /><text x="76" y="170">open learning</text></g>
    <g class="node node--proc"><rect x="201" y="148" width="150" height="44" rx="8" /><text x="276" y="170">watch alerts</text></g>
    <g class="node node--ok"><rect x="401" y="148" width="150" height="44" rx="8" /><text x="476" y="170">update model</text></g>
    <g class="node node--call"><rect x="601" y="80" width="158" height="44" rx="8" /><text x="680" y="102">surprise hits</text></g>
    <path class="edge" d="M680 54V80" marker-end="url(#chk-head)" />
  </svg>
  <figcaption>The top path feels safe and hides uncertainty; the bottom path is harder to manage and is the one that adapts</figcaption>
</figure>

Middle managers prefer **box-ticking**; the quality bureaucracy loves it, since it needs little attention. But open-ended risk needs a **learning process**: paying attention to alerts, frauds, safety incidents and complaints. Certified processes displace critical thought, and people learn to game checklists. The book notes that almost every firm hit by a big breach held an ISO 27001 certificate, because the auditors passed things that were not right. Note the eternal tension: security experts say pay smart people to anticipate what could go wrong; boards tell managers to ship faster with fewer, cheaper engineers.

## Insiders, culture and the CISO

- **Insiders** are often the biggest risk, through malice or carelessness, but you cannot train staff to be unhelpful. Find a sweet spot and embed control in the culture: dual-control safe locks protect bank managers' families from hostage-taking, and two signatures on large payments give someone to share the burden. See also [Human error]({{ site.baseurl }}{% link _sec/03-02-human-error.md %}).
- **Risk cultures** differ by sector (tech majors insist on code audits, chip makers on stopping tailgating, energy firms on holding a handrail). Their internal controls are heavily shaped by auditors.
- **CISOs** are scarce. The job means saying no all the time; good engineers often lack the people skills, ambitious managers avoid it, and average tenure is about two years. The culture of risk is the CEO's and the board's: if they do not care, the CISO has no chance. *Update:* in 2022 Uber's former security chief was convicted of obstruction for hiding a 2016 breach, and the SEC's 2023 disclosure rule (see [Vulnerability cycle]({{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %})) put boards on the hook, which is making other executives pay attention.

## Whose risk is it?

| Problem | What goes wrong | Example |
|---|---|---|
| **risk dumped on third parties** | no incentive to take care; staff grow lazy or crooked when complaints are brushed off | banks pushing fraud liability onto cardholders; Henry Ford saying to sue the driver, not him. Law took decades to settle product liability. See [Incentives]({{ site.baseurl }}{% link _sec/08-01-incentives.md %}) |
| **swings in risk appetite** | firms alternate between reckless and timid depending on who leads | a university that was bold under an engineer vice-chancellor and timid under a lawyer |
| **decisions by the unaccountable** | high staff turnover, contractors, workers looking for the exit, ministers who will be gone before delivery | big public-sector IT projects: ask who will take the blame later |
| **"good enough" consultants** | firms prefer a gentle review from a big name to an expert who will demand costly changes | one expert review finds fewer hazards than several, as the prepayment meter story and a later student experiment showed |

> **Key idea:** most large failures are organisational: unclear requirements, checklists substituted for thought, scared or unaccountable decision makers and risk pushed onto others. Ask who will be blamed, who actually learns from each incident, and whether the board cares.
