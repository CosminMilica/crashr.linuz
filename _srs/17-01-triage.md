---
title: "Triage"
order: 1
level: crisis-management
summary: "Is this alert a crisis? Sort false alarms, playbook jobs and real crises, and decide when a vulnerability should be run like an incident."
topics: ["triage", "severity", "vulnerability as incident", "CVD"]
takeaways:
  - "Triage ends three ways: false alarm (tune the rule), small known problem (playbook), or complex (declare an incident)."
  - "The same ransomware is routine or a crisis depending on your defences, so write severity criteria for your own environment."
  - "Ask four questions in ten minutes: what data, what trust relationships, which compensating controls, commodity or targeted."
  - "Assume the highest plausible risk: standing down is cheaper than starting late. Triage identities and tokens too."
  - "A new vulnerability is usually routine patching; a severe unpublished or already public one needs the incident process."
---

## Most alerts are not crises

An alert reaches a human. Before anyone calls a meeting, one person does **triage**: gather a few facts quickly and make an educated guess about how bad this could be. A paramedic arriving at a crash does the same. A bus hit a car, so expect several injured people, but probably no chemical spill. Within a minute they know which help to call and which not to.

Triage has three possible outcomes:

| Outcome | What it looks like | What you do |
|---|---|---|
| **False alarm** | a detection fired on harmless behaviour | close it, tune the rule |
| **Known, small problem** | commodity malware on one laptop, a leaked test key | follow the playbook, one owner, no drama |
| **Complex or damaging** | targeted intrusion, unknown scope, sensitive data near | declare an incident and run a managed response (next modules) |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 224" role="img" aria-label="An alert goes into triage, where four questions are asked. If the alert is a false positive, close it and tune the detection. If it matches a known pattern with small scope, follow the playbook with one owner. If the scope is unclear or the attack looks targeted, declare an incident.">
    <defs><marker id="triage-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 110H151" marker-end="url(#triage-head)" />
    <path class="edge" d="M341 110H371V32H551" marker-end="url(#triage-head)" />
    <path class="edge" d="M341 110H551" marker-end="url(#triage-head)" />
    <path class="edge" d="M341 110H371V188H551" marker-end="url(#triage-head)" />
    <text class="edge-label" x="461" y="22">false positive</text>
    <text class="edge-label" x="461" y="102">known pattern</text>
    <text class="edge-label" x="461" y="178">unclear or targeted</text>
    <g class="node node--muted"><rect x="1" y="90" width="110" height="40" rx="8" /><text x="56" y="110">alert</text></g>
    <g class="node node--proc"><rect x="151" y="80" width="190" height="60" rx="8" /><text x="246" y="100">triage:</text><text x="246" y="122">4 questions</text></g>
    <g class="node node--muted"><rect x="551" y="10" width="208" height="44" rx="8" /><text x="655" y="32">close, tune rule</text></g>
    <g class="node node--proc"><rect x="551" y="88" width="208" height="44" rx="8" /><text x="655" y="110">playbook, 1 owner</text></g>
    <g class="node node--call"><rect x="551" y="166" width="208" height="44" rx="8" /><text x="655" y="188">declare incident</text></g>
  </svg>
  <figcaption>Triage routes every escalation to one of three paths; only the last one is a crisis</figcaption>
</figure>

## The same threat, three outcomes

Take one threat: ransomware on a workstation. How bad it is depends on your defences, not on the malware.

- A company that only lets signed, approved software run will rarely see it execute. If an alert does fire, one engineer checks that nothing else happened and closes it by the playbook.
- A company that expects users to break things (say, a demo cloud where customers install test copies) may wipe and replace any compromised instance automatically. The worm is contained by design, so no human crisis follows.
- A company with few layers and poor visibility cannot tell how far the worm has spread. Rebuilding its business systems could take weeks. This one is a crisis.

So you cannot fix severity levels in the abstract. Decide ahead of time which risks are acceptable and which are severe in *your* environment, and write the criteria down.

## Four questions for the first ten minutes

1. **What data** could someone on this system reach, and how valuable is it?
2. **What trust relationships** does the system have: which other systems, accounts or secrets would the attacker gain?
3. **Which compensating controls** would the attacker also have to beat, and do they look intact?
4. **Commodity or targeted?** Adware and mass-spray phishing are different from a lure written for your company.

Assume the highest plausible level of risk given the answers. It is cheaper to stand down a response that turned out small than to start late on one that was big.

> **Note:** a cloud identity is a system too. "An unknown service account appeared in a project" fails question 2 immediately: what can that identity reach? Triage identities and tokens, not only machines. Stolen session tokens can bypass MFA, so "the user has MFA" is not a compensating control by itself.

## Vulnerabilities: bugs or incidents?

Does a newly found vulnerability count as a compromise nobody has found yet? Usually not. If you built in depth (sandboxing, least privilege, segmentation, see the Resilience section), a bug is routine work for the normal patch process.

Some bugs deserve the incident process anyway:

| Situation | Why it needs command and control |
|---|---|
| Severe bug, **not yet public** (coordinated disclosure) | secrecy matters: few people may know, and the patch must land everywhere at the same moment |
| Severe bug, **already public** | attackers are racing you; many systems with tangled dependencies must be found and patched fast |
| Extreme impact if exploited | the cost of a slow, scattered response is too high |

**Coordinated vulnerability disclosure** (CVD) balances three needs: the vendor's time to build a patch, the reporter's wish to see it fixed and credited, and the users' need to be protected. The book's examples are Heartbleed, Shellshock and the speculative-execution flaws; the 2021 Log4Shell flaw in the Java logging library `log4j` is the classic later case: everywhere in dependency trees, trivial to exploit, and public from day one. Inputs that help you decide how urgent a public bug is today include CISA's Known Exploited Vulnerabilities (KEV) catalog (bugs seen exploited in the wild) and EPSS scores (a model of exploit likelihood). See the [vulnerability cycle]({{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %}) in the Security Engineering course for the disclosure side.

> **Key idea:** triage is a fast, honest guess at severity using what you have. Decide your thresholds before the alert arrives, assume the worse plausible case, and run the heavy incident process only where scope, sensitivity or secrecy demand it.
