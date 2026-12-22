---
title: "Plans & playbooks"
order: 4
level: disaster-planning
summary: "What a response plan must cover, how playbooks differ from it, how to communicate when chat or email is down or compromised, and where to keep the documents."
topics: ["response plan", "playbook", "out-of-band communication"]
takeaways:
  - "A response plan says who does what across teams; a playbook is a numbered, tested procedure for one task."
  - "Update a playbook in the same change that alters the system, naming exact commands, expected output and when to escalate."
  - "Your chat may be down or watched by the attacker, so the backup channel must not share its identity provider or account."
  - "Keep copies of plans where you can read them during the disaster, and know your external reporting deadlines in advance."
---

## Plan and playbook are different things

Under stress people have little information and little time. Written material takes decisions off their shoulders. There are two layers, with different readers and a different life span:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="Three layers from the top down. The company incident policy sets the rules. The team response plan says who does what and when, per class of incident. Playbooks are step by step procedures for one task, owned by one team. An arrow on the right shows that the lower layers change more often and are more detailed.">
    <defs><marker id="plan-layer-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 62V106" marker-end="url(#plan-layer-head)" />
    <path class="edge" d="M200 150V194" marker-end="url(#plan-layer-head)" />
    <path class="edge" d="M740 30V220" marker-end="url(#plan-layer-head)" />
    <text class="edge-label" x="260" y="90">refers to</text>
    <text class="edge-label" x="260" y="178">refers to</text>
    <g class="node node--muted"><rect x="1" y="18" width="720" height="44" rx="8" /><text x="361" y="40">incident policy: the company rules</text></g>
    <g class="node node--proc"><rect x="1" y="106" width="720" height="44" rx="8" /><text x="361" y="128">response plan: who, when, which approach</text></g>
    <g class="node node--call"><rect x="1" y="194" width="720" height="44" rx="8" /><text x="361" y="216">playbooks: exact steps for one task</text></g>
    <text class="edge-label" x="740" y="258" style="text-anchor:end">more detail, more edits</text>
  </svg>
  <figcaption>The policy rarely changes; playbooks change whenever a system does</figcaption>
</figure>

| | Response plan | Playbook |
|---|---|---|
| purpose | the overall approach for a class of incident | exact steps for one task, start to end |
| reader | the commander and the team | whoever is on call, possibly tired and unfamiliar |
| scope | cross-team | one team's system |
| example | "network connectivity incident: what to check, when to call leadership" | "log in to the edge firewall and list the active rules" |

## What a response plan covers

| Topic | Question it answers |
|---|---|
| reporting | how does an incident reach the team, from staff, customers and alerts? |
| triage | who looks first, and by when? |
| SLOs | how fast do responders act at each priority? |
| roles | who does what, who deputises? |
| outreach | how do you reach the engineers of the affected systems? |
| communications | who tells leadership, staff, customers, regulators, and how? |
| escalation | when do you call senior management or other teams in? |

External duties deserve early attention. Many jurisdictions set short reporting deadlines for personal-data breaches (the EU GDPR, for example, expects notification of the regulator within 72 hours, and the EU NIS2 directive adds a 24-hour early warning for covered entities), and stock-market rules or contracts may add more. Keep an index of who must be told, by when and with what, and agree with legal who speaks to regulators and police.

### Communications you can trust

Most teams coordinate in one chat tool or in email. That is a single point of failure in two ways:

- **It may be down.** If the outage takes out the identity provider, chat and email may go with it.
- **It may be watched.** An attacker who controls your mail server or directory can join the response channel, learn what you know, and move to systems you already called clean.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="A decision flow for choosing the communication channel. If the main chat is up and not suspected of compromise, use it. If not, move to a pre-arranged backup channel on a separate identity system. If that fails too, use the phone bridge and printed contact list.">
    <defs><marker id="plan-comm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 50H251" marker-end="url(#plan-comm-head)" />
    <path class="edge" d="M451 50H491" marker-end="url(#plan-comm-head)" />
    <path class="edge" d="M111 82V122" marker-end="url(#plan-comm-head)" />
    <path class="edge" d="M351 82V122" marker-end="url(#plan-comm-head)" />
    <path class="edge" d="M591 82V122" marker-end="url(#plan-comm-head)" />
    <text class="edge-label" x="231" y="38">no</text>
    <text class="edge-label" x="471" y="38">no</text>
    <text class="edge-label" x="130" y="106">yes</text>
    <text class="edge-label" x="370" y="106">yes</text>
    <g class="node node--proc"><rect x="1" y="18" width="210" height="64" rx="8" /><text x="106" y="40">main chat up</text><text x="106" y="62">and trusted?</text></g>
    <g class="node node--proc"><rect x="251" y="18" width="200" height="64" rx="8" /><text x="351" y="40">backup channel</text><text x="351" y="62">usable?</text></g>
    <g class="node node--call"><rect x="491" y="18" width="208" height="64" rx="8" /><text x="595" y="40">phone bridge</text><text x="595" y="62">+ paper list</text></g>
    <g class="node node--ok"><rect x="1" y="124" width="210" height="44" rx="8" /><text x="106" y="146">use main chat</text></g>
    <g class="node node--ok"><rect x="251" y="124" width="200" height="44" rx="8" /><text x="351" y="146">use backup</text></g>
    <g class="node node--ok"><rect x="491" y="124" width="208" height="44" rx="8" /><text x="595" y="146">call people</text></g>
  </svg>
  <figcaption>Decide the fallback order in advance; do not improvise it during the outage</figcaption>
</figure>

Practical rules:

- The backup channel must not depend on the same identity provider, domain or cloud account as the main one. A separate chat workspace, a phone bridge, or a messenger with end-to-end encryption on personal devices (with a policy that allows it) all qualify.
- For a suspected compromise, move the sensitive part of the discussion to the backup channel from the start and say little in the old one.
- Keep a printed or offline copy of the key phone numbers.
- Test the fallbacks (see the Testing sections): a backup nobody has logged in to for a year is not a backup.

## Playbooks

A playbook (or runbook) is a tested, numbered procedure. Typical ones: give a responder temporary admin access, collect and parse a particular log, fail a system over, turn on a degraded mode, rotate a credential. They are written by the team that owns the system, and they age fast, so update them in the same change that alters the system.

```
Playbook: grant a responder temporary production admin
Owner: platform team          Last tested: <date>
1. Confirm the incident ID and the person's role in the tracker.
2. Request the break-glass role for 4 hours; the incident ID is the reason.
3. A second person approves the request.
4. Check that the "break-glass used" alert fired and names the right person.
5. The role expires by itself. Log any access still needed beyond that.
```

Good playbooks name exact commands and links, say what the output should look like, say what to do if it does not, and say when to stop and escalate.

## Where documents live

- Keep copies in a place reachable **during** the disaster: not only on the servers that may be down. An offline export, a separate wiki hosted elsewhere, or a printed binder for the first steps.
- Keep the copies fresh: review plans on a schedule and whenever systems, vendors, threats or people change.
- Pick a tracker for incident records. For security and privacy incidents restrict it to those who need to know; for ordinary outages open it to the whole company so people can follow along.

> **Key idea:** the response plan says who does what; playbooks say exactly how. Keep both where you can still read them when your systems are down, and arrange a backup communication channel that an attacker or an outage cannot take away with the main one.
