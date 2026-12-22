---
title: "Investigating"
order: 4
level: crisis-management
summary: "How a compromise investigation runs: evidence types, the timeline, pivot points, three parallel tracks, and how to decide it is time to stop learning and start cleaning."
topics: ["forensics", "pivot points", "IOC", "hunting"]
takeaways:
  - "Investigation rebuilds the attack backwards from what you noticed, using disk and memory images, logs and malware analysis."
  - "In the cloud, snapshot the volume read-only and rely on sign-in, audit and network logs."
  - "Build one forensic timeline in UTC and note clock skew, since the relations between events tell the story."
  - "Each answer opens new questions (pivot points), and each affected system gets the same set."
  - "Forensics, reversing and hunting feed each other; stop when new leads dry up and you can evict the attacker completely."
---

## Walk the attack backwards

An investigation reconstructs what the attacker did, phase by phase, starting from the thing you noticed. The central skill is **digital forensics**: working out which actions happened on a device or in a service, from the traces they left. Here is the standard toolbox, with the cloud-era counterpart of each item. The details of each technique are in the Security Engineering [forensics module]({{ site.baseurl }}{% link _sec/26-07-forensics.md %}), and containers have their own twist in [incident response for containers]({{ site.baseurl }}{% link _ctr/06-05-incident-response.md %}).

| Evidence | What it gives you | Today, in practice |
|---|---|---|
| **Disk image** | read-only copy plus a checksum, so the state is frozen and provable | a snapshot of the cloud volume, attached read-only to a clean analysis host |
| **Memory image** | process tree, running code, keys, sometimes decrypted data | memory capture by an EDR or forensic agent before any reboot |
| **File carving** | deleted files, including logs the attacker tried to remove | works on raw images; often impossible on managed services, so rely on logs |
| **Log analysis** | who talked to what, when | identity-provider sign-in logs, cloud audit logs (such as CloudTrail), network flows, EDR telemetry |
| **Malware analysis** | what their tools do, what they contact | produces indicators of compromise for the hunters |

```
dd if=/dev/sdb of=case42.img bs=4M status=progress   # via a write blocker
sha256sum case42.img > case42.img.sha256             # record it, then work on a copy
```

Everything feeds a **forensic timeline**: all events, in time order, centred on the incident. The relations between events matter as much as the events: a sign-in at 03:12 from a new country, followed by an API key creation, followed by a launch of fifty VMs, tells a story that none of the three lines tells alone. Keep every timestamp in one time zone (UTC), and note clock skew between systems.

> **Note:** start hands-off. In the example below the first instinct is to lock the developer's account. Resist it until you know enough to remove the attacker everywhere at once (see the Quiet response module).

## Pivot points

Take a small example: a developer reports a malicious browser extension on their laptop. You know almost nothing, so you write down questions:

- How did it get installed?
- What can it do?
- Which other browsers in the company have it?
- What did the attacker do from this machine?

Each answer opens new questions. The extension stole a password, so the attacker used it on a file server, and that file server becomes a new subject with the same four questions. These forks are **pivot points**. The investigation is finished with a lead when its questions have been answered and nothing new came out.

## Three tracks in a loop

With enough people, split the work so the tracks feed one another.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="Three groups work in a loop. Forensics finds a suspicious binary and hands it to reversing. Reversing extracts indicators of compromise and hands them to hunting. Hunting searches every system and reports each suspect host back to forensics. The operations lead in the middle keeps the loop tight.">
    <defs><marker id="inv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 170V32H290" marker-end="url(#inv-head)" />
    <path class="edge" d="M470 32H640V170" marker-end="url(#inv-head)" />
    <path class="edge" d="M540 200H220" marker-end="url(#inv-head)" />
    <text class="edge-label" x="205" y="22">suspect binary</text>
    <text class="edge-label" x="555" y="22">IOCs</text>
    <text class="edge-label" x="380" y="190">new suspect host</text>
    <g class="node node--proc"><rect x="20" y="170" width="200" height="60" rx="8" /><text x="120" y="200">forensics</text></g>
    <g class="node node--proc"><rect x="290" y="10" width="180" height="44" rx="8" /><text x="380" y="32">reversing</text></g>
    <g class="node node--proc"><rect x="540" y="170" width="200" height="60" rx="8" /><text x="640" y="200">hunting</text></g>
    <g class="node node--muted"><rect x="310" y="90" width="140" height="44" rx="8" /><text x="380" y="112">ops lead</text></g>
  </svg>
  <figcaption>Forensics finds, reversing fingerprints, hunting searches everywhere; the ops lead keeps the loop short</figcaption>
</figure>

- **Forensics** works out which systems the attacker touched and how.
- **Reversing** studies what the attacker left (binaries, scripts, phishing lures) and extracts **indicators of compromise** (IOCs): file hashes, domains, IPs, mutex names, registry keys. Behaviour-based descriptions of what the attacker does (the MITRE ATT&CK technique names) last longer than hashes, which change with every build.
- **Hunting** searches all systems and logs for those IOCs and reports every hit to forensics.

The ops lead's job is a tight loop: nobody should wait for another group to finish before doing their part. Not every organisation has someone who reads malware; if not, an outside responder or a sandbox service can fill the slot, and the other two tracks keep working.

## When to stop learning

The rate of new leads slows with time. You will never learn everything, and that is fine. You need to know enough to remove the attacker *completely* and protect what they were after. A rough test: like waiting for popcorn, when the pops get far apart, take it out before it burns. The IC makes that call, and the preparation for cleanup (see the Keeping control module and the Recovery & aftermath section) should already be done by then.

> **Key idea:** investigate by pivoting: each answer creates new questions, and each affected system gets the same set. Split into forensics, reversing and hunting tracks that feed each other, and stop when new leads dry up and you know enough to evict the attacker in one move.
