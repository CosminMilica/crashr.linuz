---
title: "Plan & debt"
order: 3
level: recovery-aftermath
summary: "Turning the scope into recovery checklists people can claim, and handling the short-term shortcuts you take to eject an attacker so they do not become permanent."
topics: ["recovery checklist", "technical debt", "temporary mitigation", "rollback plan"]
takeaways:
  - "A recovery checklist line is specific, claimable by one person, marks dependencies and parallel work, and includes the undo."
  - "Use tested routines and share the checklist live where the attacker cannot read it."
  - "A manual shortcut leaves a gap with the source of truth: the next push may undo it, or it may stay forever."
  - "Before accepting a shortcut, ask who owns it, how soon it will be replaced and how to prove it is safe to remove."
  - "Label temporary changes with the incident, and put the reminder to switch automation back on in the same ticket."
---

## The recovery checklist

Everything you decided in scoping ends up in a **checklist**, or several for a big incident. Each line is one task that one person can claim by skill. When the incident commander sees a line ticked, they can trust it is done. A good line has five parts:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>Rotate DB key</code><small>task</small></span>
    <span class="part part--2"><code>DBA</code><small>skill / owner</small></span>
    <span class="part part--3"><code>vault ...</code><small>exact command</small></span>
    <span class="part part--4"><code>login ok</code><small>done when</small></span>
    <span class="part part--plain"><code>old key</code><small>undo if it fails</small></span>
  </div>
  <figcaption>One checklist line: what, who, how, how to know it worked, and how to back out</figcaption>
</figure>

Rules for a useful checklist:

- **Be specific.** Name the tool, the flags, the order. At 3 a.m. nobody should invent a command.
- **Mark dependencies**, and mark what can run in parallel. That is how a big recovery finishes in hours.
- **Include the undo.** Plans fail, and a plan with no rollback fails twice.
- **Use tested routines.** The recovery is the wrong time to try a new procedure for the first time.
- **Share it live**, in a place the whole team can edit and the attacker cannot read.
- Brief the team **with laptops closed** before a big step. Everyone should follow the explanation, not watch a progress bar.

NIST has published guidance on cybersecurity event recovery (SP 800-184) that stresses writing checklists in advance. Use it as a reference, but expect to adapt: a real attacker will not follow your script.

## Shortcuts create debt

To eject an attacker, you sometimes skip your own rules: add a firewall deny rule by hand on a live router, bypassing review and version control, so the attacker does not see the change coming. That works, and it also leaves a gap between the live system and the source of truth. The next automated push may undo your fix, or the fix may stay forever, forgotten.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 154" role="img" aria-label="A shortcut mitigation goes live, is tagged as temporary with an owner and a removal date, is written into the source of truth, and finally the temporary version is removed. A dashed warning shows the failure path: untagged, it is forgotten and becomes permanent.">
    <defs><marker id="debt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H189" marker-end="url(#debt-head)" />
    <path class="edge" d="M352 40H410" marker-end="url(#debt-head)" />
    <path class="edge" d="M573 40H631" marker-end="url(#debt-head)" />
    <path class="edge" d="M271 62V104" marker-end="url(#debt-head)" />
    <text class="edge-label" x="160" y="30">tag</text>
    <text class="edge-label" x="381" y="30">codify</text>
    <text class="edge-label" x="602" y="30">pay</text>
    <text class="edge-label" x="330" y="88">forgotten</text>
    <g class="node node--call"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">quick fix</text></g>
    <g class="node node--proc"><rect x="191" y="20" width="161" height="40" rx="8" /><text x="271" y="40">owner + date</text></g>
    <g class="node node--proc"><rect x="412" y="20" width="161" height="40" rx="8" /><text x="492" y="40">in the repo</text></g>
    <g class="node node--ok"><rect x="633" y="20" width="86" height="40" rx="8" /><text x="676" y="40">removed</text></g>
    <g class="node node--muted"><rect x="161" y="106" width="220" height="38" rx="8" /><text x="271" y="125">permanent mess</text></g>
  </svg>
  <figcaption>Every temporary mitigation needs a name on it and an end date, or it is permanent</figcaption>
</figure>

Before you accept a shortcut, ask:

| Question | Why it matters |
|---|---|
| How soon can we replace it? | sets the size of the debt |
| Who owns it, and have they agreed to pay it off? | unowned debt is never repaid |
| Will it cost uptime, and does it burn the error budget? | recovery must not become the next outage |
| How will people recognise it as temporary? | comments, ticket links and commit messages that say "temporary, see incident X" |
| How could a newcomer prove it is safe to remove? | write the removal test down now |
| What if it stays for six months? | the quarantine you meant for two weeks may outlive everyone's memory |
| Did a domain expert look for loopholes? | the plan's author is the worst person to find its holes |

> **Note:** one habit to copy from the book's warning: when you turn off automatic pushes so a manual change survives, put a reminder to turn them back on in the same ticket, with a date and a person.

> **Key idea:** a recovery checklist is a list of specific, claimable, reversible tasks; every shortcut you take to eject the attacker is debt that needs an owner, a visible label and an end date.
