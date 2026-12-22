---
title: "Payment chain"
order: 3
level: design-tradeoffs
summary: "A worked trade-off: taking card payments. Each fix for one risk creates the next one, and security and reliability pull on each other."
topics: ["trade-offs", "third-party dependency", "tokenization", "PCI DSS"]
takeaways:
  - "The best way to protect data is not to hold it, so hand payments to a provider and receive only a result."
  - "Every mitigation trades one risk for another: a provider adds a dependency, a failover doubles code paths, a queue stores data."
  - "Provider-hosted fields mean you queue a token and order id, never the card; expire the token and make retries idempotent."
  - "A vendor script in your page has your origin's full privileges; use a sandboxed iframe, Subresource Integrity and a CSP."
  - "Trace the whole chain on paper before committing, with people who understand each link."
---

## The setup

You sell widgets online. A user picks items in a web or mobile app and pays. Taking payment is a critical requirement, so you cannot drop it (you could in principle change the business model, for example to ads, but we keep it). Card numbers, names and addresses are sensitive personal data. Holding them draws in regulation and industry rules (the card industry standard is PCI DSS; version 4.0 came in 2022 and replaced 3.2.1 in 2024), and a breach can cost you user trust, fines and sometimes the company.

This module is not about card-handling rules. It follows one question: what happens each time you fix something?

## The chain

The best way to protect data is to not have it. So you hand payments to a provider: the card details go from the user's device to the provider, and you only receive a result. That removes risk, but opens another, and the pattern repeats:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="A snake of eight boxes. Top row, left to right: holding card data is risky; outsource payments to a provider; now an outage blocks purchases; add a queue to keep taking orders. Bottom row, right to left: the queue now stores sensitive data; keep only tokens and ids and encrypt; an insider can cut the link to force queueing; alert on queue growth and link cuts. Amber boxes are risks and teal boxes are mitigations.">
    <defs><marker id="pay-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H191" marker-end="url(#pay-head)" />
    <path class="edge" d="M361 40H391" marker-end="url(#pay-head)" />
    <path class="edge" d="M551 40H581" marker-end="url(#pay-head)" />
    <path class="edge" d="M670 70V178" marker-end="url(#pay-head)" />
    <path class="edge" d="M581 210H551" marker-end="url(#pay-head)" />
    <path class="edge" d="M391 210H361" marker-end="url(#pay-head)" />
    <path class="edge" d="M191 210H171" marker-end="url(#pay-head)" />
    <g class="node node--call"><rect x="1" y="10" width="170" height="60" rx="8" /><text x="86" y="30">card data</text><text x="86" y="52">can leak</text></g>
    <g class="node node--ok"><rect x="191" y="10" width="170" height="60" rx="8" /><text x="276" y="30">outsource to</text><text x="276" y="52">a provider</text></g>
    <g class="node node--call"><rect x="391" y="10" width="160" height="60" rx="8" /><text x="471" y="30">provider</text><text x="471" y="52">outage</text></g>
    <g class="node node--ok"><rect x="581" y="10" width="178" height="60" rx="8" /><text x="670" y="30">queue orders</text><text x="670" y="52">meanwhile</text></g>
    <g class="node node--call"><rect x="581" y="180" width="178" height="60" rx="8" /><text x="670" y="200">queue holds</text><text x="670" y="222">sensitive data</text></g>
    <g class="node node--ok"><rect x="391" y="180" width="160" height="60" rx="8" /><text x="471" y="200">tokens only,</text><text x="471" y="222">encrypted</text></g>
    <g class="node node--call"><rect x="191" y="180" width="170" height="60" rx="8" /><text x="276" y="200">insider cuts</text><text x="276" y="222">the link</text></g>
    <g class="node node--ok"><rect x="1" y="180" width="170" height="60" rx="8" /><text x="86" y="200">alert on queue</text><text x="86" y="222">growth</text></g>
  </svg>
  <figcaption>Every mitigation (teal) carries a new risk (amber). A security fix caused a reliability risk, whose fix caused a security risk</figcaption>
</figure>

## What each step costs

| Choice | You gain | You pay |
|---|---|---|
| Use a payment provider | no card data at rest in your systems; simpler compliance scope; fraud tooling you do not have to build | fees (at high volume, in-house can be cheaper), learning and tracking its API, **a dependency you do not control** |
| Second provider as failover | survives one provider's outage | two APIs, double the code paths and secrets, rarely used code that hides bugs |
| Buffer orders in a queue | the purchase flow keeps working | a new component with its own failure modes; if it is memory-only you lose orders; if it is on disk you store sensitive data again, and some payment data must never touch disk |
| Alert on queueing | an attacker or fault that forces queueing is visible | one more thing to run and test |

A fact that softens the dilemma today: with provider-hosted payment fields, your servers only see a **token** and an order id, never the card number. Queue that, not the card. Do remember that a token can still be charged, so protect and expire it, and make each retry idempotent so a replay never bills twice.

## Security risks of the provider itself

- **Vendor trust.** You hand your customers' data to someone else: judge their security at least as hard as your own, at selection and then regularly. Contracts and liability go to your lawyers.
- **Vendor library in your process.** A server-side SDK brings its bugs and its transitive dependencies. Prefer a provider with an open protocol (REST and JSON, gRPC) over a proprietary library, and if you must link it, sandbox it and be ready to ship an update fast.
- **Vendor script in your page.** A JavaScript snippet runs with the full privileges of your web origin: if it or the server hosting it is compromised, so are you. Real skimming attacks have worked exactly this way, and in 2024 a widely used third-party script domain was bought and used to serve malicious code to many sites. Mitigations: load payment fields in a sandboxed iframe on a separate origin (at the price of safe cross-origin messaging), pin scripts with Subresource Integrity where the vendor allows it, and set a Content Security Policy. PCI DSS 4.0 now explicitly requires an inventory and integrity control for scripts on payment pages. The alternative, a redirect to the provider's own page, is the safest and the least smooth for the user.

The lesson is not the card rules. A choice about handling payment data ended in web-platform security, contracts and incident detection. Nonfunctional choices have long reach, so you want the people who understand each of those links in the room early.

For why a dependency chain like this matters for availability, see [Redundancy & DDoS]({{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %}); for protecting a dependency you pull in, see the supply chain modules of the container course, starting at [The chain]({{ site.baseurl }}{% link _ctr/12-01-the-chain.md %}).

> **Key idea:** every mitigation changes the risk instead of removing it: outsourcing trades a data risk for a dependency risk, and a queue trades availability for stored data. Trace the whole chain on paper before you commit.
