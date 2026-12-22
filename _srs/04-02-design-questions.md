---
title: "Design questions"
order: 2
level: design-tradeoffs
summary: "Put reliability and security questions into every design document, and review early, while changes are still cheap."
topics: ["design doc", "design review", "SLO", "threat model"]
takeaways:
  - "Add a fixed set of reliability and security questions to the design template, answered in writing and reviewed by someone else."
  - "Ask about scale, redundancy, dependencies, data integrity, service levels (SLOs as numbers) and security and privacy."
  - "Dependency cycles break recovery: the tool that restarts the service must not need the service."
  - "Quiet dependencies like DNS, certificate checks and the clock are the ones nobody lists and everyone notices in an outage."
  - "\"No security considerations\" is valid only if explicit and reasoned, because a blank looks like a forgotten section."
---

## Ask before you build

The cheapest place to find a missing requirement is the design document. Big engineering organizations add a fixed set of reliability and security sections to their design template, so that no team can skip the thinking. Even a small team can copy the idea: one page of questions, answered in writing, reviewed by someone who did not write the design.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Five stages left to right: idea, design doc with reliability and security questions, early design review with security and operations people, build and test, launch review. The cost of changing the design is lowest at the design doc stage and highest at the launch review.">
    <defs><marker id="dq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 40H141" marker-end="url(#dq-head)" />
    <path class="edge" d="M281 40H311" marker-end="url(#dq-head)" />
    <path class="edge" d="M451 40H481" marker-end="url(#dq-head)" />
    <path class="edge" d="M611 40H641" marker-end="url(#dq-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="100" height="40" rx="8" /><text x="51" y="40">idea</text></g>
    <g class="node node--ok"><rect x="141" y="20" width="140" height="40" rx="8" /><text x="211" y="40">design doc</text></g>
    <g class="node node--ok"><rect x="311" y="20" width="140" height="40" rx="8" /><text x="381" y="40">early review</text></g>
    <g class="node node--proc"><rect x="481" y="20" width="130" height="40" rx="8" /><text x="546" y="40">build, test</text></g>
    <g class="node node--call"><rect x="641" y="20" width="118" height="40" rx="8" /><text x="700" y="40">launch</text></g>
    <path class="edge" d="M141 170H759" />
    <path class="edge" d="M141 165C300 164 450 150 560 125C640 105 700 85 759 80" style="stroke: var(--amber-500); stroke-width: 3" />
    <text class="edge-label" x="211" y="196">cheap to change</text>
    <text class="edge-label" x="660" y="196">costly, rushed</text>
    <text class="edge-label" x="450" y="110">cost of a change</text>
  </svg>
  <figcaption>The same fix costs little at the design stage and a lot after launch. Review early, not only at the end</figcaption>
</figure>

## Questions to put in the template

| Topic | Ask |
|---|---|
| Scale | How do data size and traffic grow? What resources do you need first, and how long does it take to get more? |
| Redundancy | What happens on local data loss or a short outage? Which data is backed up, how is it restored, and what happens between loss and restore? Can you serve a partial restore? |
| Dependencies | What happens when each dependency is down? What must be up before you can start? Include the quiet ones: DNS lookups, certificate checks, reading the clock. Do you create a cycle, such as needing a system that itself needs you to run? |
| Data integrity | How will you find out about corruption or loss (user error, your bugs, storage bugs, a lost site)? How long until you notice? How do you recover from each? |
| Service levels | Which SLOs do you promise, as numbers (availability, p95 and p99 latency)? How do you measure them, and what do you do when you miss? |
| Security and privacy | Which attacks matter here? What is the worst case, and what prevents or limits it? Which dependencies or libraries have known weaknesses? If there is nothing to say, write that down and why. |

Two of these deserve a note. **Dependency cycles** are the classic way a recovery fails: the tool that restarts the service needs the service. The **quiet dependencies** (name resolution, time, the identity provider) are the ones nobody lists and everybody notices during an outage.

> **Note:** "no security considerations" is a legitimate answer only if it is explicit and reasoned. A blank section looks identical to a forgotten one.

## Review early, with the right people

Once the document is stable, ask for a short security design review. Catching a systemic problem at this stage avoids a late block at the final review, and design reviews can happen long before anyone writes code. Invite the security and operations people if your organization has them, and if it does not, invite someone who has run something like it in production. The method for the security half is a threat model: see [Threat models]({{ site.baseurl }}{% link _ctr/07-04-threat-models.md %}) in the container course for a worked approach.

Requirements beyond the system matter too. Include two velocity questions: how quickly can developers change and debug this (language, frameworks, tests, build), and how long from a finished change to users having it? They compete with security and reliability for the same budget, and they are the subject of the last module here.

> **Key idea:** make a fixed list of reliability and security questions part of every design document and review it early; the answers cost minutes now and weeks after launch.
