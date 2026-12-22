---
title: "Scenarios & life cycle"
order: 6
level: host-and-ops
summary: "Three attack flows from NIST (a vulnerable app, a runtime exploit, a poisoned image) with the defences that break each one, and the five phases of a container programme from planning to disposal."
topics: ["attack flow", "defence in depth", "life cycle", "disposal"]
takeaways:
  - "Attack flows show where each control cuts the attacker; NIST gives three scenarios."
  - "Scenario 1, a vulnerable app: scan before deploy, then network policy, eBPF monitoring, read-only root and no shell after."
  - "Scenario 2, a runtime exploit: MAC confinement, segmentation by sensitivity, and refusing to schedule onto vulnerable runtimes."
  - "Scenario 3, a poisoned image: provenance, content scans, least privilege at runtime, and a baseline of normal behaviour."
  - "Plan across the life cycle, including disposal: revoke credentials, purge images, keep logs and wipe disks."
---

## Why walk through scenarios

Countermeasure lists are easy to nod at and hard to prioritise. An **attack flow** shows where each control interrupts the attacker. NIST SP 800-190 gives three scenarios; each flow below shows the attacker's path (amber) and the controls that cut it (teal).

## Scenario 1: a vulnerable app in an image

The most common case. The application inside a container has a flaw (a web framework bug, a deserialisation issue). The attacker uses it, looks around, and turns the container into a base for more attacks: a file dropper, a command-and-control relay or a stepping stone.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 182" role="img" aria-label="Scenario 1. Attack path: a vulnerable app in a container is exploited remotely, the attacker maps the network, then drops tools and opens command and control. Defences: an image scan gate stops the vulnerable image from being deployed, network filtering detects the mapping, and process monitoring detects the new tools and processes.">
    <defs><marker id="sc1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="14" width="170" height="44" rx="8" /><text x="86" y="36">vulnerable app</text></g>
    <g class="node node--call"><rect x="196" y="14" width="170" height="44" rx="8" /><text x="281" y="36">exploit it</text></g>
    <g class="node node--call"><rect x="391" y="14" width="170" height="44" rx="8" /><text x="476" y="36">map network</text></g>
    <g class="node node--call"><rect x="586" y="14" width="172" height="44" rx="8" /><text x="672" y="36">drop tools, C2</text></g>
    <path class="edge" d="M171 36H196" marker-end="url(#sc1-head)" />
    <path class="edge" d="M366 36H391" marker-end="url(#sc1-head)" />
    <path class="edge" d="M561 36H586" marker-end="url(#sc1-head)" />
    <g class="node node--ok"><rect x="1" y="114" width="170" height="44" rx="8" /><text x="86" y="136">scan + gate</text></g>
    <g class="node node--ok"><rect x="391" y="114" width="170" height="44" rx="8" /><text x="476" y="136">net filtering</text></g>
    <g class="node node--ok"><rect x="586" y="114" width="172" height="44" rx="8" /><text x="672" y="136">proc monitoring</text></g>
    <path class="edge" d="M86 114V58" stroke-dasharray="6 5" marker-end="url(#sc1-head)" />
    <path class="edge" d="M476 114V58" stroke-dasharray="6 5" marker-end="url(#sc1-head)" />
    <path class="edge" d="M672 114V58" stroke-dasharray="6 5" marker-end="url(#sc1-head)" />
    <text class="edge-label" x="130" y="92">blocks</text>
    <text class="edge-label" x="520" y="92">detects</text>
    <text class="edge-label" x="716" y="92">detects</text>
  </svg>
  <figcaption>No single control is enough: the gate misses the zero-day, so the next two layers have to see the follow-up</figcaption>
</figure>

