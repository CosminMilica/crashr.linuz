---
title: "Useful logs"
order: 4
level: investigating
summary: "Decide what to log before the incident: the five questions every record should answer, and the sources worth collecting from hosts, apps, cloud and network."
topics: ["structured logs", "audit logs", "log sources", "EDR"]
takeaways:
  - "Log before you need it: every action that touches data or grants access will one day be audited."
  - "Use structured lines with the same field names everywhere, UTC time and a request or trace ID in each."
  - "Never log secrets, and escape newlines in logged input so attackers cannot forge lines or exploit the logger."
  - "Log denied and failed attempts too; the first sign of an attack is often a pattern of failures."
  - "Gather records from OS, host agents, applications, cloud control plane and network, and check your blind spots."
---

## Logs are your memory

Every investigation, bug or breach, depends on records written *before* you knew you needed them. Assume that any action that touches data or grants access will one day be audited, and log it. Here "logs" means structured, timestamped records; treat core dumps, memory dumps and stack traces like logs (same access rules, same care).

A security log line should answer five questions:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>09:14:07Z</code><small>when</small></span>
    <span class="part part--2"><code>svc-billing</code><small>who</small></span>
    <span class="part part--3"><code>read invoice/8841</code><small>what</small></span>
    <span class="part part--4"><code>10.2.3.4 req=a9f3</code><small>where from</small></span>
    <span class="part part--plain"><code>denied</code><small>outcome</small></span>
  </div>
  <figcaption>One line, five answers: when (UTC, synced clock), who (a real identity), what, from where, and the outcome</figcaption>
</figure>

Practical rules:

| Rule | Reason |
|---|---|
| **Structured** (JSON or key=value), not free text | you can query and alert on fields |
| **Same field names everywhere** | one query across services; schemas such as OCSF or Elastic Common Schema help |
| **Request and trace ID in every line** | join logs from many services into one story |
| **Log security-relevant events**: logins, permission changes, data writes and exports, ownership changes, admin actions | these are what investigators ask for |
| **Never log secrets**: passwords, tokens, keys, full card numbers | the log store becomes the weakest vault you own |
| **Synchronised clocks** (NTP) and UTC | timelines across hosts must line up |
| **Log denied and failed attempts too** | the first sign of an attack is often a pattern of failures |

> **Note:** log *content* comes from input you do not control. Strip or escape newlines and control characters so an attacker cannot forge lines (log injection), and keep logging libraries patched: the 2021 Log4Shell flaw let a crafted string inside a log message run code, so the logger itself was the target.

## Where records come from

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 260" role="img" aria-label="Five sources of logs, host operating system, host agent or EDR, applications, cloud control plane, and network, all flow into a collector, then into a central store, from which debugging, detection and investigation are served.">
    <defs><marker id="ul-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 18L251 118" marker-end="url(#ul-head)" />
    <path class="edge" d="M181 68L251 118" marker-end="url(#ul-head)" />
    <path class="edge" d="M181 118H251" marker-end="url(#ul-head)" />
    <path class="edge" d="M181 168L251 118" marker-end="url(#ul-head)" />
    <path class="edge" d="M181 218L251 118" marker-end="url(#ul-head)" />
    <path class="edge" d="M391 118H441" marker-end="url(#ul-head)" />
    <path class="edge" d="M571 118L611 58" marker-end="url(#ul-head)" />
    <path class="edge" d="M571 118H611" marker-end="url(#ul-head)" />
    <path class="edge" d="M571 118L611 178" marker-end="url(#ul-head)" />
    <g class="node node--proc"><rect x="1" y="0" width="180" height="36" rx="8" /><text x="91" y="18">host OS</text></g>
    <g class="node node--proc"><rect x="1" y="50" width="180" height="36" rx="8" /><text x="91" y="68">host agent / EDR</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="180" height="36" rx="8" /><text x="91" y="118">applications</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="180" height="36" rx="8" /><text x="91" y="168">cloud control plane</text></g>
    <g class="node node--proc"><rect x="1" y="200" width="180" height="36" rx="8" /><text x="91" y="218">network, DNS</text></g>
    <g class="node node--call"><rect x="251" y="96" width="140" height="44" rx="8" /><text x="321" y="118">collector</text></g>
    <g class="node node--call"><rect x="441" y="96" width="130" height="44" rx="8" /><text x="506" y="118">central store</text></g>
    <g class="node node--ok"><rect x="611" y="38" width="140" height="40" rx="8" /><text x="681" y="58">debugging</text></g>
    <g class="node node--ok"><rect x="611" y="98" width="140" height="40" rx="8" /><text x="681" y="118">detection</text></g>
    <g class="node node--ok"><rect x="611" y="158" width="140" height="40" rx="8" /><text x="681" y="178">investigation</text></g>
  </svg>
  <figcaption>Many sources, one place: the same store serves the developer, the detection rules and the investigator</figcaption>
</figure>

| Source | Typical content | Watch out for |
|---|---|---|
| **Operating system** | Linux `auditd` and journald; Windows Event Log (plus Sysmon for process and network detail); macOS unified log | `auditd` is off or minimal by default; enable it for the events you need. It costs some performance |
| **Host agents** | process starts, file and network events from **EDR** tools, `osquery` for live questions about a host, eBPF-based sensors (Falco, Tetragon) | agents cost CPU and can crash hosts; kernel-level ones need more care on upgrades. Evaluate before rolling out |
| **Applications** | logins, permission and ownership changes, data writes and exports, admin actions | needs developers and security to agree on what to log; an app log is the only place "user X downloaded 4,000 documents" shows |
| **Cloud** | control-plane audit logs (who created, changed or deleted which resource), storage and database access logs, SaaS audit logs, Kubernetes API audit | the provider decides which logs exist and what is on by default; many are off until you enable them. See the cluster side in [Audit logging]({{ site.baseurl }}{% link _ctr/15-01-audit-logging.md %}) |
| **Network** | flow records (who talked to whom, how much), DNS queries, proxy and egress logs, IDS alerts | encryption hides payloads, so flows and DNS carry the story; DNS answers "did any host ask for the attacker's domain?" |

The book calls host antivirus less useful on its own. By 2026 the industry norm for hosts is EDR plus central logs, which keep process and network telemetry for hunting and not only block known malware.

Two more tips from the book still hold. **Keep an inventory**: you cannot log what you do not know exists, and cloud makes unknown assets easy (cloud bills can reveal forgotten accounts). **Check your blind spots**: for each important system, can you tell who accessed what last Tuesday? For the Linux side, see [System logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %}), and for network detection [Intrusion detection]({{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}).

A starter `auditd` rule set (watch identity files and exec calls; load with `auditctl` or put in `/etc/audit/rules.d/`):

```
-w /etc/passwd -p wa -k identity
-w /etc/sudoers -p wa -k identity
-a always,exit -F arch=b64 -S execve -k exec
```

> **Key idea:** decide what to record before you need it: structured events that say who did what, to what, from where and with what result, from every layer, joined by a request ID in one searchable place.
