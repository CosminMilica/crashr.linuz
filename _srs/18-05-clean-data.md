---
title: "Clean data"
order: 5
level: recovery-aftermath
summary: "Proving that code, images, configuration and backups are untampered before you rebuild from them, and picking a restore point that is older than the attacker."
topics: ["data sanitization", "known-good copies", "backups", "restore point"]
takeaways:
  - "Prove every source clean before rebuilding from it, and treat the build and release systems as in scope too."
  - "An attacker with repository write access can rewrite history, so keep an independent mirror and compare tips."
  - "Signed build provenance turns what did the compromised builder produce into a database query."
  - "Restore from a backup older than the compromise; find the start with the timeline and an inflection point in monitoring."
  - "Keep one immutable backup copy that production credentials cannot delete, and do not change restore tool defaults mid-incident."
---

## Trust nothing you did not check

You rebuild from source code, images, configuration and backups. If the attacker touched any of those, the rebuild carries their work back in. Before you use a source, prove it clean:

| Source | How to check it |
|---|---|
| open source or vendor software | fetch a fresh copy from the origin and compare its checksum or signature with the published one |
| your own code | compare against a mirror or clone the attacker could not reach, and review commits made during the risk window |
| base images and packages | rebuild from the origin, or verify installed files against the package manager's records |
| configuration | diff it against the last version you trust, line by line |
| build and release systems | treat as in scope too: a clean source built on a dirty builder gives a dirty binary |

Some commands that help (adjust names and dates):

```
sha256sum -c SHA256SUMS                       # files match the published list
dpkg --verify                                 # Debian family: installed files vs package
rpm -Va                                       # RPM family: the same idea
git log --since="2026-10-01" --format='%h %an %cn %G? %s'   # who changed what, signature status
git fsck --full                               # object database consistency
```

A clean-looking log is not proof. If the old copies live on the compromised infrastructure, you must be confident when the attacker started, and check the sources from before that moment.

> **Note:** an attacker with write access to a repository can rewrite history. Keep an independent mirror of your repositories, enforce signed commits and protected branches, and compare tips against the mirror during recovery.

## Provenance turns a hunt into a query

Suppose the build machine's standard library was backdoored for three weeks. You need to know every binary built in that window, where each one ran, and what depends on it. If every build recorded who built it, from which commit, on which builder (signed build provenance, as in the Deploying code section), this is a database query. Without it, it is guesswork and you rebuild everything. Either way:

- **label** known-bad code, libraries and artifacts clearly, so a teammate does not pick them up during the rush;
- add **tests or admission rules** that refuse the bad versions, so they cannot return by accident.

## Application data

The attacker may also have changed data: records, balances, permissions. Compare live data with an integrity-checked backup to find the changes. Reconciling is often complex, for example splicing a few rows from a backup into live tables while checking every one. Build and rehearse such tools before you need them; the Recovery section covers designing that capability.

## Choosing the restore point

Backups carry the attacker's work as faithfully as everything else. The safe restore point is **older than the compromise**.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="A timeline with backups as dots from left to right. The first four dots are before the intrusion start and are marked safe. A box marks the intrusion window. The next dots inside the window are marked tainted. The detection point is at the right. An arrow shows restoring from the last dot before the intrusion start.">
    <defs><marker id="clean-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M10 100H730" marker-end="url(#clean-head)" />
    <path class="edge" d="M300 128V160" marker-end="url(#clean-head)" />
    <rect x="360" y="60" width="300" height="80" rx="8" style="fill:none;stroke:var(--amber-500);stroke-width:2;stroke-dasharray:6 4" />
    <text class="edge-label" x="510" y="52">attacker present</text>
    <path class="edge" d="M660 142V152" />
    <text class="edge-label" x="660" y="170">detected</text>
    <text class="edge-label" x="215" y="178">restore from here</text>
    <g class="node node--ok"><rect x="30" y="86" width="40" height="28" rx="14" /><text x="50" y="100">B1</text></g>
    <g class="node node--ok"><rect x="110" y="86" width="40" height="28" rx="14" /><text x="130" y="100">B2</text></g>
    <g class="node node--ok"><rect x="190" y="86" width="40" height="28" rx="14" /><text x="210" y="100">B3</text></g>
    <g class="node node--ok"><rect x="270" y="86" width="40" height="28" rx="14" /><text x="290" y="100">B4</text></g>
    <g class="node node--call"><rect x="400" y="86" width="40" height="28" rx="14" /><text x="420" y="100">B5</text></g>
    <g class="node node--call"><rect x="480" y="86" width="40" height="28" rx="14" /><text x="500" y="100">B6</text></g>
    <g class="node node--call"><rect x="560" y="86" width="40" height="28" rx="14" /><text x="580" y="100">B7</text></g>
  </svg>
  <figcaption>Skip every backup taken while the attacker was present; if the safe ones are overwritten, data repair is the only way</figcaption>
</figure>

How to find the start of the window:

- Use the investigation's timeline first.
- Look for an **inflection point** in monitoring: a jump in deletions, a dip in record counts, odd write volume. Attackers can stay below alerts, but the trend often shows. That gives an independent lower bound for how many backups to skip.
- If detection took long, your oldest safe backup may already be rotated out. Then you must repair data in place, not restore.

Backup practice that matters here:

- **Immutable copies.** Keep at least one copy that the production credentials cannot delete or overwrite (object-store retention locks, write-once media, a separate account). Ransomware operators routinely try to destroy backups first.
- **Integrity.** Sign or hash backups so you can tell tampering from decay.
- **Know what your tool repairs.** Some tools recover from random damage (a bad disk), others from deliberate edits. Few do both.
- **Keep defaults.** Restore, rebuild and replay tools often have flags that trade safety for speed. Do not change them in the middle of an incident unless they were tested on production-scale load, because test environments do not reproduce cache warm-up or load-balancer behaviour. Tune them between incidents.
- **Quarantine, do not destroy,** backups that contain the attacker's changes: they are evidence.

> **Key idea:** verify every source before you rebuild from it, use provenance to find what the attacker could have touched, and restore from a backup older than the intrusion, preferably one the attacker could not alter.
