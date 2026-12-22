---
title: "Audits & tabletops"
order: 6
level: disaster-planning
summary: "The first two kinds of test, which cost no downtime: audit the automatic systems responders rely on, and rehearse the human response in a tabletop exercise."
topics: ["audit", "restore drill", "tabletop exercise"]
takeaways:
  - "Test three layers separately: the automated systems, the processes, and the people, at least once a year."
  - "A restore drill is a script with a pass or fail: extract the backup, verify checksums, and time it to learn the real RTO."
  - "Audit that alerts still fire when a dependency such as mail or paging is down."
  - "A good tabletop is believable, has 10 to 20 decision points, makes people do the steps, and ends in owned action items."
---

## Why test at all

A plan nobody has tried is a guess. Test three things, and repeat at least once a year (more for critical systems):

| Test | Question |
|---|---|
| automated systems | do the backups, logs, alerts and updaters actually work? |
| processes | can responders follow the plans and playbooks, and do the tools work? |
| people | do they have the skills and the nerve for a real incident? |

Each layer can fail alone. Skilled responders without procedures act inconsistently. Perfect procedures nobody can open are never used. Automation nobody checks may have been broken for months.

## Audit the automatic systems

Check everything responders will depend on, including the dependencies of those systems:

| System | What to verify |
|---|---|
| backups | they run, land in a safe place, are kept for the right time, have the right permissions, and **restore to a working system** |
| event logs | they arrive complete and are retained as long as your policy says |
| patching | critical fixes reach every system quickly, both automatic and manual paths |
| alerts | each rule fires on a real trigger, and still fires when a dependency such as the mail server or paging service is down |
| communication tools | chat, email, the call bridge and the fallbacks work and keep their messages for the post-incident write-up |

A restore drill is a script, not a feeling. For a file backup it can be as small as this (tested with GNU coreutils, run in a scratch directory):

```
mkdir restore-test
tar -C restore-test -xzf latest.tar.gz
( cd restore-test && sha256sum -c ../manifest.sha256 )
```

A non-zero exit means the backup you thought you had is not usable. Databases need the equivalent: restore into a scratch instance, run a sanity query, compare row counts or a checksum, and time it so you know the real RTO.

> **Note:** audit on a schedule (quarterly or yearly), hand engineers the findings as work items, and check later that the fixes happened. An audit that ends in a report nobody reads only documents the gap.

## Tabletop exercises

A **tabletop** is a rehearsal around a table, or a video call. A facilitator presents a scenario in steps, and the participants say, and ideally do, what they would do. No production system is touched, so it is cheap and safe, and it works for events you cannot cause on purpose, such as a regional disaster or a vendor going bankrupt.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 236" role="img" aria-label="The tabletop loop. The facilitator gives an inject, for example an alert or a customer message. The players decide and act. The facilitator shows the consequence of those choices, which shapes the next inject. After 10 to 20 rounds, the group holds a debrief that ends with action items that have owners.">
    <defs><marker id="tab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H250" marker-end="url(#tab-head)" />
    <path class="edge" d="M441 40H510" marker-end="url(#tab-head)" />
    <path class="edge" d="M560 62V108H91V62" marker-end="url(#tab-head)" />
    <path class="edge" d="M690 62V184H512" marker-end="url(#tab-head)" />
    <text class="edge-label" x="320" y="96">next inject</text>
    <text class="edge-label" x="636" y="150">after 10-20</text>
    <g class="node node--call"><rect x="1" y="18" width="180" height="44" rx="8" /><text x="91" y="40">inject</text></g>
    <g class="node node--proc"><rect x="251" y="18" width="190" height="44" rx="8" /><text x="346" y="40">players act</text></g>
    <g class="node node--muted"><rect x="511" y="18" width="228" height="44" rx="8" /><text x="625" y="40">consequence</text></g>
    <g class="node node--ok"><rect x="251" y="162" width="260" height="44" rx="8" /><text x="381" y="184">debrief + owners</text></g>
  </svg>
  <figcaption>The scenario branches on what the players decide, like a choose-your-own-adventure book</figcaption>
</figure>

### What makes one good

| Feature | In practice |
|---|---|
| believable | base it on a realistic chain: a phished employee, an unpatched internet-facing server, a stolen CI token |
| detailed | the author researches it; the facilitator knows typical responses; hand out artefacts such as log excerpts, alerts and customer emails |
| decision points | a 60-minute session typically has 10 to 20 of them; a choice has consequences (take the mail server offline and you cannot send mail for the rest of the game) |
| interactive | participants **do** the step (open the playbook, page the person, draft the message), not just say they would |
| mixed audience | engineers, leadership, communications and legal, because the hard parts are often the hand-offs between them |
| useful ending | feedback on what worked and what did not, plus concrete action items with named owners |

Run the first tabletops on small, familiar scenarios. A common format is the "wheel of misfortune": one person plays the system, another the on-call, and the group works through a past or invented outage.

> **Key idea:** test the automation (a restore drill is a script with a pass or fail), then rehearse the people with a tabletop: realistic, branching, hands-on, and ending in action items with owners.
