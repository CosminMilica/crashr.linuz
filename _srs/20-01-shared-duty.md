---
title: "Shared duty"
order: 1
level: roles
summary: "Why security and reliability belong to everyone, what goes wrong when one isolated team carries them, and what specialists add."
topics: ["shared ownership", "non-functional requirements", "isolated teams"]
takeaways:
  - "Security and reliability are non-functional requirements every team carries, like a car whose every part has a safety job."
  - "A team that cannot make others change code just watches the same bugs return each release."
  - "Specialists add another viewpoint, judgment calls under uncertainty, and deep-skill work such as crypto and platforms."
  - "A specialist who only says no becomes a gate that teams route around."
---

## Two questions

Secure and reliable systems are made by processes, and processes are made by people. So two questions come before any tool choice:

1. **Who** in the organization is responsible for security and reliability?
2. **How** are those efforts built into the way the organization works?

The answers depend on your size, goals and culture (the Culture section picks that up). This section gives a map of the options.

## Everyone owns it

The tempting model is to hire a security team and an SRE team and let them "handle it". It fails for a simple reason: if that team cannot make other teams change their code, the same bugs come back every release. The specialists end up pushing the same rock uphill.

The working model: security and reliability are **non-functional requirements** of every system, and everyone who touches a system over its life shares them: developers, SREs, testers, tech leads, managers, writers, executives.

A car is a good picture. Almost every part has a safety or reliability job: seats that survive a crash, a windshield that cracks in a safe way, a seat belt that latches thousands of times. Nobody says "the safety team will make the car safe"; every part team does it, and a few experts guide them.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="Five lifecycle stages in a row: design, build, test, release, run, linked by arrows. Above them a wide blue bar says everyone owns security and reliability in every stage. Below them a wide amber bar says specialists advise, review and build shared tools in every stage.">
    <defs><marker id="roles1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 115H156" marker-end="url(#roles1-head)" />
    <path class="edge" d="M293 115H312" marker-end="url(#roles1-head)" />
    <path class="edge" d="M449 115H468" marker-end="url(#roles1-head)" />
    <path class="edge" d="M605 115H624" marker-end="url(#roles1-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="758" height="50" rx="8" /><text x="380" y="35">everyone: devs, SREs, testers, managers</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="136" height="50" rx="8" /><text x="69" y="115">design</text></g>
    <g class="node node--muted"><rect x="157" y="90" width="136" height="50" rx="8" /><text x="225" y="115">build</text></g>
    <g class="node node--muted"><rect x="313" y="90" width="136" height="50" rx="8" /><text x="381" y="115">test</text></g>
    <g class="node node--muted"><rect x="469" y="90" width="136" height="50" rx="8" /><text x="537" y="115">release</text></g>
    <g class="node node--muted"><rect x="625" y="90" width="134" height="50" rx="8" /><text x="692" y="115">run</text></g>
    <g class="node node--call"><rect x="1" y="170" width="758" height="50" rx="8" /><text x="380" y="195">specialists: advise, review, build shared tools</text></g>
  </svg>
  <figcaption>The whole lifecycle belongs to everyone; specialists lean in at each stage instead of owning one</figcaption>
</figure>

## What the specialists are for

If everyone is responsible, what is left for the expert? Three things:

| Role | Example |
|---|---|
| **Another viewpoint** | a security engineer looks at the app as an attacker would; an SRE maps the dependency chain and chooses the metrics that predict unhappy users |
| **Judgment calls under uncertainty** | no system is perfectly secure or perfectly reliable, so someone experienced must say what a risky launch could cost and which temporary mitigations exist |
| **Work that needs deep skill** | cryptography, custom authentication and audit systems, org-wide automation and platforms |

> **Note:** the job is not to sign off every change. A specialist who works alone and only says "no" becomes a gate that teams route around. The next modules show how to avoid that.

> **Key idea:** make security and reliability a requirement every team carries through the whole lifecycle, and use specialists to add viewpoint, judgment and deep skill, not to be the only people who care.
