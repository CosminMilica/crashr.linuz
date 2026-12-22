---
title: "Secure Boot"
order: 6
level: boot
summary: "Why UEFI firmware may refuse your boot loader, and how distributions get past it with a signed shim."
topics: ["secure boot", "shim", "UEFI"]
takeaways:
  - "With secure boot on, UEFI firmware runs a boot loader only if it is signed by a key the firmware trusts."
  - "The chain is firmware, then a signed shim, then signed GRUB, and sometimes a signed kernel."
  - "Major distributions ship signed shim and GRUB, so they boot fine with secure boot on."
  - "Your own boot loader or kernel is unsigned, so secure boot refuses it; suspect it when a custom loader does nothing at power-on."
---

## A chain of signatures

With **secure boot** on, UEFI firmware runs a boot loader only if it is **digitally signed** by a key the firmware trusts. PCs sold with Windows 8 or later ship with it enabled, so an unsigned boot loader simply won't start.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="The UEFI firmware runs the signed shim, the shim runs the signed GRUB, and GRUB runs the kernel, which some distributions also sign. An unsigned boot loader is refused by the firmware.">
    <defs><marker id="sboot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M155 30H223" marker-end="url(#sboot-head)" />
    <path class="edge" d="M355 30H423" marker-end="url(#sboot-head)" />
    <path class="edge" d="M555 30H623" marker-end="url(#sboot-head)" />
    <path class="edge" d="M80 50V120H223" marker-end="url(#sboot-head)" />
    <text class="edge-label" x="189" y="20">checks</text>
    <text class="edge-label" x="389" y="20">checks</text>
    <text class="edge-label" x="589" y="20">checks</text>
    <text class="edge-label" x="150" y="110">refuses</text>
    <g class="node node--muted"><rect x="5" y="10" width="150" height="40" rx="8" /><text x="80" y="30">UEFI firmware</text></g>
    <g class="node node--ok"><rect x="225" y="10" width="130" height="40" rx="8" /><text x="290" y="30">signed shim</text></g>
    <g class="node node--ok"><rect x="425" y="10" width="130" height="40" rx="8" /><text x="490" y="30">signed GRUB</text></g>
    <g class="node node--ok"><rect x="625" y="10" width="130" height="40" rx="8" /><text x="690" y="30">kernel</text></g>
    <g class="node node--call"><rect x="225" y="100" width="190" height="40" rx="8" /><text x="320" y="120">unsigned loader</text></g>
  </svg>
  <figcaption>Each stage verifies the next before running it</figcaption>
</figure>

| Piece | Role |
|---|---|
| **shim** | a small, signed loader that the firmware trusts. It runs GRUB |
| signed GRUB | the UEFI version of GRUB, shipped signed by major distributions |
| signed kernel | required by some distributions, so the whole chain is checked |

Major distributions boot fine with secure boot on: they ship the signed shim and GRUB (as files such as `shimx64.efi` and `grubx64.efi`). Protection against unauthorized boot code matters on machines in untrusted places or under security rules.

## When it gets in the way

Secure boot is a hurdle if you build your own boot loader or kernel, because nothing you build is signed.

| Option | Catch |
|---|---|
| turn secure boot off in the UEFI settings | easy, but a Windows install on the same machine may expect it to stay on |
| use your distribution's signed shim and GRUB | works for normal installs; custom builds still need signing |

> **Note:** if a fresh install or a custom loader "does nothing" at power-on on a modern PC, suspect secure boot first: the firmware refused an unsigned loader.

> **Key idea:** secure boot is a chain of signature checks: firmware, then shim, then GRUB, and sometimes the kernel. Anything unsigned is refused before it runs.
