---
title: "Kill chains & TTPs"
order: 6
level: adversaries
summary: "Break an attack into stages to place defences at each one, then use MITRE ATT&CK to name the exact tactics, techniques and procedures."
topics: ["kill chain", "MITRE ATT&CK", "TTPs", "defence in depth"]
takeaways:
  - "Every stage of a kill chain is another place to catch an attacker, who must win at all of them."
  - "Read the chain backward from the goal to see which controls still protect you if earlier ones fail."
  - "TTPs are tactics (goal), techniques (way) and procedures (exact steps); MITRE ATT&CK names and numbers them."
  - "Map your detections to techniques; the blanks are your blind spots, and red-team replays show what you miss."
  - "Start with the techniques that show up in your peers' incidents, not all hundreds."
---

## The attack as a chain

A **kill chain** lays out the steps an attacker must take, in order. Lockheed Martin's original has seven stages; a simpler five-stage version is easier to remember and good enough for planning. The point is not the label: **every stage is another place to catch the attacker**, and the attacker has to succeed at all of them.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 240" role="img" aria-label="Five attack stages in a row: reconnaissance, entry, lateral movement, persistence, goals. Below each is an example. Search for staff emails, phish a login, reuse credentials on other machines, install a backdoor, steal or encrypt data. Below each example is a defence: trim public exposure and train staff, passkeys and managed devices, access only to own systems, allowlist what may run, least privilege with monitoring and backups.">
    <defs><marker id="kc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M136 36H155" marker-end="url(#kc-head)" />
    <path class="edge" d="M291 36H310" marker-end="url(#kc-head)" />
    <path class="edge" d="M446 36H465" marker-end="url(#kc-head)" />
    <path class="edge" d="M601 36H620" marker-end="url(#kc-head)" />
    <path class="edge" d="M68 54V72" marker-end="url(#kc-head)" />
    <path class="edge" d="M68 108V126" marker-end="url(#kc-head)" />
    <path class="edge" d="M223 54V72" marker-end="url(#kc-head)" />
    <path class="edge" d="M223 108V126" marker-end="url(#kc-head)" />
    <path class="edge" d="M378 54V72" marker-end="url(#kc-head)" />
    <path class="edge" d="M378 108V126" marker-end="url(#kc-head)" />
    <path class="edge" d="M533 54V72" marker-end="url(#kc-head)" />
    <path class="edge" d="M533 108V126" marker-end="url(#kc-head)" />
    <path class="edge" d="M688 54V72" marker-end="url(#kc-head)" />
    <path class="edge" d="M688 108V126" marker-end="url(#kc-head)" />
    <g class="node node--proc"><rect x="1" y="18" width="135" height="36" rx="8" /><text x="68" y="36">recon</text></g>
    <g class="node node--proc"><rect x="156" y="18" width="135" height="36" rx="8" /><text x="223" y="36">entry</text></g>
    <g class="node node--proc"><rect x="311" y="18" width="135" height="36" rx="8" /><text x="378" y="36">lateral move</text></g>
    <g class="node node--proc"><rect x="466" y="18" width="135" height="36" rx="8" /><text x="533" y="36">persistence</text></g>
    <g class="node node--call"><rect x="621" y="18" width="135" height="36" rx="8" /><text x="688" y="36">goals</text></g>
    <g class="node node--muted"><rect x="1" y="72" width="135" height="36" rx="8" /><text x="68" y="90">find emails</text></g>
    <g class="node node--muted"><rect x="156" y="72" width="135" height="36" rx="8" /><text x="223" y="90">phish a login</text></g>
    <g class="node node--muted"><rect x="311" y="72" width="135" height="36" rx="8" /><text x="378" y="90">reuse logins</text></g>
    <g class="node node--muted"><rect x="466" y="72" width="135" height="36" rx="8" /><text x="533" y="90">add backdoor</text></g>
    <g class="node node--muted"><rect x="621" y="72" width="135" height="36" rx="8" /><text x="688" y="90">steal, lock</text></g>
    <g class="node node--ok"><rect x="1" y="126" width="135" height="36" rx="8" /><text x="68" y="144">trim exposure</text></g>
    <g class="node node--ok"><rect x="156" y="126" width="135" height="36" rx="8" /><text x="223" y="144">passkeys</text></g>
    <g class="node node--ok"><rect x="311" y="126" width="135" height="36" rx="8" /><text x="378" y="144">own hosts only</text></g>
    <g class="node node--ok"><rect x="466" y="126" width="135" height="36" rx="8" /><text x="533" y="144">allowlisting</text></g>
    <g class="node node--ok"><rect x="621" y="126" width="135" height="36" rx="8" /><text x="688" y="144">backups, audit</text></g>
    <text class="edge-label" x="380" y="198">attack example (grey) and the defence that matches it (teal)</text>
    <text class="edge-label" x="380" y="222">a stage you stop early saves you from every stage after it</text>
  </svg>
  <figcaption>Five stages with one example and one control each; real attackers loop back and skip steps</figcaption>
