---
title: "Retention & budget"
order: 7
level: investigating
summary: "How long to keep which logs and what it costs: signal over volume, hot, warm and cold tiers, summaries that outlive raw data, and degrading gracefully."
topics: ["retention", "log budget", "tiering", "summarisation"]
takeaways:
  - "More logs cost storage, indexing and investigator time, but too little means a late-found intrusion cannot be investigated."
  - "Plan retention from your own detection speed with margin, and treat legal minimums as a floor."
  - "Keep identity and audit records long and cheap, and bulky detail like packet captures for days."
  - "Compress, tier storage, summarise at write time, filter noise and give logging its own budget line."
  - "Design logging to degrade gracefully, reserving about a tenth of storage for summaries, instead of halting at capacity."
---

## More is not always better

Security engineers prefer too many logs to too few, but volume has a price: storage, indexing, query machines, and the time an investigator loses wading through noise. One system in the book held 100 TB of logs that were mostly never read. The opposite error is worse: keeping only a week of access logs means an intrusion discovered in week three cannot be investigated at all.

How long is "long enough"? It depends on how long attackers go unnoticed in your environment. The book quoted a 2018 average of around 200 days; industry reports since then show a shorter time to detect in organisations with good monitoring, but with a wide spread, and ransomware actors move in days. Plan from your own detection speed, add margin, and take legal and contractual minimums as a floor. The insider-threat cases in the book needed logs going back years.

## Choose by value

| Source | Signal | Typical keep |
|---|---|---|
| authentication and admin actions, cloud control-plane audit | very high, low volume | longest, years |
| application audit events (data exports, permission changes) | high | long |
| EDR and OS process events | high, high volume | medium; summarise older data |
| DNS and network flow records | high, medium volume | medium to long (flows are cheap) |
| full packet captures | high detail, huge | days |
| firewall "blocked" lines, debug logs, health-check noise | low | short or sampled |

A rule of thumb: keep what answers "who did what, with which identity" for long, and what answers "what exactly did the bytes say" for short.

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 194" role="img" aria-label="Log tiers by age. Hot: full detail, fully indexed, for days to weeks. Warm: compressed, lightly indexed, for months. Cold: summaries and key security logs in cheap storage, for years. Summaries are written at collection time so old data can be deleted without rereading it.">
    <defs><marker id="rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M231 60H271" marker-end="url(#rb-head)" />
    <path class="edge" d="M491 60H531" marker-end="url(#rb-head)" />
    <path class="edge" d="M116 164H636" stroke-dasharray="6 5" marker-end="url(#rb-head)" />
    <text class="edge-label" x="251" y="48">ages</text>
    <text class="edge-label" x="511" y="48">ages</text>
    <text class="edge-label" x="376" y="152">summary written at collection time</text>
    <g class="node node--call"><rect x="1" y="14" width="230" height="92" rx="8" /><text x="116" y="40">hot</text><text x="116" y="64">full detail, indexed</text><text x="116" y="88">days to weeks</text></g>
    <g class="node node--proc"><rect x="271" y="14" width="220" height="92" rx="8" /><text x="381" y="40">warm</text><text x="381" y="64">compressed, slow query</text><text x="381" y="88">months</text></g>
    <g class="node node--ok"><rect x="531" y="14" width="220" height="92" rx="8" /><text x="641" y="40">cold</text><text x="641" y="64">summaries, key logs</text><text x="641" y="88">years</text></g>
  </svg>
  <figcaption>Cost per gigabyte falls from left to right, and so does detail</figcaption>
</figure>

## Spend wisely

| Tactic | How |
|---|---|
| **Compress** | logs repeat the same metadata, so compression is very effective |
| **Tier storage** | recent and incident-related data in fast, indexed storage; older data as compressed objects in cheap object storage, queried by a serverless engine only when needed |
| **Summarise at write time** | write full logs and, alongside, a compact summary (for packets, flow records; for access logs, per-user per-hour counts); delete the bulk when space runs short and keep the summary |
| **Filter for signal** | drop "blocked by firewall" noise, health checks and debug lines before storage; sample high-volume low-value events |
| **Budget in advance** | cost grows with events ingested, indexed, stored and queried: estimate each, and give logging its own line in the budget |
| **Delete by value** | oldest first, but let important types outlive the rest |

Log pipelines also have a **cost trap**: a high-cardinality label or a debug flag left on in production can multiply a bill overnight. Alert on ingest volume per source, and make cost visible to the team that owns the service.

> **Note:** design logging to **degrade gracefully**, not to stop. Reserve a slice of storage (the book suggests about a tenth) for summaries so that when the disks fill, you lose detail rather than all new records. A log system that halts at capacity blinds you when the attack is most likely to be loud.

Tell consumers what to expect: a short, written retention table (source, what it is for, how long, who may read, how it is deleted) avoids both hoarding and surprises during an incident.

> **Key idea:** keep logs by value, not by habit: cheap, long-lived summaries and identity records, short-lived bulky detail; tier the storage, budget for it, and let it degrade gracefully instead of stopping.
