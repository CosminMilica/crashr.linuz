---
title: "Under the hood"
order: 8
level: boot
summary: "How a PC finds its boot loader with BIOS and MBR or with UEFI and the EFI system partition, and the steps GRUB takes up to the kernel."
topics: ["MBR", "ESP", "/boot/efi"]
takeaways:
  - "A BIOS runs the 441-byte boot code in the MBR, which is too small, so GRUB loads in stages."
  - "The GRUB core usually sits in the gap after the MBR; a GPT disk on BIOS needs a small BIOS boot partition instead."
  - "UEFI reads GPT and FAT itself and runs `.efi` loaders from the ESP, mounted at `/boot/efi`."
  - "New UEFI loaders must be registered in NVRAM boot entries with `efibootmgr`, and a BIOS loader cannot be copied into the ESP."
  - "GRUB's path to the kernel: firmware, core loads, `grub.cfg` from `$prefix`, menu, then the `linux` and `initrd` lines."
---

## Two ways a PC boots

There are two main schemes: the old **BIOS + MBR** and the current **UEFI + ESP**. They differ in where the first boot code lives:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 236" role="img" aria-label="BIOS and MBR: the BIOS runs the code in the first sector of the disk, which loads the GRUB core from the gap after the MBR, which reads /boot/grub with grub.cfg and the modules. UEFI and GPT: the UEFI firmware runs grubx64.efi as a file from the EFI system partition, a VFAT filesystem mounted on /boot/efi, and GRUB then reads /boot/grub.">
    <defs><marker id="hood-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="100" rx="10" />
    <rect class="band" x="0" y="126" width="760" height="100" rx="10" />
    <text class="band-label" x="16" y="46">BIOS + MBR</text>
    <text class="band-label" x="16" y="162">UEFI + GPT</text>
    <path class="edge" d="M200 46H238" marker-end="url(#hood-head)" />
    <path class="edge" d="M380 46H418" marker-end="url(#hood-head)" />
    <path class="edge" d="M560 46H598" marker-end="url(#hood-head)" />
    <path class="edge" d="M200 162H238" marker-end="url(#hood-head)" />
    <path class="edge" d="M560 162H598" marker-end="url(#hood-head)" />
    <g class="node node--muted"><rect x="120" y="26" width="80" height="40" rx="8" /><text x="160" y="46">BIOS</text></g>
    <g class="node node--proc"><rect x="240" y="26" width="140" height="40" rx="8" /><text x="310" y="46">MBR code</text></g>
    <g class="node node--proc"><rect x="420" y="26" width="140" height="40" rx="8" /><text x="490" y="46">GRUB core</text></g>
    <g class="node node--ok"><rect x="600" y="26" width="140" height="40" rx="8" /><text x="670" y="46">/boot/grub</text></g>
    <text class="edge-label" x="310" y="88">first 512 bytes</text>
    <text class="edge-label" x="490" y="88">gap after MBR</text>
    <text class="edge-label" x="670" y="88">grub.cfg, modules</text>
    <g class="node node--muted"><rect x="120" y="142" width="80" height="40" rx="8" /><text x="160" y="162">UEFI</text></g>
    <g class="node node--proc"><rect x="240" y="142" width="320" height="40" rx="8" /><text x="400" y="162">ESP: EFI/ubuntu/grubx64.efi</text></g>
    <g class="node node--ok"><rect x="600" y="142" width="140" height="40" rx="8" /><text x="670" y="162">/boot/grub</text></g>
    <text class="edge-label" x="400" y="204">a file on a VFAT partition</text>
    <text class="edge-label" x="670" y="204">grub.cfg, modules</text>
  </svg>
  <figcaption>BIOS runs raw code from fixed disk sectors; UEFI runs a file</figcaption>
</figure>

## BIOS + MBR

- After its power-on self-test (**POST**), the BIOS loads the first sector of the disk, the **MBR**, and runs the boot code in it.
- That code area is only **441 bytes**, far too small for a boot loader. So the boot loader comes in **stages**: the MBR code (GRUB's `boot.img`) only knows where the next piece is and loads it.
- The bigger piece, the GRUB **core**, usually sits in the unused gap between the MBR and the first partition. Nothing protects that gap, but nearly everyone does it.

> **Note:** a GPT disk booted by a BIOS has no free gap, because the GPT data sits right after the MBR. The workaround is a tiny **BIOS boot partition** (a special type UUID) to hold the GRUB core. It is rare: GPT normally goes with UEFI.

## UEFI + ESP

UEFI replaced the BIOS and is now the norm. Its firmware can read partition tables (GPT is part of the standard) and FAT filesystems, and even has a shell. Booting is simpler to understand:

| Piece | What it is |
|---|---|
| **ESP** (EFI system partition) | a small VFAT partition, mounted at `/boot/efi` in Linux |
| `/boot/efi/EFI/` | one directory per boot loader: `ubuntu`, `microsoft`, `grub`, ... |
| `*.efi` files | the boot loaders, e.g. `grubx64.efi` and `shimx64.efi` |
| NVRAM boot entries | the firmware's list of loaders; new loaders must be registered (`efibootmgr`) |

> **Note:** a BIOS boot loader can't just be copied into the ESP: UEFI needs a loader written for UEFI, such as the UEFI build of GRUB. The ESP is also not a BIOS boot partition, and a system has one or the other.

## How GRUB gets to the kernel

1. The firmware initializes the hardware and looks for boot code on its boot devices, in order.
2. It runs that code: GRUB begins (the MBR stub, or `grubx64.efi` from the ESP, maybe behind a shim).
3. The GRUB **core** loads and sets itself up. Now it can read disks and filesystems.
4. GRUB finds its boot partition and loads `grub.cfg` from `$prefix`.
5. It shows the menu, giving you a chance to change the configuration.
6. After the timeout or your choice, it runs the entry's commands, loading more modules as needed.
7. It loads the kernel from the `linux` line (and usually the initramfs from `initrd`) and boots it.

Steps 2 and 3 are the messy ones, because the core can live in different places:

| Where the core is | How it is reached |
|---|---|
| the gap after the MBR | the 512-byte MBR stub loads it |
| a regular partition | the MBR stub loads it from there |
| a BIOS boot partition | the MBR stub loads it from there |
| the ESP | the firmware runs it directly as a file |

> **Key idea:** with a BIOS, the first boot code is a few hundred bytes in the MBR that load GRUB in stages. With UEFI, the firmware runs GRUB as a normal `.efi` file from the EFI system partition.