</figure>

Read the chain two ways. Forward, it shows how the attacker moves; backward from the goal, it shows which controls would still protect you if the earlier ones fail. A multistep attack is hard on the attacker and generous to you: each step leaves traces.

| Stage | Today's version | Control that fits |
|---|---|---|
| reconnaissance | public staff lists, leaked data, exposed services | fewer exposed services, scan your own perimeter |
| entry | phishing, stolen or bought credentials, a flaw in an internet-facing device | **FIDO2 passkeys or security keys** (they resist phishing), managed devices, quick patching of edge systems |
| lateral movement | reuse of passwords and tokens, remote admin tools | people log in only to their own systems, strong authentication on shared ones, network segmentation |
| persistence | new accounts, scheduled tasks, backdoors, stolen session tokens | allowlisting, alerts on new accounts and tokens |
| goals | data theft, encryption, fraud, sabotage | least privilege, egress monitoring, tested offline backups |

## TTPs and ATT&CK

Instead of arguing about a chain, many teams describe an attacker by **TTPs**: **t**actics (the goal of a step), **t**echniques (the way to reach it) and **p**rocedures (the exact steps one actor took). **MITRE ATT&CK** is the public catalogue that gives these names and numbers, built from observed incidents. It has matrices for enterprise networks (including cloud and SaaS), mobile devices and industrial control systems, and it adds sub-techniques under each technique. The enterprise matrix today lists fourteen tactics, from reconnaissance and initial access through credential access and lateral movement to exfiltration and impact.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>TA0006</code><small>tactic: the goal</small></span>
    <span class="part part--2"><code>T1552</code><small>technique: the way</small></span>
    <span class="part part--3"><code>T1552.003</code><small>sub-technique</small></span>
    <span class="part part--4"><code>cat ~/.bash_history</code><small>procedure: exact steps</small></span>
  </div>
  <figcaption>From the goal to the exact action: the IDs let a report, a detection rule and a test all point at the same thing</figcaption>
</figure>

Read it left to right: the goal is Credential Access, the way is Unsecured Credentials, the sub-technique is Bash History, and one attacker's procedure was to read the shell history file for typed passwords.

What you do with it:

1. **Map your detections.** For each technique you can see, note the log source; the blanks are your blind spots.
2. **Test with it.** Red teams and tools such as Atomic Red Team or MITRE Caldera replay techniques so you learn which ones you miss.
3. **Read reports.** Vendors and agencies tag their findings with ATT&CK IDs, so you can see which techniques your sector's attackers favour and check yourself against them.
4. **Be sensible.** Hundreds of techniques exist; start with the ones that show up in the incidents of peers.

Kubernetes and container attacks have their own matrix: see [Prior art]({{ site.baseurl }}{% link _ctr/07-06-prior-art.md %}) in the container course.

> **Key idea:** a kill chain tells you where you can intercept an attack and ATT&CK gives each step a precise name. Both turn "stop attackers" into a list of specific, testable controls.
