---
title: "Zero-days"
order: 4
level: designing-for-change
summary: "The short-term change: triage a new vulnerability, verify the patch, mitigate when you cannot patch, and speed up a staged rollout. Shellshock and Log4Shell as lessons."
topics: ["zero-day", "triage", "mitigation", "Log4Shell"]
takeaways:
  - "Headlines are not a risk list: attackers mostly exploit old known bugs, so check the CISA Known Exploited list first."
  - "The loop: triage by impact here, get and verify a patch, mitigate if you cannot patch, roll out in stages, track the tail."
  - "A failed exploit against your patch does not prove you are safe, since it may close only one path of a bug class."
  - "Shellshock lesson: standardize distribution, keep an emergency lane with faster (not no) validation, and measure the rollout."
  - "Log4Shell lesson: the hard part was \"where do we use it?\", so keep an inventory or an SBOM per build to make triage a query."
---

## What a zero-day asks of you

A **zero-day** is a vulnerability that attackers know about before the defenders have a patch, or before the public does. For you it is the emergency end of change management: little time, incomplete facts, high stakes. In practice people also use the word for any fresh, headline-making flaw, and the response is the same.

> **Note:** headlines are not a risk list. Attackers mostly exploit **known** bugs that were fixed long ago. Before a same-day zero-day sprint, make sure you are patched for the "top hits" of recent years. A public catalogue of vulnerabilities seen exploited in the wild, such as the CISA Known Exploited Vulnerabilities list (started in late 2021), is a good checklist for that.

You learn about new flaws from vendor advisories and mailing lists, but also from your own code review, scanning, fuzzing, penetration tests, bug-bounty reports and, uncomfortably, from seeing exploitation.

## The response loop

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="Decision flow for a new vulnerability. An advisory arrives. If you are not affected, log it and keep watching. If affected, ask whether a patch exists. If yes, verify it and roll it out in a faster staged canary. If no, mitigate by cutting access to the vulnerable component until a patch exists. Both paths end with tracking the stragglers.">
    <defs><marker id="zd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 50H159" marker-end="url(#zd-head)" />
    <path class="edge" d="M351 50H389" marker-end="url(#zd-head)" />
    <path class="edge" d="M561 50H589" marker-end="url(#zd-head)" />
    <path class="edge" d="M255 70V128" marker-end="url(#zd-head)" />
    <path class="edge" d="M475 70V128" marker-end="url(#zd-head)" />
    <path class="edge" d="M570 150H589" marker-end="url(#zd-head)" />
    <path class="edge" d="M674 70V128" marker-end="url(#zd-head)" />
    <text class="edge-label" x="370" y="38">yes</text>
    <text class="edge-label" x="575" y="38">yes</text>
    <text class="edge-label" x="274" y="102">no</text>
    <text class="edge-label" x="494" y="102">no</text>
    <g class="node node--muted"><rect x="1" y="30" width="120" height="40" rx="8" /><text x="61" y="50">advisory</text></g>
    <g class="node node--proc"><rect x="160" y="30" width="190" height="40" rx="8" /><text x="255" y="50">are we affected?</text></g>
    <g class="node node--proc"><rect x="390" y="30" width="170" height="40" rx="8" /><text x="475" y="50">patch exists?</text></g>
    <g class="node node--ok"><rect x="590" y="30" width="168" height="40" rx="8" /><text x="674" y="50">verify+canary</text></g>
    <g class="node node--muted"><rect x="160" y="130" width="190" height="40" rx="8" /><text x="255" y="150">log, keep watching</text></g>
    <g class="node node--call"><rect x="370" y="130" width="200" height="40" rx="8" /><text x="470" y="150">mitigate: cut access</text></g>
    <g class="node node--ok"><rect x="590" y="130" width="168" height="40" rx="8" /><text x="674" y="150">track stragglers</text></g>
  </svg>
  <figcaption>"Are we affected?" is the hard question: it is only quick if you know what you run</figcaption>
</figure>

1. **Triage.** How severe is it (remote code execution is critical), and what is the impact **here**? Which systems contain the affected component? Which version runs where? Is it being exploited? Set up monitoring and alerting for exploitation attempts early.
2. **Get and verify a patch.** Take the vendor's fixed release. Where you can, test it against a working exploit, but remember that a failed exploit does not prove you are safe: your patch may close one path of a larger class of bugs.
3. **Mitigate if you cannot patch.** Restrict access to the vulnerable component: a firewall rule, a feature switch, a WAF rule, taking a service offline. Mitigations may be temporary, or permanent if the patch cannot be applied (for example, for performance reasons). If your existing controls already block the attack path, you may need nothing more.
4. **Roll out gradually.** Even on an emergency timeline use the normal test, canary and monitoring tools, with the stages measured in hours or days. A patch can change behaviour in an application that used the vulnerable API in a way nobody remembered.
5. **Track.** Measure which systems are still unpatched or still vulnerable. Use exploitation signals to decide whether to speed up or slow down.

## Shellshock (2014)

A flaw in the Bash shell let an attacker run commands through specially crafted environment variables, which web servers and other programs passed along. Exploits appeared the same day it became public. A fixed Bash already existed, so the work was rollout. Google's response sorted systems by risk: most servers were easy and were patched far faster than usual once automated validation passed, workstations were quick too, and a small set of odd, inherited machines needed manual work, with each owning team notified and tracked.

| Lesson | In practice |
|---|---|
| standardize software distribution | patching is the easy path; anyone off the standard owns their own patching |
| use public distribution formats | the vendor's package can be tested at once, not reworked |
| have an emergency lane | the same pipeline, but with a faster validation step, not none |
| measure the rollout | find unpatched systems and see where you are still exposed |
| prepare external communications early | do not wait for approvals while the press is calling |
| keep a response plan and a list of outliers | know which systems need hand-holding |

## Log4Shell (2021)

In December 2021 a critical flaw in the widely used Java logging library Log4j 2 (CVE-2021-44228) made it possible to run attacker code just by getting a crafted string into a log message, which is nearly everything an internet-facing service logs. Exploitation began within days. For most organizations the hardest part was not the fix but the question **"where do we use Log4j?"**: it hid inside other libraries, vendor products and old internal tools. The first fix was followed by further releases, so some teams patched twice, and many leaned on temporary mitigations while they searched.

The lesson matches Shellshock, with a sharper edge: keep an **inventory** of what you run and what is inside it (a software bill of materials per build is the modern way), so triage is a query and not a hunt.

> **Key idea:** a zero-day response is the normal change path run fast: triage by real impact, verify the patch, mitigate where you cannot patch, roll out in stages and track the tail. The speed comes from knowing what you run and having standardized, automated delivery before the day arrives.
