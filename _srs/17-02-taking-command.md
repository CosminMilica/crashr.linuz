---
title: "Taking command"
order: 2
level: crisis-management
summary: "Don't panic, declare the incident out loud, name an incident commander and the leads, and know why a security response differs from an outage."
topics: ["incident commander", "IMAG", "ICS", "roles"]
takeaways:
  - "Do not run: take five minutes to write down what you know and what you do not, then plan the next three steps."
  - "For an outage restore first; for a compromise investigate first, because the attacker may watch and react to your fix."
  - "Declare the incident aloud in the open channel, name the incident commander, and have them say they accept the role."
  - "The commander sets strategy and does not investigate; give every task an owner, and only create the roles you need."
---

## Don't run

Fire and rescue crews are taught not to run at the scene: running causes accidents and spreads panic. Responders have the same trap. A security alert gives an adrenaline rush, and the urge is to act at once. Postmortems almost never say the response would have worked better if it had started five minutes earlier. They often say a little more planning would have helped.

So the first job is your own state: take five minutes, breathe, write down what you know and what you don't, and think of the next three steps.

## Security is not an outage

An outage and an intrusion look alike on a pager, but the system behaves differently.

| | Outage | Compromise |
|---|---|---|
| The broken thing | does not react to being fixed | an attacker may watch you and react |
| Usual first move | restore service, investigate afterwards (revert the bad change) | **investigate first**, fix once you know the whole picture |
| Cost of a hasty fix | a second outage | the attacker goes quiet, keeps a foothold you missed, or burns things on the way out |

> **Note:** this is a rule of thumb, not a ban on quick action. If data is leaving right now or the risk is imminent, containment may beat investigation (see the next module). The point is that the choice is made on purpose.

## Declare it and take command

Most incident frameworks, including the one Google uses for both outages and breaches (IMAG), descend from the **Incident Command System** that fire and rescue services built to handle fast, large, confusing events. Small incidents and large ones use the same few ideas: **command, control and communications**. Other open frameworks (for example the incident guides published by PagerDuty and the one in the Google SRE books) are close variants.

Command starts with a sentence, said in the open channel:

```
We are declaring an incident: an unknown service account was added to a
cloud project. I am the incident commander. Ops lead is Dana. Next sync
at 14:00, in the war room. Treat everything as confidential.
```

Being explicit prevents misunderstandings, and it tells everyone that normal processes may be bypassed. Executives should hear that too, so a rushed change request does not get stuck in a queue. Whoever declares can either be the **incident commander (IC)** or hand the role to someone else; either way, the IC must say aloud that they accept it.

## The roles

The IC sets the strategy and keeps control. The rest is delegation. Create only the roles you need.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="The incident commander sits at the top. Below are four leads: the operations lead, the communications lead, the remediation lead, and the legal and management liaison. Under the operations lead sit the responders who do forensics, reversing and log work.">
    <defs><marker id="cmd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M380 54V77H86V100" marker-end="url(#cmd-head)" />
    <path class="edge" d="M380 54V77H282V100" marker-end="url(#cmd-head)" />
    <path class="edge" d="M380 54V77H478V100" marker-end="url(#cmd-head)" />
    <path class="edge" d="M380 54V77H674V100" marker-end="url(#cmd-head)" />
    <path class="edge" d="M86 144V186" marker-end="url(#cmd-head)" />
    <g class="node node--call"><rect x="260" y="10" width="240" height="44" rx="8" /><text x="380" y="32">incident commander</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="170" height="44" rx="8" /><text x="86" y="122">ops lead</text></g>
    <g class="node node--proc"><rect x="197" y="100" width="170" height="44" rx="8" /><text x="282" y="122">comms lead</text></g>
    <g class="node node--proc"><rect x="393" y="100" width="170" height="44" rx="8" /><text x="478" y="122">remediation lead</text></g>
    <g class="node node--muted"><rect x="589" y="100" width="170" height="44" rx="8" /><text x="674" y="122">legal, mgmt</text></g>
    <g class="node node--muted"><rect x="1" y="186" width="170" height="44" rx="8" /><text x="86" y="208">responders</text></g>
  </svg>
  <figcaption>The IC owns strategy; the ops lead owns how it gets done; the other leads are added as the incident grows</figcaption>
</figure>

| Role | Job |
|---|---|
| **Incident commander** | sets goals, keeps control, decides when to move on; does not touch the keyboard for investigation |
| **Operations lead (OL)** | the IC's tactical partner: runs the technical work and most of the engineers report here |
| **Communications lead** | prepares updates for everyone outside the response (see the Communications module) |
| **Remediation lead** | plans the cleanup while the investigation is still running |
| **Legal lead** | answers questions such as: may we read this employee's browser history, or a personal profile? what must we notify, and by when? |
| **Management liaison** | someone who can decide on the spot to shut down a revenue service or revoke access for staff |

In a small company one person wears several hats, and the people who know the affected systems best are drafted into the response team no matter what their job title is. A team of two still benefits from naming who is IC and who is doing the work.

> **Key idea:** do not rush; say out loud that this is an incident and who commands it. Investigate before you fix, because a compromise has an opponent who watches your moves. Keep the IC on strategy and give every task an owner.
