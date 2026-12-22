---
title: "Incident communication"
order: 5
level: incidents
summary: "Status pages, stakeholder updates and update cadence for reliability incidents: who needs what, a fixed message shape, and turning an SLI into one clear sentence."
topics: ["status page", "stakeholders", "cadence", "updates"]
takeaways:
  - "Silence is the worst update; a short honest one beats a long wait."
  - "Write for four audiences (responders, support, leadership, customers), with one named communicator."
  - "Host the status page outside your own infrastructure; resolve only after a pre-agreed healthy period, not when the fix ships."
  - "Use a fixed template that starts with what the customer sees, quantified from the SLI; never guess a cause or an ETA in public."
  - "Promise the next update time and keep it, even to say no change; turn `1 / error_ratio` into 1 in N."
---

## Silence is the worst update

While you fix the problem, other people are making decisions without you: customers are deciding whether to retry or leave, support is answering tickets, managers are deciding whether to wake someone higher up. Every one of them is happier with a short, honest update than with a long wait. Atlassian's incident communication guide argues that saying nothing during an outage hurts trust more than the outage does. Wording and hedging for the security case are in [communications]({{ site.baseurl }}{% link _srs/17-06-communications.md %}); this module is about the machinery for outages.

## Four audiences, four channels

The communications lead writes for different readers. This is that role's job (see [incident roles]({{ site.baseurl }}{% link _obs/14-03-incident-roles.md %})), not the responders':

| Audience | Needs | Channel | Detail |
|---|---|---|---|
| **Responders** | decisions, who does what | incident channel, live document | full technical |
| **Support / front line** | what to tell customers, workarounds | a support channel or ticket macro | impact in plain words, no internals |
| **Leadership, partners** | scale, risk, next update time | short email or chat post | a few lines, numbers |
| **Customers** | is it me, is it known, when is the next news | status page, plus email or in-app banner | symptom, not cause |

Pick **one** primary place for customers (the status page) and send everything else to it. Host the status page **outside** the infrastructure it describes; a status page that goes down with your cluster is useless. Many teams use a hosted service or a static site on a different provider.

## Status lifecycle

Most status pages use the same four stages, so customers know what each word means:

<figure class="flow" style="--w: 694px">
  <svg viewBox="-2 -2 694 114" role="img" aria-label="Four status stages in order: investigating, identified, monitoring, resolved. A return arrow below the first three stages shows that updates repeat on the agreed schedule even when there is no news.">
    <defs><marker id="o1405-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 35H201" marker-end="url(#o1405-arrow)" />
    <path class="edge" d="M331 35H381" marker-end="url(#o1405-arrow)" />
    <path class="edge" d="M511 35H561" marker-end="url(#o1405-arrow)" />
    <path class="edge" d="M446 60V90H76V62" marker-end="url(#o1405-arrow)" />
    <text class="edge-label" x="261" y="82">next update on time, even with no news</text>
    <g class="node node--call"><rect x="1" y="10" width="150" height="50" rx="8" /><text x="76" y="35">investigating</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="130" height="50" rx="8" /><text x="266" y="35">identified</text></g>
    <g class="node node--proc"><rect x="381" y="10" width="130" height="50" rx="8" /><text x="446" y="35">monitoring</text></g>
    <g class="node node--ok"><rect x="561" y="10" width="130" height="50" rx="8" /><text x="626" y="35">resolved</text></g>
  </svg>
  <figcaption>Investigating means "we know there is a problem"; identified means "we know what it is"; monitoring means "a fix is in and we are watching the graphs"</figcaption>
</figure>

Do not go to *resolved* when the fix is deployed; go to *monitoring*, and resolve only when the SLI has been healthy for a period you decided in advance (for example, twice the length of your short burn-rate window). Reopening a resolved incident costs more trust than waiting 20 more minutes.

## The shape of an update

Fix the shape once, in a template, so nobody writes prose at 3 a.m.:

```
[Investigating] Some checkout payments are failing

Impact:   About 1 in 12 checkout attempts fails since 14:02 UTC. Browsing is not affected.
Action:   We rolled back the latest release and are watching error rates.
Workaround: Retrying the payment usually works.
Next update: 14:45 UTC, or sooner if something changes.
```

Rules for the content:

- **Start with what the customer sees**, not the component that broke. "Payments fail" beats "the payments pod crash-loops".
- **Quantify**, and say how you know: a ratio from your SLI is better than "some users".
- **Never guess a cause or an ETA** in public. Promise the next *update*, not the fix.
- **Same voice every time**: one person writes, the IC approves.
- **Say "no change"** when the time comes and nothing is new. It is an update.

## From graph to sentence

The communications lead should not have to read PromQL. Give them a number they can quote. The error ratio of the SLI turns into "1 in N" with one division:

```
1 / checkout:sli_error:ratio_rate5m
```

An error ratio of 0.08 reads as "about 1 in 12". Pin that panel, with the window it uses, at the top of the incident dashboard. Round, and always say the time window.

## Cadence

The cadence follows the severity from [declaring incidents]({{ site.baseurl }}{% link _obs/14-04-declaring-incidents.md %}). Example targets, to be set by you:

| Level | First public update | Then every |
|---|---|---|
| SEV-1 | within 15 to 30 minutes of declaring | 30 minutes |
| SEV-2 | within an hour | 60 minutes |
| SEV-3 and below | internal only, unless a customer asks | when something changes |

Atlassian's guide also recommends a zero-tolerance policy for incidents involving security or data loss: communicate every time, however small. After resolution, post one closing update with the duration and a link to the postmortem when it is ready (see [postmortems]({{ site.baseurl }}{% link _obs/14-06-postmortems.md %})). Its simple outline works: acknowledge and apologize, explain what happened, explain what you fixed and changed, and close.

> **Note:** Keep an out-of-band path for the incident team itself. If chat and email run on the same platform that is failing, you need a phone bridge or a second tool. The same point from the security side is in [plans and playbooks]({{ site.baseurl }}{% link _srs/16-04-plans-and-playbooks.md %}).

> **Key idea:** Name one communicator, use a fixed message template on a status page hosted outside your own infrastructure, quantify impact from the SLI, and keep to the update times you promised even when nothing has changed.
