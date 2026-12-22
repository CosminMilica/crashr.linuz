---
title: "Low friction"
order: 6
level: culture
summary: "Make the secure path the easy one: usability wins, self-service instead of tickets, honest communication, and empathy between security, SRE and developers."
topics: ["usability", "self-service", "communication", "empathy"]
takeaways:
  - "A control easier than what it replaces needs no persuasion: touching a security key beats typing a six-digit code."
  - "Retire an annoying process at the same moment, such as forced password changes once stolen passwords alone cannot log in."
  - "Build it in, and make it self-service: auto-approve low risk, ask peers for the rest."
  - "Overcommunicate: write down why, how success looks and how to roll back, with feedback channels, dashboards and regular updates."
  - "Build empathy by shadowing, rotating, joint fix-it days and public thank-yous."
---

## Usability is a security feature

A control that is easier than what it replaces needs no persuasion. The book's best example is two-factor sign-in. Touching a security key is faster than copying a six-digit code from a token. Passkeys, which are based on the same FIDO2 standard and can be stored on a phone or password manager, bring the same effect to ordinary users.

The better security also bought a policy change. Once a stolen password alone could not log in, the risk of password theft fell, so the organization could stop forcing frequent password changes. NIST's guidance on digital identity has advised against forced periodic changes (change only on evidence of compromise) since its 2017 revision, because forced rotation pushes people to weaker, predictable passwords. See [Password advice]({{ site.baseurl }}{% link _sec/03-08-password-advice.md %}).

When you plan a control, ask three questions: how long will adoption take, will it slow people down, and does the benefit exceed the cost? Look for chances to **retire** an annoying process at the same moment, so the new control is a net gain.

## Build it in, make it self-service

| Technique | What it means | Example |
|---|---|---|
| transparent functionality | the safe choice is the default in frameworks and libraries; developers do not even see the control | an HTTP library that refuses plain HTTP, an ORM that parameterizes queries |
| self-registration | people fix their own situation without waiting for a central team | an approval portal for software outside the allowlist |
| self-resolution | auto-approval for low risk, peer approval for the rest | access to a non-sensitive dataset granted by an automated check or by two teammates |

Example: an application allowlist blocks unknown programs, which stops most malware but also blocks legitimate tools. A self-service request that auto-approves known-good software, or asks a few peers for the rest, keeps the control strict without a ticket queue. Open-source allowlisting tools such as Santa for macOS work in this style. Peer voting is imperfect (someone will approve a game), but cheap and effective overall.

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 194" role="img" aria-label="Two lanes. The old path is file a ticket, wait in the queue, manual review, then access after days. The self-service path is a self-serve request, an automatic check or peer approval, then access after minutes.">
    <defs><marker id="cul6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 52H199" marker-end="url(#cul6-head)" />
    <path class="edge" d="M361 52H399" marker-end="url(#cul6-head)" />
    <path class="edge" d="M561 52H599" marker-end="url(#cul6-head)" />
    <path class="edge" d="M161 152H199" marker-end="url(#cul6-head)" />
    <path class="edge" d="M361 152H399" marker-end="url(#cul6-head)" />
    <text class="edge-label" x="41" y="14">old path</text>
    <text class="edge-label" x="54" y="114">self-service</text>
    <g class="node node--muted"><rect x="1" y="30" width="160" height="44" rx="8" /><text x="81" y="52">file ticket</text></g>
    <g class="node node--muted"><rect x="201" y="30" width="160" height="44" rx="8" /><text x="281" y="52">wait in queue</text></g>
    <g class="node node--muted"><rect x="401" y="30" width="160" height="44" rx="8" /><text x="481" y="52">manual review</text></g>
    <g class="node node--call"><rect x="601" y="30" width="160" height="44" rx="8" /><text x="681" y="52">access: days</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="160" height="44" rx="8" /><text x="81" y="152">self-serve</text></g>
    <g class="node node--proc"><rect x="201" y="130" width="160" height="44" rx="8" /><text x="281" y="152">auto or peers</text></g>
    <g class="node node--ok"><rect x="401" y="130" width="160" height="44" rx="8" /><text x="481" y="152">access: minutes</text></g>
  </svg>
  <figcaption>The same control, two paths: gating on a central team is slow, self-service keeps the check and removes the wait</figcaption>
</figure>

## Overcommunicate

Change goes down easier when people see why and how. Four habits:

- **Document the decision**: why it is happening, what success looks like, how it will be rolled back if things go badly, and whom to ask. Reliability targets also need a written rationale so the people measured by them understand them.
- **Open feedback channels**: a form, a tracker label, a mailbox. Two-way is the point.
- **Use dashboards**: show what each team needs to do and how it is going, and give the whole organization one picture of a rollout.
- **Send regular updates** for long programs (monthly is fine). Steady reports tell leadership that someone is watching.

## Build empathy

People fear what they do not understand. Reliability and security are shared jobs, so each group should know what the others do.

| Practice | Cost |
|---|---|
| shadow another team for a day or a week; write down improvements for both sides | very low, especially in one office |
| rotate people into the SRE or security team for several months | needs management support, brings back deep understanding |
| run joint fix-it days where several teams clear a backlog together | one day, doubles as team building |
| share duties from the start: developers help debug and fix what they ship | built into how teams work |
| say thank you, publicly | tiny; it sets the incentive |

Start such programs small, with one or two people. Success grows them.

> **Key idea:** friction is mostly a design choice: make the safe option the easy option, let people solve their own access needs, explain every change in writing, and swap places so the teams understand each other.
