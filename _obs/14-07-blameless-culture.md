---
title: "Blameless culture"
order: 7
level: incidents
summary: "Why blame destroys the facts you need, how to ask 'how' instead of 'why', how to hold a debrief, and how to grow a postmortem culture that learns beyond one root cause."
topics: ["blameless", "debrief", "learning", "culture"]
takeaways:
  - "Blame hides the facts: people punished for mistakes tell a shorter, safer story."
  - "Blameless means accountability for fixing the system; reword to name the missing guard, not the person."
  - "Ask how, not why: \"how did you decide to restart it?\" invites a description instead of a defence."
  - "Replay the dashboard as it looked at the time (range ending at 14:05) to avoid hindsight and find alert lag."
  - "Generate actions only after walking the decisions, and list where you got lucky; leaders must take part and reward closed actions."
---

## Blame hides the facts

After an incident the most valuable data is in people's heads: what they saw, what they expected, what made the risky step look reasonable. If people expect to be punished, they tell a shorter and safer story, and that data is gone. Everything else you build (templates, tools, reviews) works on whatever facts survive.

"Blameless" does not mean nobody is accountable. It means accountability is about **fixing the system and sharing what you know**, not about finding someone to hold responsible. A person who made a mistake is the best source for how the system let it happen, and they are the one who will not volunteer it in a culture of blame.

The easiest place to start is the wording of the document itself:

| Blameful | Blameless |
|---|---|
| "Dan ran the wrong command" | "The tool accepted a delete command with an empty filter" |
| "On-call was too slow to react" | "The alert had no runbook, and the right dashboard was four clicks away" |
| "The team ignored the warning" | "The warning fired 40 times last week without needing action" |
| "Human error" | (keep asking until you can name the missing guard) |

## Ask how, not why

The Etsy debriefing guide (a widely used public guide for facilitators) makes one simple rule: ask "how" and avoid "why". "Why did you restart the service?" invites a defence. "How did you decide to restart it, and what did you see on the screen?" invites a description, and descriptions are what you need.

Questions that work in a debrief:

- What did you notice first, and where? Which graph, log or alert?
- What did you expect to happen next? What happened instead?
- What else did you consider, and what made you choose this?
- What would a new engineer have needed to know here?
- Where was something confusing, or did something look normal that was not?

Ask the same questions about the parts that went **well**. The same skills that fixed the incident are normal work; learning how people made good calls under pressure is worth as much as learning how a guard failed.

## Hindsight is not what they saw

Once you know the answer, every graph looks obvious. To avoid it, **replay what the responders had**: open the dashboard with the time range ending at 14:05, not now, and see what was visible then. Look for lag (a panel that updates every minute, a `for: 10m` that delays the alert) and for the noise that made the real signal easy to miss. This is a telemetry exercise, and it often finds the best action items: an alert that fires 7 minutes sooner, a panel moved next to the one people actually open.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 154" role="img" aria-label="Two loops compared. Blame loop: an incident, finding who erred, details hidden, the failure returns. Learning loop: an incident, asking what made sense at the time, details shared, fixes that stick.">
    <defs><marker id="o1407-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 35H161" marker-end="url(#o1407-arrow)" />
    <path class="edge" d="M311 35H351" marker-end="url(#o1407-arrow)" />
    <path class="edge" d="M501 35H541" marker-end="url(#o1407-arrow)" />
    <path class="edge" d="M121 115H161" marker-end="url(#o1407-arrow)" />
    <path class="edge" d="M361 115H401" marker-end="url(#o1407-arrow)" />
    <path class="edge" d="M551 115H591" marker-end="url(#o1407-arrow)" />
    <g class="node node--muted"><rect x="1" y="10" width="120" height="50" rx="8" /><text x="61" y="35">incident</text></g>
    <g class="node node--call"><rect x="161" y="10" width="150" height="50" rx="8" /><text x="236" y="35">find who erred</text></g>
    <g class="node node--call"><rect x="351" y="10" width="150" height="50" rx="8" /><text x="426" y="35">details hidden</text></g>
    <g class="node node--call"><rect x="541" y="10" width="170" height="50" rx="8" /><text x="626" y="35">failure returns</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="120" height="50" rx="8" /><text x="61" y="115">incident</text></g>
    <g class="node node--proc"><rect x="161" y="90" width="200" height="50" rx="8" /><text x="261" y="115">ask what made sense</text></g>
    <g class="node node--proc"><rect x="401" y="90" width="150" height="50" rx="8" /><text x="476" y="115">details shared</text></g>
    <g class="node node--ok"><rect x="591" y="90" width="120" height="50" rx="8" /><text x="651" y="115">fixes stick</text></g>
  </svg>
  <figcaption>The top row is cheap this week and expensive next quarter; the bottom row is the other way round</figcaption>
</figure>

## Holding a debrief

A simple agenda that fits one hour for a moderate incident, based on the Atlassian handbook and the Etsy guide:

1. **Set the mindset**: blameless, the goal is learning, and nobody leaves with a punishment.
2. **Walk the timeline** from the document and fix any wrong times.
3. **Go decision by decision** with the "how" questions, with the dashboards replayed as they looked then.
4. **List what went well, what went badly, and where you got lucky.** Luck is a finding: it is a guard that did not exist but did not matter this time.
5. **Only then** generate actions, with open questions such as "what could we do to prevent this whole class of incident?" Writing the action list during step 3 closes the discussion too early.

Use a facilitator who was not the IC, so the person who ran the incident can also answer questions.

> **Note:** "Five whys" is common in public postmortem guides, and it is a fine way to get one level deeper. Treat its answer as one branch of a tree. Real incidents have several contributing factors, and a single chain hides the others.

## Growing the culture

A culture is made by what leaders reward. The Workbook's chapter is a good checklist, summarized here:

| Practice | Effect |
|---|---|
| Leaders **take part** in reviews and read the reports | the practice is not seen as a punishment |
| Review reports for blameful words before publishing | the tone stays safe |
| Reward **closing actions** and organization-wide improvements, not only writing | reports lead to change |
| Share widely: reading clubs, a monthly digest, the best reports as examples | people learn from incidents of other teams |
| Replay old incidents in training (the "Wheel of Misfortune") | new people practise roles before they need them |
| Review the process itself on a schedule | template and meetings do not rot |

Warning signs that it is failing: reports are written only for big incidents; the same actions come back every quarter; people avoid writing them "because there is no time"; and the reports are never read. Each is fixed by the same thing: time on the calendar, and leaders who ask about the outcome.

The newer research community around "learning from incidents" adds one more idea: do not only learn from the failures. **Near-misses**, normal work and the incidents where responders did well show how the system really operates, and they are usually the cheapest lessons you will find. Counting and tagging many incidents together is the next module.

> **Key idea:** People share facts only when it is safe, so ask "how did it make sense" instead of "who did it", replay what the responders actually saw, and reward the learning and the closed actions.
