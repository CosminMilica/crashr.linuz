---
title: "Hardware trust"
order: 3
level: host-and-ops
summary: "Software security is defeated by software. Secure boot, measured boot, the TPM, remote attestation and verified root file systems let a node prove what it runs before it gets workloads."
topics: ["TPM", "measured boot", "attestation", "dm-verity"]
takeaways:
  - "A root attacker can fool software checks, so anchor trust in hardware the attacker cannot rewrite."
  - "Secure boot refuses unsigned code; measured boot records what ran; use both, one as gate and one as evidence."
  - "A TPM PCR can only be extended, so its value summarises the whole ordered boot history."
  - "In remote attestation a verifier sends a nonce and the TPM returns a signed quote; only passing nodes join the pool."
  - "dm-verity, IMA and TPM-bound disk encryption extend trust into the OS; attestation does nothing against bugs after boot."
---

## Why hardware

If an attacker gets root on a node, they can change the kernel, the runtime and the agent that reports the node's state, and a software check run by that agent will say "all good". NIST's answer is to anchor trust in something the attacker cannot rewrite: hardware. "Trusted" here means the machine behaves as expected: its software inventory and configuration are the known ones and nobody has tampered with them. The idea is not specific to containers, but orchestrators can use the result to decide where workloads may run.

The Linux course explains how UEFI secure boot works: [Secure Boot]({{ site.baseurl }}{% link _modules/05-06-secure-boot.md %}). The Security Engineering course covers the chips themselves, from smartcards to HSMs: [Guarding keys]({{ site.baseurl }}{% link _sec/18-01-guarding-keys.md %}) and [Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}). This module only shows how they apply to a container host.

## Secure boot versus measured boot

| | **Secure boot** | **Measured boot** |
|---|---|---|
| Question | "is this code signed by someone I trust?" | "what exactly ran?" |
| Action | refuse to run unsigned or revoked code | record a hash of each stage, run it anyway |
| Result | the machine boots or stops | a log plus hashes in the TPM, for a verifier to judge |
| Catches | a replaced boot loader or kernel | any change, including a signed but unexpected component or config |

You want both: secure boot as a gate, measured boot as evidence.

## The chain of trust

A **TPM** (Trusted Platform Module, today version 2.0) is a small chip, or a firmware or virtual version of one, with **PCRs** (platform configuration registers). A PCR cannot be set, only **extended**: `new = hash(old || measurement)`. So its final value summarises the whole ordered history of what was measured; no software can roll it back without a reboot.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="Boot chain. Firmware measures the boot loader, the boot loader measures the kernel and its configuration, the kernel measures files it loads through the integrity measurement architecture, and the container runtime and images can be checked the same way. Each measurement is extended into a TPM register. A remote verifier asks the TPM for a signed quote and compares it with known-good values before the cluster schedules work on the node.">
    <defs><marker id="hw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="14" width="136" height="44" rx="8" /><text x="69" y="36">firmware</text></g>
    <g class="node node--proc"><rect x="167" y="14" width="136" height="44" rx="8" /><text x="235" y="36">boot loader</text></g>
    <g class="node node--call"><rect x="333" y="14" width="136" height="44" rx="8" /><text x="401" y="36">kernel</text></g>
    <g class="node node--proc"><rect x="499" y="14" width="126" height="44" rx="8" /><text x="562" y="36">runtime</text></g>
    <g class="node node--proc"><rect x="655" y="14" width="104" height="44" rx="8" /><text x="707" y="36">images</text></g>
    <path class="edge" d="M137 36H167" marker-end="url(#hw-head)" />
    <path class="edge" d="M303 36H333" marker-end="url(#hw-head)" />
    <path class="edge" d="M469 36H499" marker-end="url(#hw-head)" />
    <path class="edge" d="M625 36H655" marker-end="url(#hw-head)" />
    <text class="edge-label" x="321" y="98">each stage measures the next, then hands over</text>
    <path class="edge" d="M321 112V138" marker-end="url(#hw-head)" />
    <g class="node node--ok"><rect x="161" y="140" width="320" height="44" rx="8" /><text x="321" y="162">TPM: PCRs extended</text></g>
    <path class="edge" d="M481 162H560" marker-end="url(#hw-head)" />
    <text class="edge-label" x="520" y="148">quote</text>
    <g class="node node--ok"><rect x="562" y="140" width="197" height="44" rx="8" /><text x="660" y="162">verifier</text></g>
    <text class="edge-label" x="660" y="208">trusted? schedule</text>
  </svg>
  <figcaption>The node reports what it measured; a separate verifier, not the node itself, decides if it is trusted</figcaption>
</figure>

**Remote attestation** is the last step. A verifier sends a fresh random value (a nonce); the TPM returns a **quote**, the PCR values signed by a key that never leaves the chip. The verifier compares the values and the event log with known-good ones. Only nodes that pass join the pool, receive secrets, or get sensitive workloads. Open-source projects such as **Keylime** implement this loop for fleets.

## Extending trust into the OS and containers

NIST says the chain should reach the runtime and the images. In practice it stops at several points:

| Mechanism | What it protects |
|---|---|
| **dm-verity** | the root file system is checked block by block against a signed hash tree, so a changed system file is an I/O error; used by Bottlerocket and other image-based OSes |
| **Unified kernel images and signed initrd** | kernel, command line and initrd are one signed, measured blob, so the kernel command line cannot be quietly changed |
| **IMA** (Integrity Measurement Architecture, in the Linux kernel) | measures, and can enforce signatures for, files executed or opened, including in containers |
| **Image signatures** | verified by the runtime or an admission controller at pull time; this is software trust (see the Images & registries and Supply chain sections), not hardware |
| **Disk encryption bound to the TPM** | the key is only released when the measured state matches, so a stolen disk is useless |

## The cloud and confidential computing

- Most clouds give you a **virtual TPM** and verified boot: Google Shielded VMs, AWS NitroTPM, Azure Trusted Launch. You trust the hypervisor to implement it, so the attestation proves the guest started clean, not that the cloud is honest. NIST notes the same gap: if a provider does not expose the feature, cover hardware trust in the contract.
- **Confidential computing** goes further: with AMD SEV-SNP or Intel TDX the VM's memory is encrypted and the hardware can attest to a remote party that the VM is genuine, protecting data from the cloud operator. **Confidential Containers** applies the same idea to pods; see the Runtimes & sandboxes section.

> **Note:** attestation shows a node booted and stayed in a known state; it does nothing against a bug in the kernel or the app after boot. It is a gate in front of the pool, not a replacement for patching and runtime detection.

## What to do

1. Turn on secure boot and a TPM (or vTPM) on every node image.
2. Prefer an OS with a verified, read-only root; it gives you integrity without extra work.
3. If you handle high-value secrets, attest nodes before they join, and bind secrets to attested identity.
4. Do not put workloads and secrets on nodes that cannot prove their state.

> **Key idea:** secure boot blocks unsigned code, measured boot with a TPM records what actually ran, and a remote verifier uses that evidence, plus a verified root file system, to decide which nodes may hold your workloads.
