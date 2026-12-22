---
title: "Restores & drills"
order: 7
level: recovery
summary: "Backups only matter if you can restore from them: integrity, small restores, deletion rules, and testing the recovery path, including the humans."
topics: ["backups", "restore tests", "game days", "crypto-shredding"]
takeaways:
  - "A backup you have never restored is a hope; keep backups in a separate account with immutable storage."
  - "A signature on a backup is worthless unless the restore tool checks it and few can sign."
  - "Split data into checksummed chunks so you can restore and verify just the damaged 0.01%."
  - "Restores must not resurrect deleted data; crypto-shredding needs a separate key per user or tenant."
  - "Drill the whole path, restore, cold start, rotation and game day with real humans, because a failed drill is a success."
---

## Nobody wants backups, everybody wants restores

A backup you have never restored is a hope. Make three things true.

### 1. Backups are as protected as the primary data

An attacker, or a malicious insider, can change your backups and then force a restore. A signature on a backup is worthless unless the **restore tool checks it** and unless only a few people or systems can create signatures. Today's practice:

- keep backups in a **separate account or project** with separate credentials, so one stolen admin key cannot reach both;
- use **immutable** storage (object lock or write-once retention in your cloud, or an offline copy) so that ransomware or an angry admin cannot delete history inside the retention window;
- keep to the old rule of several copies on different media, one off site, and add one that cannot be changed.

### 2. Restore the smallest piece that is broken

If 0.01% of your data is damaged, you want to restore 0.01%, and to verify that piece without reading the other 99.99%. That needs **compartments**: data split in chunks (per tenant, table, shard), each with its own checksum. Small chunks speed up restores but cost storage and compute overhead, so choose the chunk size with recovery time in mind.

Reuse the machinery. A data migration to another rack or region is a low-priority partial restore. If you run migrations often, the restore path stays exercised and understood.

### 3. Restores must not undo deletion

Some data has to be destroyed, by law or by promise. A restore from old backups can bring it back. Watch for this: mark deleted items in a way restores respect, or re-apply deletions after a restore. Know the difference between **deleting the data** and **deleting the key** that encrypts it ("crypto-shredding"). Destroying a key is quick, but only works if you used a separate key per unit you may need to delete (per user, per tenant), not one key for everything.

## Test the whole path, not only the code

Recovery does unusual things under unusual conditions, and unusual code that is never tested fails. Tests for it come in layers:

| Test | What it finds |
|---|---|
| **Unit tests with fakes** for the failure sources (a fake flash device, a fake key store that fails half-way, a fake clock) | logic errors in the rare branches. Write the core once, portable and free of environment assumptions, and fake the edges |
| **Restore drill** of a single item, regularly | broken backup jobs, missing permissions, wrong encryption keys |
| **Cold-start drill** in an empty test account | hidden single instances, circular dependencies, quota limits |
| **Key and certificate rotation** on a schedule | rotation that works only on paper |
| **Game day** with real humans and a real clock | unreadable runbooks, missing access, wrong assumptions about who does what |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 154" role="img" aria-label="A ladder of recovery drills from small to large: restore one item, restore one tenant or table, rebuild one service from code, rebuild a whole account from nothing. Each step is wider and rarer.">
    <defs><marker id="drill-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 55H190" marker-end="url(#drill-head)" />
    <path class="edge" d="M341 55H380" marker-end="url(#drill-head)" />
    <path class="edge" d="M531 55H570" marker-end="url(#drill-head)" />
    <text class="edge-label" x="370" y="132">wider scope, fewer runs, more learning per run</text>
    <g class="node node--ok"><rect x="1" y="20" width="150" height="70" rx="8" /><text x="76" y="44">one item</text><text x="76" y="66">weekly</text></g>
    <g class="node node--proc"><rect x="191" y="20" width="150" height="70" rx="8" /><text x="266" y="44">one tenant</text><text x="266" y="66">monthly</text></g>
    <g class="node node--proc"><rect x="381" y="20" width="150" height="70" rx="8" /><text x="456" y="44">one service</text><text x="456" y="66">quarterly</text></g>
    <g class="node node--call"><rect x="571" y="20" width="167" height="70" rx="8" /><text x="654" y="44">whole account</text><text x="654" y="66">yearly</text></g>
  </svg>
  <figcaption>Start small and frequent, then widen. The frequencies are examples; pick ones your team will really keep</figcaption>
</figure>

Unit tests and CI cannot find mistakes of human skill and habit. So validate also that the recovery instructions are readable: have someone who did not write them follow them, with only the page in front of them. For the general testing side, see the [CI/CD course]({{ site.baseurl }}{% link _cicd/06-01-why-test.md %}); for rolling back application releases and databases, see [Rollback]({{ site.baseurl }}{% link _cicd/13-04-rollback-and-roll-forward.md %}).

> **Note:** a drill that fails is a success. The point is to find the failure on a Tuesday afternoon instead of during the outage.

> **Key idea:** protect backups like primary data, restore in small verified pieces, never resurrect what must stay deleted, and practise the whole path, including the people, in drills of growing size.
