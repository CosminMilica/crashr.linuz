---
title: "Audit trail"
order: 5
level: least-privilege
summary: "Auditing finds misuse that access control allowed: granular logs, structured justifications, who should review them, and the culture that keeps reviews real."
topics: ["audit logs", "justification", "peer review", "tripwires"]
takeaways:
  - "Auditing looks back for wrong yes answers; what you learn depends on how fine-grained the decision was and its metadata."
  - "One narrow endpoint produces one meaningful event; \"user opened a shell on host 17\" tells a reviewer nothing."
  - "Log the action and arguments (or a hash), and keep logs where the audited person cannot edit or delete them."
  - "Attach a structured justification like a ticket or case ID, so a machine can check it; generic reasons are an alert in themselves."
  - "Teams review for best practice and a central group audits for breaches; both need a culture that keeps reviews real."
---

## What auditing is for

Access control says yes or no. **Auditing** looks back to find yes answers that were wrong: an operator abusing their power, an outsider using a stolen credential, or a rogue program doing something unexpected. How much you can learn depends on two things in the design:

- how **fine-grained** the decision was (what, and on which resource);
- how well the request carries its **metadata** (who, when, and why).

## Good audit logs are granular

The single biggest help is the small API from the previous modules. One narrow endpoint produces one meaningful event:

```
{"ts":"2026-12-02T09:14:07Z","actor":"svc-config-pusher","action":"config.push",
 "target":"web-fleet/canary","sha256":"9f2c...e41a","justification":"CHG-4812",
 "result":"ok"}
```

A line like that tells a reviewer exactly what happened. "User opened a shell on host 17" tells them nothing. The same goes for the escape hatches: if the only way to fix a case is an interactive session or a raw credential, you lose the trail (see [Small APIs]({{ site.baseurl }}{% link _srs/05-03-small-apis.md %})). Every time you need one, count it as a missing small API.

Rules of thumb:

- log the action and its arguments, or a hash of them when they are big (the config hash links back to the commit);
- write logs where the audited person cannot edit or delete them (separate account, append-only storage). The Investigating systems section covers log design and retention in detail;
- describe your admin actions as you would explain them to a customer. If you cannot, the log is too vague.

## Structured justification

Free text such as "fixing prod" cannot be checked by a machine. Attach a **structured reference** to each sensitive action: a ticket, incident or customer case ID. Then you can check programmatically that, say, the support agent who opened a payment record is assigned to the case of that very customer.

> **Note:** if getting a real justification is painful, people type "team needed access" or reuse one ticket for everything. Treat patterns of generic justifications as an alert in itself, and make the honest path easy.

## Choose the right auditor

An auditor needs context (what the action does, and ideally why) and the right objective. There are two common jobs:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="An action on a small API writes an audit event with who, what, where, when and why. The log feeds two reviews: a team review for best practice, such as weekly checking of breakglass events by peers, and a central security review for breaches, which sees across teams and can add hidden tripwires.">
    <defs><marker id="aud-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 80H228" marker-end="url(#aud-head)" />
    <path class="edge" d="M430 70L508 40" marker-end="url(#aud-head)" />
    <path class="edge" d="M430 90L508 120" marker-end="url(#aud-head)" />
    <path class="edge" d="M330 100V158" marker-end="url(#aud-head)" />
    <text class="edge-label" x="360" y="136">holds</text>
    <g class="node node--proc"><rect x="1" y="60" width="170" height="40" rx="8" /><text x="86" y="80">action</text></g>
    <g class="node node--call"><rect x="230" y="60" width="200" height="40" rx="8" /><text x="330" y="80">audit log</text></g>
    <g class="node node--muted"><rect x="190" y="160" width="280" height="40" rx="8" /><text x="330" y="180">who what where when why</text></g>
    <g class="node node--ok"><rect x="510" y="20" width="248" height="40" rx="8" /><text x="634" y="40">team: best practice</text></g>
    <g class="node node--ok"><rect x="510" y="100" width="248" height="40" rx="8" /><text x="634" y="120">central: breaches</text></g>
  </svg>
  <figcaption>One log, two reviewers with different jobs</figcaption>
</figure>

| | Best-practice audit | Breach audit |
|---|---|---|
| Goal | see that people use the normal, safe path | spot misuse, compromise, an insider |
| Who | the team, in a regular meeting | a central security team |
| Why them | knows the work, notices odd access to odd things, and the peer view pushes everyone to fix the missing small APIs | sees across teams, so can connect small anomalies that no single team notices |
| Extra | breakglass events are reviewed weekly | can run quiet tripwires and work with legal and HR on scope |

Team review has the extra benefit of social norming: you do not want to explain to your peers why you used the emergency path again for a routine task.

## Keep reviews real

Auditing only works with the right culture. Without it, reviews become rubber stamps and breakglass becomes the daily way of working. Make the people who touch production responsible for improving the log and the tools, and give audit events enough time on the agenda to matter.

> **Key idea:** audit logs are only as good as the API that produced them. Make actions granular, tie them to a structured reason, keep the logs out of the audited person's reach, and give two kinds of reviewers (the team and a central group) the job of reading them.
