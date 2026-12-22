---
title: "Specialists"
order: 2
level: roles
summary: "What security and reliability specialists do at each stage, the doctor analogy, generalists versus specialists, and how to read certifications and degrees."
topics: ["design review", "generalist", "certifications", "hiring"]
takeaways:
  - "Build specialist input into the lifecycle: design review first, audits during, independent testing before, a risk call at launch."
  - "An SRE and a security engineer can turn not ready into options: ship with mitigations, ship to 5% first, or wait."
  - "Do not roll your own crypto; use vetted libraries and managed services, and leave custom auth and audit systems to experts."
  - "A small org can use a generalist; a growing one specializes in areas like application security, fraud, privacy and identity."
  - "Weigh certifications, degrees and practical records together rather than relying on any one."
---

## Where specialists plug in

Specialist advice works best when it is built into the lifecycle, not added at the end. For security there are three classic touch points, and a launch-time risk call:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Four project stages in a row: design, build, verify, launch, joined by arrows. Under each stage an amber box shows the specialist activity attached to it: design review, ongoing audits, independent testing, and a launch risk call. Short arrows point from each amber box up to its stage.">
    <defs><marker id="roles2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 45H210" marker-end="url(#roles2-head)" />
    <path class="edge" d="M381 45H420" marker-end="url(#roles2-head)" />
    <path class="edge" d="M591 45H630" marker-end="url(#roles2-head)" />
    <path class="edge" d="M86 135V82" marker-end="url(#roles2-head)" />
    <path class="edge" d="M296 135V82" marker-end="url(#roles2-head)" />
    <path class="edge" d="M506 135V82" marker-end="url(#roles2-head)" />
    <path class="edge" d="M676 135V82" marker-end="url(#roles2-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="170" height="60" rx="8" /><text x="86" y="50">design</text></g>
    <g class="node node--proc"><rect x="211" y="20" width="170" height="60" rx="8" /><text x="296" y="50">build</text></g>
    <g class="node node--proc"><rect x="421" y="20" width="170" height="60" rx="8" /><text x="506" y="50">verify</text></g>
    <g class="node node--proc"><rect x="631" y="20" width="128" height="60" rx="8" /><text x="695" y="50">launch</text></g>
    <g class="node node--call"><rect x="1" y="136" width="170" height="60" rx="8" /><text x="86" y="166">design review</text></g>
    <g class="node node--call"><rect x="211" y="136" width="170" height="60" rx="8" /><text x="296" y="166">audits</text></g>
    <g class="node node--call"><rect x="421" y="136" width="170" height="60" rx="8" /><text x="506" y="166">outside test</text></g>
    <g class="node node--call"><rect x="631" y="136" width="128" height="60" rx="8" /><text x="695" y="166">risk call</text></g>
  </svg>
  <figcaption>Each specialist activity answers one question at one stage</figcaption>
</figure>

| Activity | Question it answers |
|---|---|
| security design review (start) | is security part of the design, or bolted on later? |
| audits (during) | is what we build still what the security spec says? |
| independent testing (before) | what can someone who did not build it find? |
| risk evaluation (at launch) | if we ship as is, can attackers get in, will a traffic spike take us down, how likely, and what stopgaps exist? |

A security engineer and an SRE together can turn "we are not ready" into numbers and options: ship with these mitigations, ship to 5% first, or wait.

## What to leave to experts

- **Cryptography.** "Don't roll your own crypto": use vetted libraries and managed services (TLS from your platform, a cloud KMS) instead of inventing algorithms or protocols.
- **Custom security infrastructure**: authentication, authorization and audit systems, and safe frameworks that remove whole bug classes.
- **Platforms and automation.** Reliability engineers are well placed to build org-wide infrastructure that every product team then uses.
- **Policies, training, practices** tuned to how your teams actually work, so developers can follow them without a security degree.

## Hiring: what is "a security person"?

Medicine is a good picture. Everyone has a general practitioner; only some problems need a cardiologist. Likewise all security people share a core, then specialize.

- **Small org, startup or open source project:** a generalist can cover most needs.
- **Growing org:** needs sharpen as the product does. Handling sensitive logs, then payments, then user-generated content, then email, each added new areas: application security, fraud and abuse, privacy, identity, insider risk, incident response.

| Signal | What it tells you | What it does not |
|---|---|---|
| certifications (CISSP, OSCP, cloud-vendor security exams and the like) | interest, discipline, a baseline of vocabulary; hands-on ones show real practice | that the person can solve your problems; some holders struggle to apply the material |
| degree, security-focused or PhD | depth in one domain, current research | work experience; fits niche problems well (say, car security) |
| practical record: open-source work, write-ups, CTFs, past systems | can do the job | nothing is guaranteed here either |

Look at all three together. A common sequence: an experienced first hire, then early-career people once someone can mentor them.

> **Note:** for outside help, such as an audit firm, check the same things: who exactly will do the work, and what they have found before.

> **Key idea:** build specialist input into every stage (design review, audits, independent test, launch risk call), keep crypto and platform work with experts, and hire for the skills your system needs by weighing experience, certificates and degrees together.
