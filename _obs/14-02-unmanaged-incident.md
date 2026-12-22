---
title: "Unmanaged incidents"
order: 2
level: incidents
summary: "What an incident looks like when nobody runs it: tunnel vision, freelancing and silence, and how overlapping changes make your own telemetry unreadable."
topics: ["incidents", "coordination", "annotations", "freelancing"]
takeaways:
  - "An unmanaged incident usually fails on coordination, communication or control, not skill: managing it is a job nobody was given."
  - "Typical failures are tunnel vision, freelancing, silence, and no owner of the end."
  - "Three people changing three things in one minute breaks the experiment; announce before you change in one incident channel."
  - "Put each change on the graph with a Grafana annotation made the moment you act."
  - "Break the spiral aloud: declare the incident, name the commander, one channel, and a time for the next update."
---

## A problem that gets worse by itself

The classic bad incident has no villain. A page arrives, a dozen capable people join, and each of them starts helping. Twenty minutes later the system is still down, nobody knows what has been tried, and a director is asking for news in three different chats. The trouble is not skill. It is that **managing the incident** (coordinating, deciding, informing) is a job, and nobody was given it.

The Workbook calls the goals of incident management the three Cs: coordinate the response, communicate inside and outside the team, keep control. When an incident goes wrong, one of the three is usually the cause. Here is what each failure looks like from the inside.

| Failure | What you see | What it does to the response |
|---|---|---|
| **Tunnel vision** | everyone stares at the same error graph; no one asks "who has told the customers?" | the technical work is fine, the incident is not |
| **Freelancing** | someone restarts a pod, someone else raises a limit, a third rolls back, none of it announced | changes overlap, nobody knows which one helped |
| **Silence** | updates go to a private chat, or to nobody | people ask the responders directly, which slows them down |
| **No owner of the end** | the graph recovers, people drift away, nobody says "resolved" | the status page stays red, the follow-up never starts |

## The loop that feeds itself

<figure class="flow" style="--w: 754px">
  <svg viewBox="-2 -2 754 164" role="img" aria-label="The unmanaged incident spiral. An alert fires, everyone joins, each person digs alone, their changes overlap, the cause is hidden by noise, stakeholders ping the responders, the responders are distracted and have less time to investigate, which feeds back into each person digging alone.">
    <defs><marker id="o1402-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 35H171" marker-end="url(#o1402-arrow)" />
    <path class="edge" d="M331 35H371" marker-end="url(#o1402-arrow)" />
    <path class="edge" d="M541 35H581" marker-end="url(#o1402-arrow)" />
    <path class="edge" d="M666 60V110" marker-end="url(#o1402-arrow)" />
    <path class="edge" d="M581 135H531" marker-end="url(#o1402-arrow)" />
    <path class="edge" d="M341 135H291" marker-end="url(#o1402-arrow)" />
    <path class="edge" d="M181 110V60" marker-end="url(#o1402-arrow)" />
    <text class="edge-label" x="95" y="88">less investigation</text>
    <g class="node node--proc"><rect x="1" y="10" width="130" height="50" rx="8" /><text x="66" y="35">alert fires</text></g>
    <g class="node node--proc"><rect x="171" y="10" width="160" height="50" rx="8" /><text x="251" y="35">everyone joins</text></g>
    <g class="node node--call"><rect x="371" y="10" width="170" height="50" rx="8" /><text x="456" y="35">each digs alone</text></g>
    <g class="node node--call"><rect x="581" y="10" width="170" height="50" rx="8" /><text x="666" y="35">changes overlap</text></g>
    <g class="node node--muted"><rect x="581" y="110" width="170" height="50" rx="8" /><text x="666" y="135">cause is hidden</text></g>
    <g class="node node--muted"><rect x="341" y="110" width="190" height="50" rx="8" /><text x="436" y="135">stakeholders ping</text></g>
    <g class="node node--muted"><rect x="71" y="110" width="220" height="50" rx="8" /><text x="181" y="135">responders distracted</text></g>
  </svg>
  <figcaption>Adding people without adding structure makes the incident slower: every extra person adds both help and noise</figcaption>
</figure>

## Why your telemetry suffers too

Troubleshooting works by changing one thing and watching a graph (see [test and treat]({{ site.baseurl }}{% link _obs/13-05-test-and-treat.md %})). Three people changing three things in the same minute breaks that experiment: the error rate drops and nobody can say why. Worse, a change made in panic can be the **second** problem, and it is hidden under the first.

Two cheap habits fix most of it:

1. **Announce before you change**, in the one incident channel: "I am restarting checkout-api in zone b now." The incident commander can say no.
2. **Put the change on the graph.** Grafana annotations draw a vertical marker on every panel. A change record written the moment you act is far better than reconstructing it from shell history afterwards:

```
curl -X POST "$GRAFANA_URL/api/annotations" \
  -H "Authorization: Bearer $GRAFANA_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tags":["incident","change"],"text":"restart checkout-api zone b"}'
```

Without a `time` field the annotation is stamped with the current time. Use a service account token with the least role that can write annotations (see [access control]({{ site.baseurl }}{% link _obs/10-08-access-control.md %})). The command was not run against a real server for this course; check the annotations API page in the current Grafana docs for the fields your version supports.

## Breaking the spiral

You do not need a perfect process to stop the loop. You need someone to say four sentences out loud:

- "**This is an incident.** I am declaring it." (see [declaring incidents]({{ site.baseurl }}{% link _obs/14-04-declaring-incidents.md %}))
- "**I am the incident commander.** Until someone takes over, I decide."
- "**Everything goes in this channel**, and every change is announced first."
- "**Next update at 14:30.**"

The roles behind those sentences are in [incident roles]({{ site.baseurl }}{% link _obs/14-03-incident-roles.md %}). For the first minutes of a security-flavoured incident, [taking command]({{ site.baseurl }}{% link _srs/17-02-taking-command.md %}) says the same thing from the other side, and [triage]({{ site.baseurl }}{% link _srs/17-01-triage.md %}) helps you decide whether it is an incident at all.

> **Note:** Heroics are a symptom, not a strength. If the incident was solved because one person stayed up all weekend and remembered a trick, the next one depends on that person again. Write it down as an action item.

> **Key idea:** An unmanaged incident fails on coordination, communication and control, not on skill; announce every change and name one person to run the response.
