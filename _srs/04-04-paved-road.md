---
title: "Paved road"
order: 4
level: design-tradeoffs
summary: "A shared framework with built-in checks makes secure and reliable code the easy path, and turns security and reliability into allies of developer productivity."
topics: ["frameworks", "conformance checks", "secure by default", "golden path"]
takeaways:
  - "A paved road (golden path) is a supported way to build and run a service that is also the easiest way."
  - "Frameworks make whole bug classes impossible by construction, such as output escaping and parameterized SQL."
  - "Defaults for metrics, health checks and SLO tracking make every service look the same to an operator."
  - "Reviews get cheaper because a green build proves the framework's checks passed, leaving time for design questions."
  - "A patch in the central framework reaches every application on its next rebuild."
---

## Goals that line up

A trade-off needs two things that conflict. With planning, security and reliability often do not conflict with the other things you want: they line up with code health, maintainability and a steady pace of delivery. A retrofit, by contrast, almost always costs more and adds risk.

The strongest example is a **shared application framework** with security and operations built into it. Teams now call this a **paved road** or **golden path**: a supported way to build and run a service that is also the easiest way.

## What a good framework does

| The framework does | Because | Effect |
|---|---|---|
| checks code with static and dynamic **conformance checks** (for example, values handed between threads must be immutable) | whole bug classes disappear | fewer concurrency bugs |
| enforces isolation between modules | a change in one cannot break another | safer changes |
| scaffolds new services, CI and deployment | a rigid, known structure can be automated | faster start for developers |
| sets up metrics, health checks and SLO tracking by default | every service looks the same to an operator | faster diagnosis |
| handles common web vulnerabilities in its API design and checks | developers cannot easily write the unsafe form | not just "secure by default" but secure by construction |

Frameworks like this exist outside the big companies: web frameworks that escape output by default, ORMs and query builders that parameterize SQL, and internal platform templates that ship with logging, health endpoints and a pipeline. The Writing code section goes deeper into how to build safe libraries and types.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Application code is built on a framework. Continuous integration runs the framework's conformance checks. If green, a deploy gate checks the error budget. Then the service runs in production. A fix released in the framework flows back to every application on its next rebuild.">
    <defs><marker id="road-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H171" marker-end="url(#road-head)" />
    <path class="edge" d="M301 40H341" marker-end="url(#road-head)" />
    <path class="edge" d="M491 40H531" marker-end="url(#road-head)" />
    <path class="edge" d="M645 60V160H66V82" marker-end="url(#road-head)" />
    <text class="edge-label" x="380" y="190">framework fix reaches every app on rebuild</text>
    <g class="node node--proc"><rect x="1" y="20" width="130" height="60" rx="8" /><text x="66" y="40">app code</text><text x="66" y="62">+ framework</text></g>
    <g class="node node--ok"><rect x="171" y="20" width="130" height="40" rx="8" /><text x="236" y="40">CI checks</text></g>
    <g class="node node--call"><rect x="341" y="20" width="150" height="40" rx="8" /><text x="416" y="40">deploy gate</text></g>
    <g class="node node--muted"><rect x="531" y="20" width="228" height="40" rx="8" /><text x="645" y="40">production</text></g>
  </svg>
  <figcaption>Green checks mean the framework's classes of bug are absent; the framework is also the channel for fixes</figcaption>
</figure>

## Why everyone wins

- **Developers** adopt it because it removes chores, not because they are told to.
- **Security and SRE engineers** get one common surface on which to add features once and have all services receive them.
- **Reviews get cheaper.** A green build proves the code passes the framework's checks, so the review can skip those bug classes and spend time on design questions. When the framework stops releases once the error budget is spent, the reliability promise is enforced the same way.
- **Fixes spread.** A patch in the central framework reaches every application when it is next rebuilt with current dependencies. See [Staying current]({{ site.baseurl }}{% link _cicd/05-05-staying-current.md %}) for keeping that rebuild routine.

The same alignment shows up elsewhere. A system you can reason about (the Understandability section) is easier to debug and change. Designing for recovery (the Recovery section) lets you take more risk per release. Designing for change (the Designing for change section) helps you meet the next vulnerability and the next business request alike.

> **Note:** the idea is now mainstream policy. In 2024 many software vendors signed a US government "Secure by Design" pledge, which puts the burden of safe defaults on the producer. A paved road is how you meet it inside one company.

> **Key idea:** put the security and reliability rules into a framework that developers want to use anyway; then the rules come free with every service, reviews get cheaper and fixes spread on rebuild.
