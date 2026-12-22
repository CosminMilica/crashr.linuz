---
title: "Testing live"
order: 7
level: disaster-planning
summary: "Tests that touch real systems: fault injection, missing-people drills, multi-component and whole-site failover, red teams and purple teams."
topics: ["fault injection", "game day", "failover test", "red team"]
takeaways:
  - "Climb the ladder one step at a time: one fault, several faults, a whole-site failover, then red or purple teams."
  - "Fault injection (delays, 503s) shows whether retries pile up and whether authorization calls fail closed."
  - "After a failover, check that access rules still apply instead of the standby starting with open permissions."
  - "Keep live tests safe: announce them, limit the blast radius, set an abort condition and have a stop switch."
  - "A purple team is regression testing for detections: every fixed gap gets a repeatable test."
---

## When a table is not enough

Tabletops show how people decide. They cannot tell you whether a timeout is handled, whether a failover keeps its access rules, or whether your detection sees a real intruder. Some scenarios need the real production environment, because only there do you see the real limits, the real dependencies and the real effect on uptime. These tests sit where security and reliability meet.

They differ in size. Climb the ladder one step at a time:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="A staircase of five tests from cheap and safe to realistic and risky: tabletop, single fault injection, multi-component failure, whole-site failover, and red team exercise. An arrow along the bottom shows rising realism and rising risk to production.">
    <defs><marker id="live-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 190H143V155H156" marker-end="url(#live-head)" />
    <path class="edge" d="M286 155H298V120H311" marker-end="url(#live-head)" />
    <path class="edge" d="M441 120H453V85H466" marker-end="url(#live-head)" />
    <path class="edge" d="M596 85H608V50H621" marker-end="url(#live-head)" />
    <path class="edge" d="M1 250H750" marker-end="url(#live-head)" />
    <text class="edge-label" x="90" y="236">cheap, safe</text>
    <text class="edge-label" x="660" y="236">realistic, risky</text>
    <g class="node node--muted"><rect x="1" y="170" width="130" height="40" rx="8" /><text x="66" y="190">tabletop</text></g>
    <g class="node node--proc"><rect x="156" y="135" width="130" height="40" rx="8" /><text x="221" y="155">one fault</text></g>
    <g class="node node--proc"><rect x="311" y="100" width="130" height="40" rx="8" /><text x="376" y="120">two faults</text></g>
    <g class="node node--call"><rect x="466" y="65" width="130" height="40" rx="8" /><text x="531" y="85">site failover</text></g>
    <g class="node node--call"><rect x="621" y="30" width="130" height="40" rx="8" /><text x="686" y="50">red team</text></g>
  </svg>
  <figcaption>Each step shows something the step below cannot, and costs more to run safely</figcaption>
</figure>

## One component: fault injection

Break one thing on purpose and see what the rest does. It lets a team test its own service without waiting for its dependencies, and it reproduces an odd production event in a controlled way.

Many proxies and service meshes can do it with a few lines. This Envoy HTTP filter (validated with `envoy --mode validate`) delays 5 percent of requests by 2 seconds and fails 1 percent with a 503; Istio exposes the same idea as fault injection in a routing rule, and chaos-engineering tools (such as Chaos Mesh or LitmusChaos) and cloud fault-injection services can also stop pods, drop network packets or add latency:

```yaml
http_filters:
- name: envoy.filters.http.fault
  typed_config:
    "@type": type.googleapis.com/envoy.extensions.filters.http.fault.v3.HTTPFault
    delay:
      fixed_delay: 2s
      percentage: { numerator: 5, denominator: HUNDRED }
    abort:
      http_status: 503
      percentage: { numerator: 1, denominator: HUNDRED }
- name: envoy.filters.http.router
  typed_config:
    "@type": type.googleapis.com/envoy.extensions.filters.http.router.v3.Router
```

What to look for: do timeouts trigger retries that pile up? Does the client treat a slow answer as "denied forever" instead of "try again"? Does it fail **closed** for authorization calls rather than letting everything through? A real example: a library cached timeout errors as permanent failures, which spread small outages across a whole company; injecting latency reproduced it in minutes.

Single-system tests also cover the security side: plug a USB drive into a workstation, and see whether the log appears, is collected, and reaches the people who can act.

## People: what if the expert is away?

Many teams lean on one person who knows how things work. Test that: run the drill without the usual commander, or declare the main on-call "unreachable" halfway through. Check that the plan, the deputies and the playbooks carry the load.

## Several things at once

Components you tested alone can fail together. Pick realistic combinations (the database primary and the monitoring both down, the identity provider and the CI system both unavailable) and ask:

- Which parts of the response differ?
- When a failover happens, **do access rules still apply**, or does the standby start with open permissions?
- If the authorization service is down, does the dependent service refuse requests (fail closed) as intended?

## The whole system

Until you run from your secondary site you do not know whether it works. For on-premises and cloud alike:

- fail traffic over to the secondary region or site, during working hours, with staff present;
- take a whole availability zone or region out of service in a test and watch the user impact (cloud providers offer ways to simulate this; check the provider's current documentation and rules before you try);
- restore a whole service from backup into an empty account or environment.

Large operators go as far as cycling power for whole buildings to prove services survive, and to keep the technicians in practice. Most teams should start with "lose one zone".

> **Note:** keep a live test safe. Announce it to the operators, limit the blast radius, define the abort condition in advance, have a "stop" switch, and start with non-critical traffic or a low percentage. The aim is to learn, not to cause the incident you were trying to avoid.

## Red teams and purple teams

A **red team** is a group that attacks your organization the way a real adversary would, end to end, usually without telling the responders (a few leaders know). It tests detection and response as well as defences, and it covers people, through phishing and social engineering. It can sit between a pure outsider and an insider threat. An external penetration test is narrower: a red team tests the whole defensive chain.

A **purple team** puts the attackers and defenders in one room, so every technique the red team uses is followed straight away by a check: was it logged, did an alert fire, did anyone act? Techniques are usually named with MITRE ATT&CK, and open-source tools such as Atomic Red Team supply ready-made small tests. Think of it as **regression testing for detections**: every gap you fix should have a repeatable test that keeps it fixed.

> **Key idea:** move from tabletops to live tests step by step: one fault, several faults, a whole-site failover, then a red or purple team. Test access controls and detection during failures, not only availability, and always keep a stop switch.
