---
title: "Incident roles"
order: 3
level: incidents
summary: "Who does what in a long reliability incident: commander, operations, communications and planning, how roles split as the incident grows, and how to hand one over."
topics: ["incident commander", "roles", "live document", "handoff"]
takeaways:
  - "Give each job to one named person: commander, operations lead, communications lead, scribe."
  - "The IC decides and delegates but does not type commands; only the operations lead changes the system."
  - "When work grows, split it so the new lead reports to the same parent, and keep an IC under about five direct reports."
  - "Use one channel and one pinned live document; write times in UTC and share dashboards with an absolute time range."
  - "Hand a role over by stating the current state, then the new person says aloud that they are the IC."
---

## One job per person

An incident that needs more than two people needs **separate jobs**. The structure comes from the Incident Command System that firefighters built, and every modern framework (the Workbook's, PagerDuty's open response docs, Atlassian's handbook) is a variation of it. The security-side description of the same roles is in [taking command]({{ site.baseurl }}{% link _srs/17-02-taking-command.md %}); here is the version for outages driven by telemetry.

| Role | Does | Does **not** | Telemetry job |
|---|---|---|---|
| **Incident commander (IC)** | decides, delegates, keeps the whole picture, calls the end | type commands or read logs | asks "what does the graph say?" and hears the answer |
| **Operations lead** | the only person (or team) who changes the system | decide priorities alone | owns the dashboards, queries and traces for the incident |
| **Communications lead** | status page, stakeholder updates, answers to support | debug | turns graphs into one clear sentence of impact |
| **Planning / scribe** | timeline, open actions, handoff notes, tickets | judge ideas | records timestamps of changes and of what the graphs did |

The person who declares the incident is the IC until someone else takes it; roles nobody has been given stay with the IC. A small incident has one person wearing all four hats, which is fine. The point is that the hats exist.

## The structure grows by splitting

When the work is too much for one role, **split it, and the new lead reports to the same parent**. A database failure plus a network failure at once does not make a better IC. It gives the operations lead two sub-leads.

<figure class="flow" style="--w: 702px">
  <svg viewBox="-2 -2 702 244" role="img" aria-label="Incident structure. The incident commander has three direct reports: operations lead, communications lead, and planning lead. The operations lead has two sub-teams, one for the database and one for the network.">
    <defs><marker id="o1403-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M380 60V80H181V98" marker-end="url(#o1403-arrow)" />
    <path class="edge" d="M380 60V98" marker-end="url(#o1403-arrow)" />
    <path class="edge" d="M380 60V80H604V98" marker-end="url(#o1403-arrow)" />
    <path class="edge" d="M181 150V170H76V188" marker-end="url(#o1403-arrow)" />
    <path class="edge" d="M181 150V170H246V188" marker-end="url(#o1403-arrow)" />
    <g class="node node--call"><rect x="285" y="10" width="190" height="50" rx="8" /><text x="380" y="35">incident commander</text></g>
    <g class="node node--proc"><rect x="111" y="100" width="140" height="50" rx="8" /><text x="181" y="125">ops lead</text></g>
    <g class="node node--proc"><rect x="305" y="100" width="150" height="50" rx="8" /><text x="380" y="125">comms lead</text></g>
    <g class="node node--proc"><rect x="509" y="100" width="190" height="50" rx="8" /><text x="604" y="125">planning / scribe</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="150" height="50" rx="8" /><text x="76" y="215">team: database</text></g>
    <g class="node node--muted"><rect x="171" y="190" width="150" height="50" rx="8" /><text x="246" y="215">team: network</text></g>
  </svg>
  <figcaption>Each person has one boss and a few reports; if a role gets small again, fold it back into its parent</figcaption>
</figure>

Keep the span small: an IC with more than about five direct reports is overloaded. The Workbook describes the same idea as delegation by default, with the IC holding anything not yet delegated.

## A command post and a live document

Everybody needs the same two places:

- **One channel** (and one call, if you talk) for decisions. Debugging chatter goes to side threads or to a side channel per sub-team; only decisions come back.
- **One live document**, pinned at the top of the channel. It is the memory of the incident for people who join late and for the postmortem afterwards.

```
# INC-1222-1  checkout 5xx
Status: investigating     Severity: SEV-2     Started: 14:02 UTC
IC: Ana    Ops: Bogdan    Comms: Carla    Scribe: Dan
Impact: ~8% of checkout requests fail (SLI error ratio, last 5 min)
Dashboards: <link with a fixed absolute time range>

## Timeline (UTC)
14:02  alert CheckoutBudgetBurningFast fired
14:06  incident declared, Ana IC
14:11  Bogdan: rolled back checkout v2 -> v1 (annotated)
14:17  error ratio back under 1%

## Open actions (owner, since)
- confirm that no orders were lost (Dan, 14:12)
```

Use UTC everywhere so people in different zones and the logs agree. Share dashboard links with an **absolute** time range, otherwise "now-1h" shows each reader a different picture an hour later.

> **Note:** The scribe writes down what the graphs did, not only what people said: "14:11 rollback, 14:17 error ratio under 1%". That pair of lines is what later tells you how long mitigation really took.

## Handing the role over

Long incidents outlive people: the shift ends, someone is tired, or someone with more experience arrives. A good handoff is short and explicit:

1. The outgoing person states the **current state** in about a minute: impact, what is known, what has been tried, who is doing what.
2. The incoming person repeats the key points and says "**I am the IC now**".
3. The old IC announces it in the channel, so nobody reports to the wrong person. The new IC may keep the old one as a deputy, but not as a second boss.

The same applies to every role. For the communications job in particular, [communications]({{ site.baseurl }}{% link _srs/17-06-communications.md %}) covers wording and meetings; [incident communication]({{ site.baseurl }}{% link _obs/14-05-incident-communication.md %}) covers the status page. PagerDuty's public IC training notes make one more point worth copying: the IC does not need deep technical knowledge of the system, because the job is coordination, not fixing.

> **Key idea:** Give each job to one named person (commander, operations, communications, planning), keep their reports few, work in one channel and one live document, and say "you are the IC now" aloud when the role changes hands.