| Layer | Control | Where it is taught |
|---|---|---|
| before deploy | scan images and refuse builds above your severity limit | Images & registries section |
| after exploit | per-container network policy, alerts on odd connections | Network & multitenancy section; [Auditing & detection]({{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}) |
| after exploit | process and file monitoring (eBPF tools), read-only root, no shell in the image | Auditing & detection; Running containers section |

## Scenario 2: the runtime is exploited; scenario 3: a poisoned image

Scenario 2 is rare but serious: a bug in the container runtime lets a container take over the runtime and so every container on the host, and the host itself. Scenario 3 is the supply-chain version: an attacker publishes a look-alike or tampered image that a victim pulls from a public source (for instance by targeting a project's community forum), and it carries malware, miners or a backdoor.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 186" role="img" aria-label="Two attack flows. Scenario 2: a runtime vulnerability lets a container escape to the host and reach every neighbour; it is contained by mandatory access control and by segmentation of workloads by sensitivity. Scenario 3: a poisoned image is pulled by tag and runs with the container's rights; it is contained by signature checks, trusted-registry admission and runtime limits.">
    <defs><marker id="sc2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="14">scenario 2: runtime exploit</text>
    <g class="node node--call"><rect x="1" y="26" width="160" height="44" rx="8" /><text x="81" y="48">runtime CVE</text></g>
    <g class="node node--call"><rect x="201" y="26" width="160" height="44" rx="8" /><text x="281" y="48">escape to host</text></g>
    <g class="node node--call"><rect x="401" y="26" width="160" height="44" rx="8" /><text x="481" y="48">all neighbours</text></g>
    <g class="node node--ok"><rect x="601" y="26" width="158" height="44" rx="8" /><text x="680" y="48">MAC, segment</text></g>
    <path class="edge" d="M161 48H201" marker-end="url(#sc2-head)" />
    <path class="edge" d="M361 48H401" marker-end="url(#sc2-head)" />
    <path class="edge" d="M561 48H601" stroke-dasharray="6 5" marker-end="url(#sc2-head)" />
    <text class="edge-label" x="380" y="108">scenario 3: poisoned image</text>
    <g class="node node--call"><rect x="1" y="120" width="160" height="44" rx="8" /><text x="81" y="142">poisoned image</text></g>
    <g class="node node--call"><rect x="201" y="120" width="160" height="44" rx="8" /><text x="281" y="142">pulled by tag</text></g>
    <g class="node node--call"><rect x="401" y="120" width="160" height="44" rx="8" /><text x="481" y="142">runs with rights</text></g>
    <g class="node node--ok"><rect x="601" y="120" width="158" height="44" rx="8" /><text x="680" y="142">verify + limit</text></g>
    <path class="edge" d="M161 142H201" marker-end="url(#sc2-head)" />
    <path class="edge" d="M361 142H401" marker-end="url(#sc2-head)" />
    <path class="edge" d="M561 142H601" stroke-dasharray="6 5" marker-end="url(#sc2-head)" />
</svg>
  <figcaption>The teal box does not stop step 1; it stops step 2 or 3 from becoming a disaster</figcaption>
</figure>

**Scenario 2 defences:**

1. Mandatory access control (SELinux, AppArmor) confines process and file activity even if the runtime is subverted: see the Linux isolation section.
2. **Segmentation by sensitivity**: a compromised runtime on web-app hosts cannot reach the hosts that run financial workloads ([Container hosts]({{ site.baseurl }}{% link _ctr/06-01-container-hosts.md %})).
3. A tool that reports the runtime version on every node and **refuses to schedule onto vulnerable runtimes**; plus fast runtime updates ([Updating]({{ site.baseurl }}{% link _ctr/06-02-updating.md %})).

**Scenario 3 defences** (NIST lists nine; they group into four):

1. **Provenance**: only signed, vetted images may enter your registry, and only from it may images run (digests, signature checks).
2. **Content**: automatic scans for vulnerabilities and malware, with a severity limit that blocks deployment.
3. **Containment**: least privilege at runtime (no extra capabilities, no root, limited egress, resource limits), so a poisoned image can do little.
4. **Visibility**: a baseline of the container's normal processes, network calls and file changes, so malware that slips in shows up as a deviation.

## The life cycle

NIST points out that container planning is much like planning for virtualisation (SP 800-125) and lists only the container-specific additions per phase.

| Phase | What is container-specific |
|---|---|
| **Initiation** | update policies that containers change: incident response (forensics) and vulnerability management; prepare people, since build, patch and release habits change; train developers and operators |
| **Planning & design** | forensics first: layered file systems hide files from simple host inspection, overlay networks need tools that can unpack the encapsulation, and the process tree has the runtime as parent. Immutable images help: the image shows what "normal" was |
| **Implementation** | test the prototype, including isolation (a container sees only what it should); expect containers to give less introspection than VMs, so evaluate container-aware security tools; start with a few apps and grow |
| **Operations & maintenance** | keep updating images and redeploying; patch hosts and orchestrators; send container events to the SIEM; adapt incident response (who owns a container, how to shut down hundreds of one image) |
| **Disposal** | what data to extract before deletion, how to destroy images and keys, how to revoke credentials a container held, and how to dispose of the storage and media behind the platform |

Disposal gets ignored most often. Containers are deleted automatically, so check: are logs and audit data kept long enough? Are service credentials and certificates issued to the workload revoked? Are old images purged from registries and nodes? Is the node's disk wiped or crypto-erased when it is decommissioned?

> **Key idea:** most container attacks start inside an app or an image and become serious only when a runtime bug or a loose configuration lets them spread, so layer controls across the whole life cycle, from policy and planning to disposal, so that every step in an attack flow meets a different defence.
