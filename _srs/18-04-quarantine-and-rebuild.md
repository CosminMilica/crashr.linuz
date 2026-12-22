---
title: "Quarantine & rebuild"
order: 4
level: recovery-aftermath
summary: "Isolating compromised assets without losing them, why rebuilding beats cleaning, and how immutable, code-defined infrastructure turns a rebuild into routine work."
topics: ["quarantine", "network isolation", "rebuild vs clean", "immutable infrastructure"]
takeaways:
  - "Quarantine isolates a compromised asset while keeping its evidence, at the level of file, host, network, cloud or cluster."
  - "A rule allowing only established replies does not cut an open reverse shell; also flush conntrack with `conntrack -F`."
  - "Quarantined assets left online are debt at its worst: tag them, list their IDs and alert if one reappears in production."
  - "Rebuild from a known-good image rather than cleaning, since you will not know every implant."
  - "Machines you can replace, everything in version control and clean golden images make rebuilding routine."
---

## Quarantine

**Quarantine** means isolating a compromised asset so it can do no more harm, while keeping it. Levels, from small to large:

| Scope | Examples |
|---|---|
| file | antivirus moves a binary to a folder nothing can read or run |
| host | disable its switch port, move it to a dead-end VLAN, or turn off its networking |
| network | segment a whole group of machines, or move services away from an affected network |
| cloud | put an instance in a "deny all" security group, revoke its credentials, snapshot its disks |
| cluster | cordon the node, add a deny-all network policy to the namespace (see the Container & Kubernetes Security course) |

Why quarantine instead of switch off or delete? You keep evidence (memory and disk state), and sometimes the asset is too important to lose, such as the only copy of a database. In a design with little implicit trust between machines, quarantine is nearly free, because there is already a boundary around every host. An identity-aware access layer can cut one device off by revoking its credentials, with no network change at all. Flat networks make it hard.

A host quarantine on Linux that leaves only your responder's address open can be a short nftables file. It passed `nft -c` (syntax check) in a throwaway container; load it on the real host only after your own test:

```
table inet quarantine {
  chain in {
    type filter hook input priority -100; policy drop;
    iif lo accept
    ct state established accept
    ip saddr 10.9.0.5 tcp dport 22 accept
  }
  chain out {
    type filter hook output priority -100; policy drop;
    oif lo accept
    ct state established accept
  }
}
```

Load it with `nft -f quarantine.nft`. Because `out` only accepts replies on established connections, a running reverse shell that already holds an open connection is not cut by this alone: also flush the connection tracking table (`conntrack -F`) or drop the established rule.

### The dangerous part is time

Leaving a compromised asset online is debt in its worst form. It happens when the quarantined copy is the only copy, the replacement takes longer than planned, or people simply forget. In the worst case a new colleague "fixes the broken box" by reconnecting it. So:

- mark quarantined assets visibly: a physical sticker, a cloud tag such as `quarantine=incident-42`, a named group in your inventory;
- keep a list of their identifiers (MAC addresses, instance IDs) and alert if one shows up on a production network;
- put "permanently remove or re-image every quarantined asset" on the recovery checklist and in the postmortem.

## Rebuild, don't clean

You find malware on three machines. Delete it and move on, or reinstall? Usually **reinstall from a known-good image**. If the attacker planted more than one implant, you will not know all of them, and a cleaned machine is only as trustworthy as your search. Deleting is tempting when the machine is critical and hard to rebuild. That tells you the real fix is to make rebuilding easy.

For the deepest cases, a reinstall of the operating system may not be enough: firmware, such as UEFI, can hold a rootkit, and then you reflash the firmware or replace the hardware.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="Rebuild flow. A compromised machine is quarantined, then thrown away. A new machine is built from a verified image and code in version control, passes health and integrity checks, and rejoins the fleet. A dashed grey side box shows the evidence kept from the quarantined disk for the investigation.">
    <defs><marker id="rebuild-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H209" marker-end="url(#rebuild-head)" />
    <path class="edge" d="M331 40H409" marker-end="url(#rebuild-head)" />
    <path class="edge" d="M511 40H589" marker-end="url(#rebuild-head)" />
    <path class="edge" d="M271 62V124" marker-end="url(#rebuild-head)" />
    <text class="edge-label" x="170" y="30">isolate</text>
    <text class="edge-label" x="370" y="30">drop</text>
    <text class="edge-label" x="550" y="30">verify</text>
    <text class="edge-label" x="315" y="100">snapshot</text>
    <g class="node node--call"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">hacked</text></g>
    <g class="node node--muted"><rect x="211" y="20" width="120" height="40" rx="8" /><text x="271" y="40">isolated</text></g>
    <g class="node node--proc"><rect x="411" y="20" width="100" height="40" rx="8" /><text x="461" y="40">rebuild</text></g>
    <g class="node node--ok"><rect x="591" y="20" width="100" height="40" rx="8" /><text x="641" y="40">in fleet</text></g>
    <g class="node node--muted"><rect x="161" y="126" width="220" height="40" rx="8" /><text x="271" y="146">evidence store</text></g>
  </svg>
  <figcaption>Keep a copy of the evidence, throw away the machine, and build a fresh one from trusted sources</figcaption>
</figure>

### What makes rebuilding easy

- **Machines you can replace.** Cloud instances, containers and VMs are created from an image and code, so a bad one is deleted and replaced. A device with hardware-verified boot returns to a known state with a restart and reimage.
- **Everything in version control.** If configuration, images and deployment are already code, recovery is "run the pipeline from a trusted commit". If they are not, do the simplest version of it as part of the recovery: put configuration in a repository, keep a standard image, use a tool to deploy. Expect a rough first pass and refine it later; log that as debt.
- **Clean golden images.** Patch the base image at the source, and remove old snapshots that carry the vulnerable software.
- **Rebuild from the source of truth only after you trust it.** The next module covers how to check that.

> **Note:** quarantine first, rebuild second, and take the evidence copy in between. An asset you wiped before the investigation could read it cannot be studied.

> **Key idea:** isolate compromised assets in a way you can see and later close out, then rebuild from known-good images and code instead of trying to clean them; infrastructure that is already code makes this a routine job.
