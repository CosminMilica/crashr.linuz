---
title: "Starting early"
order: 3
level: roles
summary: "When to start a security program, why availability counts as security, and how to spread the cost of security by letting product teams propose changes through automation."
topics: ["triggers", "cost", "automation", "stakeholders"]
takeaways:
  - "Start before a trigger forces you: sensitive data, regulation, a customer contract, or a breach at you or a peer."
  - "Vet a payments provider before the feature, and build the controls before the contract, since fixes are cheaper before the event."
  - "Availability is part of security, so pick controls that fit what the business needs to operate and earn."
  - "A central team editing all 120 firewall rule sets is a bottleneck; a pipeline that validates team proposals scales."
  - "Today this pattern is policy as code: security writes the validators, product teams open pull requests."
---

## Triggers

There is no perfect moment to start, but the sooner the cheaper. These events usually force organizations to begin:

- you start handling personal or sensitive data: activity logs, payments, health records, email
- you need hardened environments or custom security features
- a regulation or audit applies: PCI DSS for card payments, GDPR for personal data of people in the EU, and similar rules. Newer ones push the duty up to management: the EU's NIS2 directive makes management bodies accountable for cybersecurity measures, and US public companies must disclose material incidents under SEC rules from 2023
- a customer contract demands minimum standards or breach notification
- a breach happens to you (late) or to a peer in your industry (still early)

Start before any of them, because fixes are cheaper before the event. Planning a payment feature? Choose and vet a payments provider early; vetting takes time, and a badly integrated one means fines, lost trust and weeks of rework. Signing a customer who requires extra data handling? Build those controls before the contract, not after the breach.

## Security must fit the business

You could make a company almost perfectly safe by switching everything off. It would also have no customers. **Availability is part of security**, and so is reliability. A useful security strategy starts from what the business needs to operate and earn, then picks controls that fit.

## Spread the cost

A security team that does every security task for every team grows linearly with the company, and becomes a bottleneck. Spread the work to the teams closest to it, and automate the middle.

The book's example: six products, 20 firewalls each, 120 in total. If a central team edits all 120 rule sets, it must understand six products, and changes queue up behind it. If it instead runs a pipeline that **accepts, validates, approves and deploys** changes proposed by the product teams, each team moves fast and errors are caught early by machine.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Top row, the bottleneck: six product teams send requests to one central team, which edits all 120 rule sets by hand. Bottom row, the scalable way: product teams open a change, a pipeline validates and reviews it, and an approved change is deployed automatically.">
    <defs><marker id="roles3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 35H210" marker-end="url(#roles3-head)" />
    <path class="edge" d="M381 35H420" marker-end="url(#roles3-head)" />
    <path class="edge" d="M171 155H190" marker-end="url(#roles3-head)" />
    <path class="edge" d="M351 155H370" marker-end="url(#roles3-head)" />
    <path class="edge" d="M551 155H570" marker-end="url(#roles3-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="170" height="50" rx="8" /><text x="86" y="35">6 teams</text></g>
    <g class="node node--call"><rect x="211" y="10" width="170" height="50" rx="8" /><text x="296" y="35">central team</text></g>
    <g class="node node--call"><rect x="421" y="10" width="338" height="50" rx="8" /><text x="590" y="35">edits all 120, queue</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="170" height="50" rx="8" /><text x="86" y="155">6 teams</text></g>
    <g class="node node--proc"><rect x="191" y="130" width="160" height="50" rx="8" /><text x="271" y="155">propose change</text></g>
    <g class="node node--proc"><rect x="371" y="130" width="180" height="50" rx="8" /><text x="461" y="155">validate, review</text></g>
    <g class="node node--ok"><rect x="571" y="130" width="188" height="50" rx="8" /><text x="665" y="155">auto deploy</text></g>
  </svg>
  <figcaption>Top: the central team is the bottleneck. Bottom: it owns the pipeline and the rules, teams own their changes</figcaption>
</figure>

Today the same pattern is called policy as code or GitOps: the security team writes the validators (a policy engine, linters, tests), product teams open pull requests, and review is only needed for what the machine cannot decide. The Least privilege section shows the design of such pipelines.

## Other stakeholders

Boards of directors, legal, finance and PR all care about security, and shareholder lawsuits after breaches have made that more visible. Include them when you plan the roadmap. Treat security as a continuous process: re-assess risk regularly and feed the results into the development lifecycle.

> **Key idea:** start before a trigger forces you, balance security against what the business needs (availability included), and scale by letting teams propose changes through an automated pipeline the security team owns, instead of making the security team do all the work.
