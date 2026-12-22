---
title: "Threat actors"
order: 3
level: k8s-threats
summary: "Casual and motivated attackers, a taxonomy of seven actors by motivation and capability, where each one enters a cluster, and which ones a threat model should spend its effort on."
topics: ["threat actors", "insider", "cryptojacking", "ransomware"]
takeaways:
  - "Sort attackers into casual and motivated, and do basic hygiene first because it stops most casual ones."
  - "Seven actors: vandal, motivated individual, insider, organised crime, cloud-provider insider, state actor, supplier or maintainer."
  - "Cryptojacking is the most common outcome of a Kubernetes breach, as in Tesla's 2018 exposed console."
  - "Mark where each actor enters on the architecture diagram."
  - "For each actor ask: do they care about us, what do they want, what can they already reach?"
---

## Who are you defending against?

A threat model starts with a **who**. A hobby cluster on a home server and a payments cluster have different adversaries, different data and different losses, so there is no single list of "the" threats. Start by sorting attackers into two groups:

| Group | Who | What to expect |
|---|---|---|
| **Casual** | vandals, curious trespassers, people running scripts or exploit code they found online | automated scans for open dashboards, kubelets, etcd and known CVEs; broad, noisy, low skill |
| **Motivated** | insiders, organised crime, state-backed groups | aimed at you, patient, they adapt, they hide |

A patched, sensibly configured cluster stops most casual attackers. A threat model does not help a cluster that a public exploit and a port scanner can open: **do basic hygiene first** (patching, no public admin interfaces, no default credentials), then model the motivated attackers.

## Seven actors

| Actor | Motivation | Capability | Typical attack on Kubernetes |
|---|---|---|---|
| **Vandal** (script kiddie, trespasser) | curiosity, fame | public tools and exploits, little concealment | scan for exposed API servers, kubelets or dashboards; deface; drop a cryptominer |
| **Motivated individual** (activist, thief) | politics, money, ideology | combines public exploits, may poison open-source packages | steal secrets and environment variables through a malicious dependency, then use them for access or mining |
| **Insider** (employee, contractor) | grievance, profit | knows the system, holds valid access, hides actions | copy data with legitimate rights; leave a "code bomb" or a bad config that breaks things later |
| **Organised crime** | ransom, fraud, mass data theft | funded, can buy tools and exploits, patient | phishing for a `kubeconfig` or cloud key, ransomware on volumes, cryptojacking at scale |
| **Cloud-provider insider** | curiosity, profit | depends on the provider's separation of duties | read or change data in managed stores; mostly a question of provider trust |
| **State actor** | espionage, disruption | many zero-days, supply-chain reach, strong concealment | compromise a vendor or a build system, as in SolarWinds (2020) |
| **Supplier or maintainer** (indirect) | any of the above, or a mistake | writes code that you run | a poisoned image, Helm chart, operator or dependency; covered in the Supply chain section |

Actors can combine: an insider who uses organised-crime methods, or a criminal who buys a stolen token from an insider. Treat the table as a starting list, not a set of boxes.

> **Note:** cryptojacking is the most common outcome of a Kubernetes breach seen in public reports. Attackers want CPU, and a cluster is a lot of CPU. Tesla's cloud account was used for mining in 2018 after a Kubernetes console was found open to the internet without a password. The attack is cheap, so it is aimed at everyone.

## Where each actor enters

Different actors start in different places. Mark these on the architecture diagram from the first module:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 262" role="img" aria-label="Four kinds of attacker mapped to four entry points into a cluster, all leading to a foothold. Vandals and organised crime scan the internet and hit exposed services, the application and open admin interfaces. A supplier or maintainer places poisoned images and packages in the build and image supply chain. An insider or a phished engineer uses valid credentials against the API server. A cloud-provider insider or state actor reaches the control plane or the platform. All four routes end at a foothold: a running container or a valid credential.">
    <defs><marker id="act-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="10" width="200" height="44" rx="8" /><text x="101" y="32">vandal, crime</text></g>
    <g class="node node--call"><rect x="1" y="74" width="200" height="44" rx="8" /><text x="101" y="96">supplier</text></g>
    <g class="node node--call"><rect x="1" y="138" width="200" height="44" rx="8" /><text x="101" y="160">insider, phished dev</text></g>
    <g class="node node--call"><rect x="1" y="202" width="200" height="44" rx="8" /><text x="101" y="224">provider, state</text></g>
    <g class="node node--proc"><rect x="276" y="10" width="220" height="44" rx="8" /><text x="386" y="32">exposed app or port</text></g>
    <g class="node node--proc"><rect x="276" y="74" width="220" height="44" rx="8" /><text x="386" y="96">image, chart, package</text></g>
    <g class="node node--proc"><rect x="276" y="138" width="220" height="44" rx="8" /><text x="386" y="160">valid API credential</text></g>
    <g class="node node--proc"><rect x="276" y="202" width="220" height="44" rx="8" /><text x="386" y="224">control plane, platform</text></g>
    <g class="node node--ok"><rect x="571" y="10" width="188" height="236" rx="8" /><text x="665" y="116">foothold:</text><text x="665" y="140">container or token</text></g>
    <path class="edge" d="M201 32H276" marker-end="url(#act-head)" />
    <path class="edge" d="M201 96H276" marker-end="url(#act-head)" />
    <path class="edge" d="M201 160H276" marker-end="url(#act-head)" />
    <path class="edge" d="M201 224H276" marker-end="url(#act-head)" />
    <path class="edge" d="M496 32H571" marker-end="url(#act-head)" />
    <path class="edge" d="M496 96H571" marker-end="url(#act-head)" />
    <path class="edge" d="M496 160H571" marker-end="url(#act-head)" />
    <path class="edge" d="M496 224H571" marker-end="url(#act-head)" />
  </svg>
  <figcaption>Four ways in, one result: a foothold, from where the attacks in the next modules start</figcaption>
</figure>

## Choosing who to model

You cannot defend equally against everyone. For each actor ask three questions, and write the answers next to the actor:

1. **Do they care about us?** (A mining crew cares about everyone; a state actor cares about a few.)
2. **What do they want from this cluster?** (CPU, data, a pivot into the cloud account, disruption.)
3. **What can they already reach?** (A contractor with `kubectl` is already past the first gate.)

For most teams the working list is: automated internet attackers, a compromised dependency, a stolen credential and a malicious or careless insider. State-level adversaries are worth modelling when you are a target, and even then the first defences are the same, just applied more strictly.

> **Key idea:** an actor is defined by motivation, capability and starting point. Fix the basics that stop casual attackers, then model the motivated ones by asking where each of them starts and what they want.
