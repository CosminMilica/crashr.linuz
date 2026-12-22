---
title: "Quiet response"
order: 3
level: crisis-management
summary: "Operational security during an incident: keep the attacker from seeing your response, move to clean channels, avoid the classic mistakes, and know when to break silence."
topics: ["OpSec", "out-of-band", "defanging", "imminent risk"]
takeaways:
  - "If the attacker learns you have noticed, they may go quiet, keep a foothold, or destroy things on the way out."
  - "Assume SSO, mail, chat and enrolled laptops are watched, and move the response to a clean room prepared in advance."
  - "Never log in to a compromised host as admin or touch attacker infrastructure, and do not reset passwords before you finish."
  - "Chat clients fetch links for previews, so defang indicators (`hxxp`, `[dot]`) every time."
  - "Break silence only for an imminent, clear risk, and make that call on purpose, usually at leadership level."
---

## What the attacker can see

**Operational security (OpSec)** in an incident means keeping your response secret, for as long as secrecy helps. The secret might be a suspected intrusion, an insider case, or a severe bug that would be exploited at scale if it leaked before the patch.

An attacker who learns that you have noticed them has choices, and most are bad for you. A patient one goes quiet and waits, so you lose your view of how far they got and you miss a foothold. One who has already got what they wanted may destroy as much as they can on the way out. Once a secret is out you cannot take it back, so write the OpSec plan **before** you need it.

The IC owns the confidentiality rules. Write them down per incident, tell every responder what is secret and which channels are allowed, and ask each person to confirm they have read them. People cannot guess that something is secret unless you tell them.

## Move to a clean place

If the attacker may control your identity system, your mail or your chat, then talking about the response there means talking to the attacker. Today that covers a lot: single sign-on, the chat and document suite, and every laptop enrolled in your device management. Treat all of it as possibly watched until you know better.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="Left lane, where the attacker may be watching: corporate email, chat and documents on single sign-on, everyday laptops, and logging in to suspect hosts. Right lane, the clean room: a fresh tenant with new accounts, rebuilt laptops, meeting in person, and remote agents and snapshots for evidence. Arrows show each left habit replaced by its clean counterpart.">
    <defs><marker id="opsec-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="350" height="270" rx="12" />
    <rect class="band" x="410" y="0" width="350" height="270" rx="12" />
    <text class="band-label" x="16" y="20">attacker may be watching</text>
    <text class="band-label" x="426" y="20">clean room</text>
    <path class="edge" d="M335 78H425" marker-end="url(#opsec-head)" />
    <path class="edge" d="M335 136H425" marker-end="url(#opsec-head)" />
    <path class="edge" d="M335 194H425" marker-end="url(#opsec-head)" />
    <path class="edge" d="M335 252H425" marker-end="url(#opsec-head)" />
    <text class="edge-label" x="380" y="68">instead</text>
    <g class="node node--call"><rect x="15" y="56" width="320" height="44" rx="8" /><text x="175" y="78">email, chat, docs on SSO</text></g>
    <g class="node node--call"><rect x="15" y="114" width="320" height="44" rx="8" /><text x="175" y="136">everyday laptops</text></g>
    <g class="node node--call"><rect x="15" y="172" width="320" height="44" rx="8" /><text x="175" y="194">logging in to suspect hosts</text></g>
    <g class="node node--call"><rect x="15" y="230" width="320" height="30" rx="8" /><text x="175" y="245">calling the C2 server</text></g>
    <g class="node node--ok"><rect x="425" y="56" width="320" height="44" rx="8" /><text x="585" y="78">fresh tenant, new accounts</text></g>
    <g class="node node--ok"><rect x="425" y="114" width="320" height="44" rx="8" /><text x="585" y="136">rebuilt, unmanaged laptops</text></g>
    <g class="node node--ok"><rect x="425" y="172" width="320" height="44" rx="8" /><text x="585" y="194">agents and snapshots</text></g>
    <g class="node node--ok"><rect x="425" y="230" width="320" height="30" rx="8" /><text x="585" y="245">sinkhole, passive lookups</text></g>
  </svg>
  <figcaption>Each habit that exposes you has a clean replacement; build the right-hand column before the incident</figcaption>
</figure>

Practical options, from cheapest to heaviest:

- **In person** for the first meetings, with phones for voice only.
- A **separate chat and document workspace**, created for the incident under a different identity provider (or none), with new accounts and hardware security keys. Some organisations pre-register a dormant "break-glass" workspace for exactly this.
- **Rebuilt laptops** that are not enrolled in your normal management, for the people in the clean room.
- **Evidence without logins:** an EDR or forensic agent that is already deployed (open-source examples are Velociraptor and osquery) lets responders pull artifacts remotely, so no admin ever types a password on a host the attacker controls. In the cloud, read audit logs and take disk snapshots through a dedicated, read-only responder role instead of logging into instances.
- **Consider the tools themselves.** Meeting recorders, AI note-takers and chat bots send conversation content to third parties. Decide whether they are allowed in the room.

## Classic mistakes

| Mistake | Why it hurts |
|---|---|
| discussing the incident in email or chat that is in scope | the attacker reads your plan |
| logging in to a compromised server with an admin account | the credentials sit in memory where malware can take them |
| touching the attacker's infrastructure: downloading the malware from the C2 host, scanning their IPs, even looking up their domains | you appear in their logs as a curious visitor |
| locking accounts or resetting passwords before you finish investigating | they now know, and they have a head start |
| taking systems offline before you know the scope | same, plus you lose live evidence |
| using your normal analysis workstation, with the same credentials the attacker may have | the attacker owns your tool |

Think like the attacker about each step: what would a clever one conclude from it? A sudden wave of tightened group policy, or a flurry of password resets, is a loud signal.

### When your tools try to help

Chat clients, mail clients and document editors auto-detect links, then fetch them to show a preview. Pasting a malicious address into a team chat can make the *chat server* request it, and the attacker's log then shows a bot visiting the file you just found. Defang indicators every time, even outside incidents, so the habit exists when it matters:

```
$ echo "http://evil.example.com/x" | sed -E 's#^http#hxxp#; s/\./[dot]/g'
hxxp://evil[dot]example[dot]com/x
```

## When to break silence

There is one exception to "keep it quiet": an imminent, clearly identifiable risk. If a vulnerability is trivial to exploit and already public, or a compromised system guards critical data or even lives, a loud move such as shutting the service down may be right. In 2019, Apple switched off Group FaceTime server-side until a fix shipped, because of a widely published eavesdropping bug, and security people agreed it was the right call: user safety over availability.

These calls are normally made by senior leadership, not the IC alone, but the IC is the expert in the room whose advice shapes it. Most crisis decisions are not between a good and a bad option, but between several imperfect ones.

> **Key idea:** assume the attacker reads your normal channels, so move the response to a clean room you built in advance, never log in to or touch their systems, and defang everything. Break silence only when the risk is imminent and you have decided it on purpose.
