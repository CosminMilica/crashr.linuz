---
title: "Threat intelligence"
order: 5
level: adversaries
summary: "Reports, indicators and malware analysis: what threat intelligence is, how to use it, and why behaviour beats indicators."
topics: ["threat intelligence", "IOC", "STIX", "pyramid of pain"]
takeaways:
  - "Threat intelligence is evidence of how real attackers work: reports, indicators of compromise (IOCs) and malware analysis."
  - "STIX describes IOC data, TAXII exchanges it, YARA matches malware content and Sigma matches log patterns."
  - "Patch the CISA Known Exploited Vulnerabilities list first, and treat your own logs as the best source."
  - "IOCs are cheap for attackers to change and age in days, so write detections on behaviour."
  - "A feed is not a programme: decide what each is for (block, alert, hunt), who reads it and when stale items retire."
---

## What the attackers did last week

Trying to guess the attacker's next move from scratch is hopeless. Security firms, national agencies and sharing groups publish what they have seen in real incidents. That is **threat intelligence**: evidence about how attackers work, handed to defenders. It comes in three forms.

| Form | What it holds | Best for |
|---|---|---|
| **written reports** | how an intrusion unfolded, the goals of the group, the order of steps | understanding intent and progression; quality depends on who wrote it |
| **indicators of compromise (IOCs)** | small facts: a file hash, a malicious domain, an IP address, a URL | feeding detection rules automatically |
| **malware analysis** | what a sample does, found by reverse engineering (tools such as Ghidra) | new IOCs, and links between campaigns that share code |

IOCs travel in standard formats. **STIX** describes the data and **TAXII** is the protocol for exchanging it (both are OASIS standards, with current versions numbered 2.1). Detection tools can pull a feed and turn it into rules. **YARA** rules describe malware by its content; **Sigma** rules describe log patterns in a way many SIEMs can import.

Where to get it:

- annual reports from large incident-response firms and from breach-report studies (free, and good for seeing what hits peers in your sector)
- national cyber agencies and sector sharing groups (ISACs), which also warn you about advisories that affect your products
- the US CISA **Known Exploited Vulnerabilities** list, a short catalogue of flaws seen exploited in the wild: patch these first
- your own logs and incident reviews, the best source of all for your own environment

## Behaviour beats indicators

An indicator is cheap for the attacker to change. David Bianco's **Pyramid of Pain** ranks what you can take from an adversary by how much it hurts them:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 268" role="img" aria-label="A pyramid of six bars, widest at the bottom. From the bottom: hash values are trivial to change, IP addresses are easy, domain names are simple, network and host artifacts are annoying, tools are challenging, and tactics, techniques and procedures are tough. The higher the bar, the more it costs an attacker when you detect or block it.">
    <text class="edge-label" x="650" y="14">pain for the attacker</text>
    <g class="node node--ok"><rect x="160" y="26" width="220" height="36" rx="8" /><text x="270" y="44">behaviour (TTPs)</text></g>
    <g class="node node--ok"><rect x="130" y="66" width="280" height="36" rx="8" /><text x="270" y="84">attacker tools</text></g>
    <g class="node node--proc"><rect x="100" y="106" width="340" height="36" rx="8" /><text x="270" y="124">host, network artifacts</text></g>
    <g class="node node--proc"><rect x="70" y="146" width="400" height="36" rx="8" /><text x="270" y="164">domain names</text></g>
    <g class="node node--muted"><rect x="40" y="186" width="460" height="36" rx="8" /><text x="270" y="204">IP addresses</text></g>
    <g class="node node--muted"><rect x="10" y="226" width="520" height="36" rx="8" /><text x="270" y="244">file hashes</text></g>
    <text class="edge-label" x="650" y="44">tough</text>
    <text class="edge-label" x="650" y="84">challenging</text>
    <text class="edge-label" x="650" y="124">annoying</text>
    <text class="edge-label" x="650" y="164">simple</text>
    <text class="edge-label" x="650" y="204">easy</text>
    <text class="edge-label" x="650" y="244">trivial</text>
  </svg>
  <figcaption>Blocking a hash costs the attacker a recompile; detecting a behaviour forces them to change how they work</figcaption>
</figure>

Use indicators for fast, cheap blocking, but expect them to age in days. Write detections on **behaviour**: what a process spawns, which account runs which tool, which data leaves the network. The next two modules give you a vocabulary for that.

> **Note:** a feed is not an intelligence programme. Decide what each feed is for (block, alert or hunt), who reads it and how stale indicators are retired. Otherwise it only adds alerts.

> **Key idea:** threat intelligence tells you how real attackers work. Use indicators for quick blocks, but invest in detecting behaviour, because that is the part an attacker cannot change cheaply.
