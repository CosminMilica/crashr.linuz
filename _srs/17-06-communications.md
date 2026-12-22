---
title: "Communications"
order: 6
level: crisis-management
summary: "The hardest technical problem in an incident is talking: misunderstandings, hedging, short meetings with agendas, a communications lead, and legal notification clocks."
topics: ["communications", "meetings", "notification deadlines", "need to know"]
takeaways:
  - "Be explicit and overcommunicate: ask for the message to be said back, and define words like contained and mitigated."
  - "Replace hedges with what you know and do not know, area by area."
  - "Keep syncs small and fixed-agenda, with a note-taker named by the commander at the start."
  - "Decide on purpose what each audience gets, and route it through one communications lead."
  - "Prepare draft statements with blanks ahead of time, and put regulatory clocks on the incident timeline from the start."
---

## Misunderstandings come first

Most communication failures in a response are plain misunderstandings. People who work together assume things that were never said. People who don't know each other use jargon, and the same acronym can mean something else in another team.

Example: a manager writes "ship it again once the incident is mitigated." The product team hears: once the attacker's files are deleted. The security team means: once we are confident the attacker cannot get back in. Both nod, and then the service goes live early.

The rules:

- **Be explicit, and overcommunicate.** Say what you mean even if you think it is obvious: "once every way back in is closed and we have checked for the attacker's access."
- **The speaker owns the message.** Only the sender can make sure it was understood, so ask the listener to say it back.
- Define the words that matter in the first meeting: "contained", "mitigated", "root cause", "all clear".

## Don't hedge, quantify

Under stress, people pad statements: "we're pretty sure we found all the malware". A decision maker cannot act on that. Replace it with what you know and what you don't, by area:

| Hedge | Better |
|---|---|
| "I think we got everything." | "Servers, NAS, mail and file shares: confident, we have logs. Hosted SaaS and the build system: not confident, we have no log coverage there." |
| "Probably only that account." | "One account confirmed. We have not yet checked service accounts and API tokens." |
| "Should be fixed." | "Fix deployed to 40 of 52 hosts; the other 12 are unreachable, owner is chasing." |

## Meetings: few people, fixed agendas

Short, frequent syncs (every two to four hours for the leads, plus legal and a few executives) keep everyone current. Keep them small: if most of the room is listening or reading email, the list is too long. The leads attend, then brief their own teams.

The IC opens every meeting with a prepared agenda and appoints a **note-taker**. Leads have no spare attention for notes, you forget what you were sure you would remember, and the notes are the raw material for the postmortem. If the incident may end up in court, ask legal how the notes must be kept.

```
Kickoff meeting
 1. IC names a note-taker
 2. Everyone: name, team, role
 3. Rules of engagement: confidentiality, OpSec limits,
    who decides, who is outside the circle, tell your lead when you switch tasks
 4. IC: where we stand, the problem in hand
 5. Discussion
 6. IC sums up actions and owners
 7. Resources? other teams? roadblocks?
 8. Next sync: who must come, who is optional

Sync meeting
 1. Note-taker   2. Status   3. Update from each thread
 4. Next steps   5. Ops lead assigns tasks; each person repeats theirs
 6. Next meeting 7. Ops lead updates the action tracker
```

## Right people, right detail

Everyone who hears a fragment of the story fills the gaps with guesses, and rumours leave the building quickly. The cure is to decide on purpose what each audience gets.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 229" role="img" aria-label="The communications lead sits in the middle. To the left, internal audiences: the incident response team gets everything, leadership gets a short brief, other staff get need-to-know. To the right, external audiences: customers and regulators are told within their deadlines, and law enforcement is given what it asks for.">
    <defs><marker id="comm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M290 112H255V32H221" marker-end="url(#comm-head)" />
    <path class="edge" d="M290 112H221" marker-end="url(#comm-head)" />
    <path class="edge" d="M290 112H255V192H221" marker-end="url(#comm-head)" />
    <path class="edge" d="M470 112H505V32H539" marker-end="url(#comm-head)" />
    <path class="edge" d="M470 112H539" marker-end="url(#comm-head)" />
    <path class="edge" d="M470 112H505V192H539" marker-end="url(#comm-head)" />
    <g class="node node--ok"><rect x="1" y="10" width="220" height="44" rx="8" /><text x="111" y="32">IR team: all</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="220" height="44" rx="8" /><text x="111" y="112">leadership: brief</text></g>
    <g class="node node--proc"><rect x="1" y="170" width="220" height="44" rx="8" /><text x="111" y="192">staff: need to know</text></g>
    <g class="node node--call"><rect x="290" y="90" width="180" height="44" rx="8" /><text x="380" y="112">comms lead</text></g>
    <g class="node node--call"><rect x="539" y="10" width="220" height="44" rx="8" /><text x="649" y="32">customers: on time</text></g>
    <g class="node node--call"><rect x="539" y="90" width="220" height="44" rx="8" /><text x="649" y="112">regulators: on time</text></g>
    <g class="node node--call"><rect x="539" y="170" width="220" height="44" rx="8" /><text x="649" y="192">police: if asked</text></g>
  </svg>
  <figcaption>One person feeds every audience with a different amount of detail, so the IC is not interrupted</figcaption>
</figure>

| Audience | What they need | Watch out for |
|---|---|---|
| executives | short updates: progress, blockers, consequences | decisions that need their sign-off (shutdown, notification) |
| IR team | the full state, continuously | information that must not spread beyond the team |
| rest of the company | whatever lets them help and not speculate | telling everyone invites leaks; telling nobody invites rumours |
| customers | what happened to them, what to do, when | contracts and law set deadlines; a shutdown also raises questions |
| regulators, auditors | the facts required by the rules that apply to you | deadlines are short and start at "aware", not at "finished investigating" |
| law enforcement | evidence and indicators they request | once they are involved they may ask for more than you planned to share |

### The communications lead

A **communications lead** (CL) takes this off the IC. They stay informed, brief executives, legal and regulators, answer sales and support, work with press and PR so that nobody outside the team contradicts the facts, and watch how far the story is spreading so the need-to-know rules are respected. A good writer is a better pick than a senior engineer.

Prepare a draft with blanks before you know the facts ("&lt;data type&gt; was accessed between &lt;date&gt; and &lt;date&gt;") and get legal to approve the structure ahead of time. Filling blanks takes minutes, writing from nothing takes hours.

> **Note:** the book says customers might ask for notice within 24 hours. That has become law and contract practice: the EU GDPR asks controllers to notify the supervisory authority within 72 hours of becoming aware of a personal data breach, the EU NIS2 directive asks for an early warning within 24 hours and a fuller notification within 72, and US-listed companies must report a cyber incident they judge material on Form 8-K within four business days of that judgement. Check which rules apply to you and put the clocks on the incident timeline from the start; the details are for your lawyers.

> **Key idea:** say exactly what you mean, say what you do and don't know, and keep meetings small and agenda-driven with a note-taker. Give each audience the right amount of detail through one communications lead, and prepare drafts before the facts arrive.
