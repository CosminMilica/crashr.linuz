---
title: "Bug or breach"
order: 3
level: investigating
summary: "How a security investigation differs from debugging: a different question, different risks, and the signs that a 'bug' may be an adversary."
topics: ["investigation", "evidence", "compromise signs", "escalation"]
takeaways:
  - "A bug investigation starts from the system; a security one starts from an account and an adversary who may fight back."
  - "Debugging reflexes like deleting strange files, restarting or rotating secrets can destroy evidence and tip off the attacker."
  - "One oddity is a bug; a pile of missing logs, account-driven behavior, odd files and unknown jobs is a pattern."
  - "While you doubt, stop changing what you cannot undo, log your own actions and preserve evidence with hashes."
  - "Talk in a private channel and escalate early; if you were wrong, security closes the case in an hour."
---

## Same data, different question

A **bug** investigation starts from the system: what data came in, what did the code do, why did it behave against its intent? A **security** investigation starts from a person or an account: what else did this user do, is an attacker still inside, what will they do next, what are they after? Debugging looks at code; an investigation looks at the adversary behind the code.

| | Debugging | Security investigation |
|---|---|---|
| **Starts from** | a symptom in the system | a suspect account, host or action |
| **Goal** | find the cause and fix it | understand scope, intent and timeline, then evict |
| **Adversary** | none: the system does not hide | may watch you, hide, and fight back |
| **Typical moves** | add code, restart, remove odd files, retire components | observe quietly, copy evidence, change nothing |
| **Who** | any engineer | trained security and forensic staff, plus legal and management |
| **Records** | helpful notes | a strict log of every action, possibly for a court |
| **Time pressure** | the outage clock | the attacker's clock, plus legal and reporting duties |

The usual debugging reflexes can do harm. An engineer who deletes "strange files" to cure odd behaviour may remove the attacker's tools, tip them off, or trigger a destructive reaction (in one case the intruder wiped the whole system). Restarting a host loses memory evidence. Patching or rotating secrets at once may be right eventually, but doing it before you understand the intrusion often leaves a back door open. How to run the crisis itself, and how to recover, belong to the Crisis management and Recovery & aftermath sections.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 188" role="img" aria-label="Flow of an investigation that started as a bug hunt. Odd behaviour leads to debugging. At each step you ask whether the oddities add up to something unexplained. If not, fix and document the bug. If they do, pause changes, preserve evidence, and escalate to the security team.">
    <defs><marker id="bb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 78H191" marker-end="url(#bb-head)" />
    <path class="edge" d="M331 78H381" marker-end="url(#bb-head)" />
    <path class="edge" d="M541 64H561V30H581" marker-end="url(#bb-head)" />
    <path class="edge" d="M541 92H561V136H581" marker-end="url(#bb-head)" />
    <text class="edge-label" x="553" y="20">no</text>
    <text class="edge-label" x="553" y="160">yes</text>
    <g class="node node--proc"><rect x="1" y="54" width="140" height="48" rx="8" /><text x="71" y="78">odd behaviour</text></g>
    <g class="node node--proc"><rect x="191" y="54" width="140" height="48" rx="8" /><text x="261" y="78">debug it</text></g>
    <g class="node node--call"><rect x="381" y="44" width="160" height="68" rx="8" /><text x="461" y="66">oddities add up</text><text x="461" y="88">unexplained?</text></g>
    <g class="node node--ok"><rect x="581" y="8" width="138" height="44" rx="8" /><text x="650" y="30">fix, document</text></g>
    <g class="node node--call"><rect x="581" y="98" width="138" height="78" rx="8" /><text x="650" y="118">freeze, keep</text><text x="650" y="138">evidence,</text><text x="650" y="158">escalate</text></g>
  </svg>
  <figcaption>The decision point is "do the oddities add up?", not "is it proven?"</figcaption>
</figure>

## Signs that it may not be a bug

One odd thing is usually a bug. A growing pile of unexplained things is a pattern. Raise the alarm when you see several of these:

- logs or data you need are **missing, truncated or corrupted** (especially around a short time window)
- your hypothesis keeps turning into the actions of **an account or user**, not of code
- behaviour that cannot be accidental: a crashing web server that leaves an interactive shell, a service account used from a new place or at an odd hour
- files that look wrong for their type (a GIF that is a gigabyte and has an archive header), hidden files, names that imitate system ones
- new scheduled jobs, new users, keys or tokens nobody remembers creating

> **Note:** do not wait for proof. Engineers dislike "making a scene", but when the signs pile up, escalating to security early costs little. Remember: most bugs are bugs, but keep an eye out for the stripes. If you were wrong, security closes the case in an hour.

## How to act while you doubt

1. **Stop changing things** that you cannot undo. Read, copy, snapshot.
2. **Keep a log of your own actions** with times, so your steps can be told apart from the attacker's.
3. **Preserve evidence** before cleaning: copy logs off the host, take a disk or memory snapshot of a cloud instance or container filesystem through the platform, and keep hashes of what you copied.
4. **Talk through a private channel**; assume the attacker may read your chat, tickets and email on a compromised system.
5. **Escalate** to the security team and agree who owns the case. Legal, privacy and communications may need to join before you go further.

Rules of evidence and what the forensic process looks like are covered in Security Engineering: [Digital evidence]({{ site.baseurl }}{% link _sec/26-07-forensics.md %}). For the runtime side in containers, see [Auditing & detection]({{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}).

> **Key idea:** debugging asks "why did the code do that?", an investigation asks "who made it do that, and are they still here?". When oddities accumulate, stop fixing, preserve evidence and bring in security.
