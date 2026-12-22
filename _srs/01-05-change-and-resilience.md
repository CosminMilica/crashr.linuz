---
title: "Change & resilience"
order: 5
level: intersection
summary: "Small changes break big systems, so build in layers and separate failure domains that limit the damage when something does go wrong."
topics: ["blast radius", "defense in depth", "failure domains", "least privilege"]
takeaways:
  - "Small changes cause big failures: two removed lines weakened Debian keys, and one logging change took a whole video site down."
  - "Reviews and tests saw nothing wrong in either case, so design for the day one slips through."
  - "Resilience means shed load, separate failure domains and contain the blast radius."
  - "Stack defenses even if they overlap, and scope credentials narrowly by region, service or time window."
  - "Least privilege limits one person; multi-party authorisation asks a second, and also guards against honest mistakes."
---

## Systems do not stay simple

New features, more load and changing infrastructure add complexity to every design. Security adds some of its own, because attackers change tactics. Deadlines add shortcuts, and shortcuts become technical debt. Complexity then builds up quietly until a small change tips the system over.

| Case | The small change | The large effect |
|---|---|---|
| Debian OpenSSL (2006, found 2008) | a developer removed two lines to silence a memory-debugging tool warning | the random number generator was seeded almost only by a process ID of at most 32,768, so keys could be brute-forced |
| A video site, 2018 | a logging library change for finer-grained events passed review and tests | under real load, servers ran out of memory; healthy servers took the traffic and fell over in turn, so the whole service went down for over an hour |

In both cases a reviewer and the tests saw nothing wrong. The first is a security bug that looks like cleanup, the second a reliability bug that looks like a log line. Logging also has a security side: in December 2021 the Log4Shell flaw in a very widespread Java logging library let an attacker run code on servers just by getting a crafted string logged.

## Resilience: limit what a failure can do

A resilient system degrades gracefully instead of falling over. The ideas are the same whether the cause is a bug, a spike or an intruder:

- **Reduce load**: shed some requests, or make each request cheaper.
- **Redundancy and distinct failure domains**, so one fault does not take everything.
- **Contain the blast radius**: if something is compromised or broken, the damage stops at a boundary.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 224" role="img" aria-label="Three regions, each with its own credentials. An attacker or fault that compromises a server in region A can use region A's credentials and reach region A's data. A line shows the boundary: region A's credentials do not work in region B or region C, so those stay safe.">
    <defs><marker id="res-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H178" marker-end="url(#res-head)" />
    <path class="edge" d="M421 40L468 28" marker-end="url(#res-head)" stroke-dasharray="6 5" />
    <path class="edge" d="M421 40L468 82" marker-end="url(#res-head)" stroke-dasharray="6 5" />
    <path class="edge" d="M300 62V108" marker-end="url(#res-head)" />
    <path class="edge" d="M300 152V168" marker-end="url(#res-head)" />
    <g class="node node--call"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">intruder</text></g>
    <g class="node node--proc"><rect x="180" y="20" width="240" height="40" rx="8" /><text x="300" y="40">region A server</text></g>
    <g class="node node--ok"><rect x="470" y="8" width="290" height="40" rx="8" /><text x="615" y="28">region B: rejected</text></g>
    <g class="node node--ok"><rect x="470" y="62" width="290" height="40" rx="8" /><text x="615" y="82">region C: rejected</text></g>
    <g class="node node--muted"><rect x="180" y="110" width="240" height="40" rx="8" /><text x="300" y="130">region A creds only</text></g>
    <g class="node node--muted"><rect x="180" y="170" width="240" height="40" rx="8" /><text x="300" y="190">A's data: lost</text></g>
  </svg>
  <figcaption>Credentials scoped to one region stop a compromise from moving sideways; the blast radius ends at the boundary</figcaption>
</figure>

## Defense in depth

No single protection is flawless, so stack several, even if some overlap. Disks encrypt data in hardware, and it is still wise to encrypt it in the application: a flaw in the disk controller then does not expose the data to someone holding the drive. Limit the damage from a stolen credential or a mistake by scoping credentials narrowly (a region, a service, a time window).

The same ideas cover insiders. The **principle of least privilege** gives each person the minimum access for the job at that moment, like `sudo` rules that name which commands which user may run as which role. **Multi-party authorisation** requires a second person to approve sensitive actions. It guards against malicious insiders and against honest mistakes, which cause many reliability incidents. Neither idea is new: bank vaults and missile silos use them. See the Least privilege and Resilience sections for the details, and [Capabilities & root]({{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}) for a worked example of shrinking privilege.

> **Key idea:** small changes cause big failures, so design for the day one slips through: shed load, separate failure domains, scope credentials, stack independent defenses, and ask a second person before doing the dangerous thing.
