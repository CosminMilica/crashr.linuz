---
title: "The team"
order: 3
level: disaster-planning
summary: "How to staff an incident response team, which roles to fill, how to write its charter, and how severity and priority scales set the tempo."
topics: ["incident response team", "charter", "severity", "priority"]
takeaways:
  - "Dedicated, part-time and outsourced staffing each have a weak spot; mix them and sign outside contracts before the crisis."
  - "Plan for roles, not people: name deputies for every key role, in every time zone, plus a champion who can commit money and people."
  - "A short charter (mission, scope, success, workload) keeps the team from becoming a general help desk."
  - "Severity asks how bad the impact is and stays mostly fixed; priority asks how fast to act and falls as the fix lands."
---

## Three ways to staff it

| Model | Good for | Weak spot |
|---|---|---|
| dedicated full-time team | complex systems, frequent incidents | cost, and keeping the people busy and fresh between incidents |
| part-time duty on top of a normal job | small and medium organizations | responders have a day job competing for their time |
| outsourced (retainer with an incident response firm or a managed detection service) | specialist skills you cannot staff, such as forensics | they are not instantly available, so check their response time before you rely on them |

Most organizations mix them: a small internal group that owns the process, with outside experts for forensics or legal advice under a contract that is signed **before** the crisis. Whatever the model, an on-call rotation with shifts matters, because tired people make mistakes and incidents ignore office hours.

## Roles, not people

A role is a hat. One person can wear several in a small incident, and in a large one each hat has its own person.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="The incident commander sits at the top and leads four core roles: operations and SRE, security engineering, communications, and legal and privacy. Below, two specialist roles are often outsourced or borrowed: forensics and customer support.">
    <defs><marker id="team-role-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M380 66V84H80V104" marker-end="url(#team-role-head)" />
    <path class="edge" d="M380 66V84H270V104" marker-end="url(#team-role-head)" />
    <path class="edge" d="M380 66V84H480V104" marker-end="url(#team-role-head)" />
    <path class="edge" d="M380 66V84H680V104" marker-end="url(#team-role-head)" />
    <path class="edge" d="M230 150V184" marker-end="url(#team-role-head)" />
    <path class="edge" d="M530 150V184" marker-end="url(#team-role-head)" />
    <g class="node node--call"><rect x="260" y="22" width="240" height="44" rx="8" /><text x="380" y="44">incident commander</text></g>
    <g class="node node--proc"><rect x="1" y="106" width="158" height="44" rx="8" /><text x="80" y="128">ops / SRE</text></g>
    <g class="node node--proc"><rect x="191" y="106" width="158" height="44" rx="8" /><text x="270" y="128">security</text></g>
    <g class="node node--proc"><rect x="401" y="106" width="158" height="44" rx="8" /><text x="480" y="128">comms</text></g>
    <g class="node node--proc"><rect x="581" y="106" width="178" height="44" rx="8" /><text x="670" y="128">legal+privacy</text></g>
    <g class="node node--muted"><rect x="90" y="186" width="150" height="44" rx="8" /><text x="165" y="208">forensics</text></g>
    <g class="node node--muted"><rect x="510" y="186" width="150" height="44" rx="8" /><text x="585" y="208">support</text></g>
  </svg>
  <figcaption>One commander decides; the other roles advise and act. Grey roles are often outsourced or borrowed</figcaption>
</figure>

| Role | What they do |
|---|---|
| incident commander | leads this incident, sets the goals, keeps the pace, makes the calls |
| SREs and operations | change systems, ship the fix, fail over |
| security engineers | judge the security impact, work with SREs to close holes |
| forensic specialists | rebuild what happened and how, and for evidence |
| communications | draft statements for staff, customers, press, regulators |
| customer support | answer customers and reach affected ones |
| legal | advise on law, contracts and reporting duties |
| privacy engineers | assess and reduce harm to personal data |

### Remove single points of failure

- Name **deputies** for every key role, and for the managers who must approve emergency changes or statements. An executive on a plane should not hold up a fix.
- If you span time zones, name deputies in each of them.
- Appoint a **champion**: a senior person who can commit people and money and clear obstacles when priorities clash.
- Make sure the list of names, phones and backups is kept current.

## Write a charter

A short charter keeps the team focused and stops it from becoming a general help desk.

| Part | What it says |
|---|---|
| mission | one sentence on the kinds of incident the team handles |
| scope | the technologies, users, products and stakeholders covered, and which incidents go to in-house or outside responders |
| success | when the team's job is done, for example "service restored and exit criteria met" |
| workload | an honest limit: overworked responders make worse decisions and leave |

Leadership and the champion should sign it. Questions like "how do I turn on logging in this product" are better answered by support or documentation than by the incident team.

## Severity and priority

Two scales, used together, help everyone speak the same language. Use any naming people will remember (SEV1 to SEV4, P0 to P4, colours).

| | Severity | Priority |
|---|---|---|
| asks | how bad is the impact? | how fast must we act? |
| example scale | 0 (worst) to 4 | 0 (drop everything) to 4 (routine work) |
| changes over time? | mostly fixed once the facts are known | yes, falls as the fix lands and clean-up begins |
| example | an unknown party with access to the internal network: severity 0; security logs briefly missing: severity 2 | priority 0 while triaging and fixing; priority 2 for the clean-up afterwards |

Build the severity table from your risk analysis so that not everything becomes "critical". A shared priority scale also keeps teams in step: if one team treats an incident as priority 0 and another as 2, they work at different speeds.

### Operating parameters

State in advance how the team behaves day to day:

- the time to **first response** for each priority (for example 5 minutes, 30 minutes, next business day);
- the time to a first **triage and plan**;
- the **SLOs** that say when responding to an incident interrupts normal work.

These matter most when the team also does regular work, or when part of it is virtual or outsourced.

> **Key idea:** staff roles, not heroes: deputies for everyone, a charter that limits scope, and two agreed scales (severity for impact, priority for tempo) so that everyone moves at the same speed.
