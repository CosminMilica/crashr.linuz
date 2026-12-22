---
title: "Posture changes"
order: 5
level: designing-for-change
summary: "The medium-term change: raise your security posture by groups, not percentages, with dry runs, opt-in first and a fast feedback loop. Example: moving from codes to phishing-resistant sign-in."
topics: ["phased rollout", "dry run", "FIDO2", "passkeys"]
takeaways:
  - "Roll out a posture change by group, not by traffic percentage, with success criteria that must be met before the next phase."
  - "The team making the change should live through it first, or they will not notice that it hurts."
  - "Ramp strictness: optional first, then audit mode that logs who would be blocked, then enforce."
  - "Phishing-resistant sign-in (passkeys, FIDO2 keys) beats one-time codes, which a fake page can relay at once."
  - "Enrol a spare credential, tell people within minutes of old-way use, and design recovery so a help desk is not the weak path."
---

## Roll out by who, not by how much

A posture improvement is something you choose to do: stronger sign-in, encrypted internal traffic, a tighter network policy. It has a deadline, but nobody is about to be breached tomorrow, so there is time to do it well. Plan it as a series of phases, each with **success criteria** that must be met before the next one starts.

A traffic percentage does not make sense for most of these changes. A policy applies to a person or a system, not to a share of requests. So phase by **group**: a team, a set of services, a user population.

Where do you start?

| Start with | Good when | You get |
|---|---|---|
| the easiest group | you still need support and want visible wins | momentum, proof it works |
| the hardest group | you already have leadership backing | the bugs and edge cases while the blast radius is small |

Pick a group whose feedback you can get quickly, for example people who travel and use every device configuration. Whichever you choose, the team making the change should **live through it first**. If the people who write the policy never feel it, they will not notice that it is painful.

## Ramp the strictness too

Not every user has to meet the full rule on day one. Two dials make a change gentler:

- **Optional first.** Let people opt in. The early adopters find the problems, and when the change is a real improvement, many switch on their own.
- **Observe before you enforce.** Run the check in **audit mode**: log who would have been blocked and do not block them. You find systems wrongly in scope and the cases that will be hard, while nothing breaks.

<figure class="flow" style="--w: 734px">
  <svg viewBox="-2 -2 734 174" role="img" aria-label="A policy ramps through four stages: audit only, warn users, enforce, and retire the old way. A dashboard of who is still on the old way feeds the warn and enforce stages, showing whom to help or whom to move next.">
    <defs><marker id="pos-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 30H189" marker-end="url(#pos-head)" />
    <path class="edge" d="M351 30H379" marker-end="url(#pos-head)" />
    <path class="edge" d="M541 30H569" marker-end="url(#pos-head)" />
    <path class="edge" d="M271 110V52" marker-end="url(#pos-head)" />
    <path class="edge" d="M461 110V52" marker-end="url(#pos-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">audit only</text></g>
    <g class="node node--proc"><rect x="191" y="10" width="160" height="40" rx="8" /><text x="271" y="30">warn users</text></g>
    <g class="node node--call"><rect x="381" y="10" width="160" height="40" rx="8" /><text x="461" y="30">enforce</text></g>
    <g class="node node--ok"><rect x="571" y="10" width="158" height="40" rx="8" /><text x="650" y="30">retire old way</text></g>
    <g class="node node--muted"><rect x="151" y="112" width="420" height="44" rx="8" /><text x="361" y="134">dashboard: who is still on the old way?</text></g>
  </svg>
  <figcaption>Each step is a gate: move on when the dashboard shows the group is ready, not when the calendar says so</figcaption>
</figure>

## Example: phishing-resistant sign-in

One-time codes from an app or token stop password theft but not live phishing: a user can be tricked into typing the code into a fake page, which relays it at once. Hardware-backed credentials that bind to the real site's origin do not have this weakness. Google began exploring this in 2011, chose FIDO U2F security keys, rolled them out from 2013 and had switched off one-time codes company-wide by 2015.

The industry standards have moved on since: U2F grew into **FIDO2 / WebAuthn**, and **passkeys** (FIDO credentials that can be synced between a person's devices, which is why they can replace passwords as well) are now supported by major operating systems, browsers and password managers. If you start this change today, you would likely choose passkeys or security keys. The rollout lessons are unchanged:

| Lesson | What it looked like |
|---|---|
| it must work for everyone | accessibility was a requirement, not a footnote |
| make it easy and fast | the new way was quicker than typing a code, so people opted in |
| self-service | users enrolled themselves, with help desks only for the first adopters and hard cases |
| allow several credentials | enrol a spare key so a lost one is not a lockout |
| prove it helps | explain the risk it removes, and listen to feedback |
| tight feedback on non-compliance | tell people within minutes or hours that they used the old way |
| work the long tail | count requests by application to learn which one to fix next |
| plan the exception path | a fallback that still needs the strong factor, for rare cases like setting up a phone |

> **Note:** recovery is part of the design. If a lost key leads to an easy reset by a help desk, an attacker will use the help desk. Decide how recovery works, and how much it costs, before you enforce.

> **Key idea:** ship a posture change group by group, optional before mandatory and audit before enforce, with success criteria per phase, a dashboard of who is left, and a fast loop that tells people when they are off the new path.
