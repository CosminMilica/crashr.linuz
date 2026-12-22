---
title: "Prestaging"
order: 5
level: disaster-planning
summary: "What to set up before an incident so responders lose no time: logs, agents, backups, fallback access, trained people and ready-made procedures."
topics: ["prestaging", "log retention", "fallback access", "training"]
takeaways:
  - "Prestaging is slow preparation in calm times; for each stage (detect, contain, recover) check data, automation and procedure."
  - "Keep an immutable or offline backup copy that a stolen admin account cannot delete, and restore on a schedule."
  - "Prepare fallback access and a known-clean place to work, in case the production network or workstations cannot be trusted."
  - "Agree hard choices ahead, like offline now versus watch the intruder, and give first responders a time box before escalating."
  - "Have contracts, emergency buying and evidence-preservation rules ready, so that starting up is a phone call."
---

## Do the slow work early

During an incident every minute spent finding access, enabling logging or reading a contract is a minute lost. **Prestaging** means doing the slow, boring preparation in calm times, for every phase of the response. It has three parts that must fit together:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 214" role="img" aria-label="Three streams of preparation feed one outcome. Systems: logs, agents, backups, fallback access. People: training, escalation rules, decision criteria. Process: procurement, contracts, evidence rules. Together they give a responder a fast, safe start in the first hour.">
    <defs><marker id="stage-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 40H300V100H436" marker-end="url(#stage-head)" />
    <path class="edge" d="M211 100H436" marker-end="url(#stage-head)" />
    <path class="edge" d="M211 160H300V100" />
    <g class="node node--proc"><rect x="1" y="18" width="210" height="44" rx="8" /><text x="106" y="40">systems</text></g>
    <g class="node node--proc"><rect x="1" y="78" width="210" height="44" rx="8" /><text x="106" y="100">people</text></g>
    <g class="node node--proc"><rect x="1" y="138" width="210" height="44" rx="8" /><text x="106" y="160">process</text></g>
    <g class="node node--ok"><rect x="438" y="68" width="260" height="64" rx="8" /><text x="568" y="90">fast, safe start</text><text x="568" y="112">in the first hour</text></g>
  </svg>
  <figcaption>Systems, people and process each fail alone; the response only works when all three are ready</figcaption>
</figure>

A useful test: for each stage of an incident (detect, contain, recover) ask whether you have the **data**, the **automation** and the **human procedure**. Any stage with a hole in one of them is a gap to close.

## Systems

| Prepare | Why | Notes |
|---|---|---|
| logs with a chosen retention | investigators rebuild the timeline from them | keep security logs long enough to cover slow intrusions; set a floor of months, not days, and check legal limits on retention (privacy law may cap it) |
| endpoint and workload agents | collect evidence and run queries on many hosts at once | open-source options include osquery and Velociraptor; commercial EDR does the same; deploy before you need it |
| backups you can restore | recovery depends on them | restore on a schedule; keep an **immutable or offline copy** that a stolen admin account cannot delete; keep the tooling to read old backups |
| failover | a sound plan B for the main components | see the Resilience and Recovery sections |
| fallback access paths | an outage in the production network can lock you out of the tools that fix it | out-of-band access to network and control plane, a separate cloud account for break-glass use, tested credentials stored offline |
| a known-clean place to work | if you cannot trust the workstations or the main network, you need somewhere you can | a small set of isolated, tightly controlled machines or a fresh cloud environment |
| read access for responders | they must read logs and run forensics without a long approval chain | pre-approved, monitored, time-limited |

> **Note:** vendor reports since 2020 put the typical time between an intruder's arrival and detection far below the roughly 200 days the book quotes, often days to a few weeks. Averages hide a long tail, though, and old logs are what you need for the slow cases, so do not shorten retention on the strength of an average. Ask your lawyer before you set it.

## People

- **Train the responders** on the severity and priority scales, the operating model, the expected response times and where plans and playbooks live.
- **Train the helpers too.** Engineers who join an incident need to know the roles (commander, operations lead, communications lead, as in the incident command systems used by emergency services). Without it, well-meaning people change things before they understand the effect.
- **Teach everyone to recognise, report and escalate.** Give staff, customers and alert systems separate, obvious channels to the team.
- **Set a time box.** A first responder gets a limited time, such as 15 minutes to start with, to fix something alone before escalating. Adjust it to your risk appetite.
- **Agree the hard choices ahead.** Should a suspect system go offline now, or stay up to be watched? Decide the criteria before the heat of the moment. Responders will meet real tension between uptime and keeping evidence.
- **Teach note-taking.** Responders should log every action with time and place, so that later their steps can be told apart from the attacker's.

## Process

- **Fast buying.** Emergency purchase paths for hardware, software, cloud capacity and quota increases, and an approved budget limit for the incident commander.
- **Contracts ready.** A signed retainer or master agreement with outside forensic or response firms, so that start-up is a phone call, not a procurement project.
- **Evidence rules.** A written policy to preserve logs and disk images, stop automatic log rotation or deletion for the affected systems, and record who handled what. For containers see [Incident response]({{ site.baseurl }}{% link _ctr/06-05-incident-response.md %}); [Digital evidence]({{ site.baseurl }}{% link _sec/26-07-forensics.md %}) explains chain of custody.
- **Delegated approval.** Who can approve an emergency code change, a configuration push or a public statement when the usual approver is away.

> **Key idea:** prestage systems (logs, agents, restorable backups, fallback access), people (training, time boxes, pre-agreed decisions) and process (contracts, evidence rules, emergency approvals), so that the first hour of a real incident is routine.
