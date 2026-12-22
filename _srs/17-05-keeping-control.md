---
title: "Keeping control"
order: 5
level: crisis-management
summary: "What the incident commander does all day: the check-in loop, parallel work, handovers every 12 hours at most, and the morale of the team."
topics: ["IC loop", "handover", "follow-the-sun", "morale"]
takeaways:
  - "The commander steers full time; if you catch yourself reading logs, hand the task to the ops lead."
  - "Assign foreseeable work early: indicator list, remediation lead, draft communications and the postmortem owner."
  - "Cap shifts at about 12 hours; small teams accept a slower response because hero mode produces worse work."
  - "A handover ends with the incoming commander able to say what the next 12 hours of work are, and owning the documents."
  - "Meals, sleep and visible rest by the commander are part of the job, not extras."
---

## The IC steers

Once the team is working, the IC's job is to predict what it needs and provide it before it becomes a problem. That is a full-time job. If you catch yourself reading logs or running a quick query, step back: you have become an extra operator, and nobody is steering. Give the task to the ops lead.

The loop an IC runs, in plain steps:

1. Ask each lead: status? new facts others need? blockers? more people or resources? overloaded? fatigue?
2. Update the shared status document and dashboards.
3. Are executives, legal and other stakeholders current?
4. Do you need help yourself?
5. Is any work that could run in parallel waiting for someone to start it?
6. Do you have enough information to decide on remediation?
7. How long until the leads can report again?
8. Is the incident over? If not, go back to step 1.

A decision mnemonic from the military helps within the loop: **observe, orient, decide, act** (OODA). New facts arrive all the time; the reminder is to fit them into the big picture and decide with intent, instead of reacting to whatever came in last.

## Run things in parallel

A well-practiced team splits the response into pieces that run side by side. Whenever you foresee a task you will need later, assign it now.

| Start early | Why |
|---|---|
| a **shareable indicator list**, redacted from raw notes | law enforcement or an outside firm will ask for it; raw notes are not shareable |
| a **remediation lead** who studies confirmed compromised areas | the cleanup plan exists the moment the investigation ends |
| **draft communications** | blanks can be filled in later; a skeleton approved in advance saves hours |
| the **postmortem owner** | notes made while it happens beat memory afterwards |

Roles can be created at any time. They are cheap, and an unowned task is the thing most likely to be dropped.

## Hand it over before they drop

Tired people make mistakes faster than they fix them. An incident that lasts days is a relay race:

- Cap shifts, including the IC's, at about **12 continuous hours**.
- With enough staff, split into two teams that cover round the clock. With staff in several regions, use **follow the sun**: each region works its daytime and passes on.
- A small team cannot do that. Accept a slower response so that people can sleep. "Hero mode" works for a day, produces worse work, and should be rare.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="A timeline of 36 hours with two teams. Team A works hours 0 to 12 and rests hours 12 to 24. Team B rests during hours 0 to 12 and works hours 12 to 24. Team A takes over again at hour 24. A handover happens at hour 12 and again at hour 24.">
    <defs><marker id="keep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M310 18V160" style="stroke-dasharray:5 5" />
    <path class="edge" d="M530 18V160" style="stroke-dasharray:5 5" />
    <text class="edge-label" x="40" y="55">team A</text>
    <text class="edge-label" x="40" y="125">team B</text>
    <g class="node node--proc"><rect x="90" y="30" width="216" height="50" rx="8" /><text x="198" y="55">on shift</text></g>
    <g class="node node--muted"><rect x="314" y="30" width="212" height="50" rx="8" /><text x="420" y="55">rest</text></g>
    <g class="node node--proc"><rect x="534" y="30" width="216" height="50" rx="8" /><text x="642" y="55">on shift</text></g>
    <g class="node node--muted"><rect x="90" y="100" width="216" height="50" rx="8" /><text x="198" y="125">rest</text></g>
    <g class="node node--ok"><rect x="314" y="100" width="212" height="50" rx="8" /><text x="420" y="125">on shift</text></g>
    <g class="node node--muted"><rect x="534" y="100" width="216" height="50" rx="8" /><text x="642" y="125">rest</text></g>
    <g class="node node--call"><rect x="255" y="172" width="110" height="36" rx="8" /><text x="310" y="190">handover</text></g>
    <g class="node node--call"><rect x="475" y="172" width="110" height="36" rx="8" /><text x="530" y="190">handover</text></g>
    <text class="edge-label" x="90" y="236">hour 0</text>
    <text class="edge-label" x="310" y="236">hour 12</text>
    <text class="edge-label" x="530" y="236">hour 24</text>
    <text class="edge-label" x="750" y="236">36</text>
  </svg>
  <figcaption>Two teams, shifts of at most 12 hours, a formal handover at every change</figcaption>
</figure>

**Prepare the handover.** Update the tracking document, evidence notes and every record, then hold a short meeting with a fixed order. A good agenda:

1. The outgoing IC picks a note-taker, ideally someone arriving.
2. Outgoing IC summarises the current state.
3. Outgoing IC says what they would do in the next 12 hours if they were staying.
4. Everyone discusses.
5. Incoming IC says what they will do in the next 12 hours.
6. Set the next meeting times.

Each lead also hands over to their own replacement. The incoming IC has to be able to answer "what is the next 12 hours of work?" before the meeting ends. If they cannot, the handover is not finished. The new IC also needs ownership of the documents, not just read access.

## Morale is part of the job

| Habit | Why |
|---|---|
| **Eat** | hungry people get irritable and slow; plan breaks and food |
| **Sleep** | past a point, more hours produce more errors than progress; leaders must order rest for people who will not take it |
| **Destress** | when the team is stuck waiting (a restore, a long scan), do something shared and unrelated |
| **Watch for burnout** | cynicism, "we can't win", a key person going silent: talk frankly and offer relief |
| **Lead by example** | people believe self-care is allowed when the IC visibly sleeps and eats |

> **Key idea:** the IC steers: they never join the technical work. Check in on a loop, start every parallel task you can foresee, and hand over before people hit about 12 hours, with a written state and an agenda. A rested team makes fewer mistakes than a heroic one.
