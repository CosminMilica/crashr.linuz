---
title: "Four causes"
order: 1
level: recovery
summary: "What systems have to recover from: random hardware faults, honest mistakes, software bugs and deliberate attacks, and why you plan for all of them at once."
topics: ["failure causes", "insiders", "silent corruption", "recovery"]
takeaways:
  - "Causes are random, accidental, software or malicious, and in the moment you rarely know which one you face."
  - "At fleet scale, \"random\" faults like dying disks and flipped bits are daily events, so plan for them as routine."
  - "An insider and an outsider with stolen credentials look the same, so limit one credential, log changes and add a second check."
  - "A change pushed to every machine with no check behaves like a hostile actor; software is a delayed accident."
  - "Do not spend design time classifying causes; build one recovery path that works whatever the cause."
---

## Recovery is a design property

Every system leaves its intended state sooner or later. At that point a human has to step in and pull it back. How well that goes was decided long before the incident, in the design. A recovery that you invent during the outage is usually slow, and often makes things worse: a rushed rollback can bring back an old vulnerability, and a rushed patch can bring down the service.

This section is about designing for that moment. The work you do *during* an incident belongs to the Recovery & aftermath section; here we only cover what to build in advance.

## Four causes

| Cause | Example | What makes it hard |
|---|---|---|
| **Random** | a disk dies, a power feed sags, a rack loses its network, a bit flips in memory | scale: with enough hardware, rare faults happen daily. Silent faults are the worst: a bad CPU core or flipped bit gives wrong answers, not a crash |
| **Accidental** | an engineer runs a command against production instead of staging, a certificate is left to expire | people make more mistakes as a task gets more complex, and a backhoe cutting a cable is an accident too |
| **Software** | a bug, a bad config push, automation without a safety check | a bug often looks like an attack (sudden mass change) or amplifies the other causes |
| **Malicious** | an insider abuses access, an attacker steals credentials, a supplier is compromised | the attacker may imitate any of the other three, and may attack your recovery tools first |

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 254" role="img" aria-label="Four causes, random errors, accidental errors, software errors and malicious actions, all lead to a system that is off its intended state. The same recovery step then moves the system back.">
    <defs><marker id="causes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 30C245 30 245 100 288 100" marker-end="url(#causes-head)" />
    <path class="edge" d="M191 90C245 90 245 116 288 116" marker-end="url(#causes-head)" />
    <path class="edge" d="M191 150C245 150 245 134 288 134" marker-end="url(#causes-head)" />
    <path class="edge" d="M191 210C245 210 245 150 288 150" marker-end="url(#causes-head)" />
    <path class="edge" d="M490 125H568" marker-end="url(#causes-head)" />
    <text class="edge-label" x="529" y="113">restore</text>
    <g class="node node--muted"><rect x="1" y="10" width="190" height="40" rx="8" /><text x="96" y="30">random errors</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="190" height="40" rx="8" /><text x="96" y="90">accidental errors</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="190" height="40" rx="8" /><text x="96" y="150">software errors</text></g>
    <g class="node node--call"><rect x="1" y="190" width="190" height="40" rx="8" /><text x="96" y="210">malicious actions</text></g>
    <g class="node node--proc"><rect x="290" y="85" width="200" height="80" rx="8" /><text x="390" y="115">system off its</text><text x="390" y="137">intended state</text></g>
    <g class="node node--ok"><rect x="570" y="100" width="148" height="50" rx="8" /><text x="644" y="125">recovery</text></g>
  </svg>
  <figcaption>Four different causes, one situation: the system is not in the state you meant, and you must put it back</figcaption>
</figure>

## Do not sort, get ready

During an incident you rarely know which cause you face. A deleted table could be a typo, a bug in a cleanup job or an intruder covering tracks. So do not spend design time on classifying edge cases. Build recovery that works whatever the cause.

Two points to keep in mind:

- **An insider and an outsider with stolen credentials look the same to your system.** The defences are the same: limit what one credential can do, log changes, and make large changes pass a second check. The person may be malicious, tricked by social engineering, forced by someone else, or simply having a bad day.
- **Software is a delayed accident.** A change that goes to every machine at once, with no check, behaves exactly like a hostile actor. In July 2024 a faulty security-vendor content update crashed millions of Windows machines within hours, and fixing many of them needed hands-on work at each machine. No attacker was involved.

> **Note:** "Random" does not mean "rare". At fleet scale, disks, memory, cables and power fail every day. Plan for the rare event as a routine event.

The rest of the section follows one thread: change state fast but under control, keep the right to go back and the right to forbid it, know the state you want to return to, test the whole path, and keep a way in when everything else is down. For how Security Engineering classifies the attackers behind the last row, see [Four opponents]({{ site.baseurl }}{% link _sec/02-01-four-opponents.md %}).

> **Key idea:** failures come from hardware, people, code and attackers, and you cannot reliably tell them apart in the moment, so design one recovery path that works for all four.
