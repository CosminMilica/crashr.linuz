---
title: "Rings & enclaves"
order: 7
level: access-control
summary: "How the CPU itself enforces access control: memory protection, privilege rings and exception levels, Intel's and Arm's security extensions, and confidential computing."
topics: ["protection rings", "TrustZone", "SGX", "confidential computing"]
takeaways:
  - "All software access control rests on the CPU: page permission bits (NX, user/supervisor, SMEP/SMAP) and privilege levels."
  - "Crossing between levels is the hard part: the kernel must check and copy caller arguments, or the crossing becomes the bug."
  - "Each new layer (hypervisor, SMM, TrustZone, enclave) adds protection and a privileged place for bugs; SGX fell to side channels."
  - "Arm PAC signs pointers and MTE tags memory, and CHERI makes pointers hardware-checked capabilities."
  - "Confidential computing (SEV-SNP, TDX, CCA) encrypts a whole VM from the host but moves trust to the CPU vendor."
---

## Two problems the hardware must solve

Access control is not only about what users may do. Programs can be buggy or malicious too, so the system must also limit what each program can do.

| Problem | Goal |
|---|---|
| **protection** | stop one process from interfering with another: overwriting its memory, or reading it |
| **confinement** | stop a program from sending data out except through authorized channels |

Commercial operating systems aim at protection. Military systems may also protect **metadata**, such as who else is logged in or which processes are running.

Every operating system mechanism from earlier in this section rests on one hardware feature: a program must not be able to overwrite another program's code or data. That check is wired into the processor's **memory management**. The part of the OS that sets it up and links policy to hardware is the **reference monitor**.

## From segments to pages

| Era | How memory was protected |
|---|---|
| early IBM mainframes | two CPU states. An "authorized" program could set the segment registers; any other was stuck in its segment |
| Multics (1960s) | **rings** of privilege, from ring 0 (most trusted) outwards. Most later CPUs copied the idea |
| Intel 8086/8088 (first PCs) | no protection at all: any program owned the machine |
| Intel 80286, 80386 | protected segments and four rings, then paging and a flat 32-bit address space |
| today | **paging**: every page has permission bits that the MMU checks on each access |

The page bits that matter for security:

| Bit | Effect |
|---|---|
| user / supervisor | user-mode code can't touch kernel pages |
| writable | the page is read-only unless set |
| **NX** (no-execute, XD on Intel, XN on Arm) | the page holds data, not code, so the CPU refuses to run it |
| **SMEP / SMAP** (x86), **PXN / PAN** (Arm) | the kernel itself may not run, or casually read, user pages. This blocks tricks where a kernel bug jumps into attacker-controlled user memory |

How the MMU translates addresses is covered in [CPU hardware]({{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %}).

The hard part is the **crossing** between levels. Less privileged code often needs a service from more privileged code (an app asks a driver for I/O). The CPU offers controlled entry points ("gates", today the `syscall` instruction) so callers can't jump into the middle of the kernel. But the arguments still come from the caller, and the kernel must check and copy them carefully, or the crossing becomes the bug. See [Into the kernel]({{ site.baseurl }}{% link _perf/03-02-into-the-kernel.md %}) for what a mode switch costs.

## Privilege levels today

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="Privilege levels side by side. Intel x86: applications in ring 3, the OS kernel in ring 0, the hypervisor in VMX root mode, firmware in system management mode. Arm normal world: applications at EL0, kernel at EL1, hypervisor at EL2. Arm secure world: trusted apps at S-EL0, a trusted OS at S-EL1, an optional secure hypervisor at S-EL2. The EL3 secure monitor sits below both Arm worlds.">
    <rect class="band" x="0" y="28" width="760" height="46" rx="10" />
    <rect class="band" x="0" y="80" width="760" height="46" rx="10" />
    <rect class="band" x="0" y="132" width="760" height="46" rx="10" />
    <rect class="band" x="0" y="184" width="760" height="46" rx="10" />
    <text class="band-label" x="16" y="51">Apps</text>
    <text class="band-label" x="16" y="103">OS kernel</text>
    <text class="band-label" x="16" y="155">Hypervisor</text>
    <text class="band-label" x="16" y="207">Firmware</text>
    <text class="edge-label" x="245" y="16">Intel x86</text>
    <text class="edge-label" x="450" y="16">Arm normal world</text>
    <text class="edge-label" x="655" y="16">Arm secure world</text>
    <g class="node node--proc"><rect x="150" y="33" width="190" height="36" rx="8" /><text x="245" y="51">ring 3</text></g>
    <g class="node node--proc"><rect x="355" y="33" width="190" height="36" rx="8" /><text x="450" y="51">EL0</text></g>
    <g class="node node--ok"><rect x="560" y="33" width="190" height="36" rx="8" /><text x="655" y="51">S-EL0 trusted apps</text></g>
    <g class="node node--call"><rect x="150" y="85" width="190" height="36" rx="8" /><text x="245" y="103">ring 0</text></g>
    <g class="node node--call"><rect x="355" y="85" width="190" height="36" rx="8" /><text x="450" y="103">EL1</text></g>
    <g class="node node--ok"><rect x="560" y="85" width="190" height="36" rx="8" /><text x="655" y="103">S-EL1 trusted OS</text></g>
    <g class="node node--call"><rect x="150" y="137" width="190" height="36" rx="8" /><text x="245" y="155">VMX root</text></g>
    <g class="node node--call"><rect x="355" y="137" width="190" height="36" rx="8" /><text x="450" y="155">EL2</text></g>
    <g class="node node--muted"><rect x="560" y="137" width="190" height="36" rx="8" /><text x="655" y="155">S-EL2 (optional)</text></g>
    <g class="node node--call"><rect x="150" y="189" width="190" height="36" rx="8" /><text x="245" y="207">SMM</text></g>
    <g class="node node--call"><rect x="355" y="189" width="395" height="36" rx="8" /><text x="552" y="207">EL3 secure monitor</text></g>
  </svg>
  <figcaption>Lower rows are more privileged. TrustZone's secure world sits beside the normal world, not above it</figcaption>
</figure>

**Intel x86.** Of the four rings, only ring 3 (apps) and ring 0 (kernel) are used; rings 1 and 2 sit idle. Below them:

- **VMX root mode** (Intel VT-x, from 2005–2006; AMD-V is similar) runs the hypervisor. Classic x86 broke Popek and Goldberg's 1974 rule that every instruction exposing sensitive CPU state must trap, so early hypervisors needed messy code rewriting. With hardware support, an unmodified guest kernel runs in its own ring 0. See [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}).
- **System management mode** (SMM) runs firmware code invisible to the OS. A bug there beats everything above it.
- Below even that, separate management processors (Intel ME, AMD PSP) run their own firmware, sometimes called "ring −3".

**Arm.** Since Armv8 (2011, 64-bit) the levels are called **exception levels**: EL0 apps, EL1 kernel, EL2 hypervisor, EL3 secure monitor. Arm licenses designs rather than making chips, so cores range from tiny microcontrollers with a simple memory protection unit (MPU) to large phone and server cores with a full MMU.

## Intel's security extensions

| Feature | Since | What it does | What went wrong or changed |
|---|---|---|---|
| **TXT** (Trusted Execution Technology) | 2000s | a "late launch": the CPU measures a hypervisor or kernel into the TPM as it starts, so others can verify what is running | complex and rarely used outside servers and Windows Secure Launch |
| **SGX** (Software Guard Extensions) | 2015 | **enclaves**: code and data in encrypted memory that even the kernel and root can't read | broken repeatedly by side channels (Foreshadow 2018, Plundervolt 2019, ÆPIC Leak 2022 and more). Removed from client Core CPUs from 2021 (11th/12th generation), which broke 4K Blu-ray playback on new PCs; it lives on in Xeon servers |
| **CET** (Control-flow Enforcement Technology) | 2020 CPUs | **shadow stack**: a second, protected copy of return addresses. **IBT**: indirect jumps must land on marked instructions | now used: Windows "hardware-enforced stack protection", Linux kernel IBT (5.18) and user-space shadow stacks (6.6, 2023). AMD supports shadow stacks from Zen 3 |
| **TDX** (Trust Domain Extensions) | 2023 Xeons | confidential VMs | see Confidential computing below |

The book makes a point about SGX that still holds: an enclave hides code from the owner of the machine. Malware inside an enclave is invisible to antivirus, and researchers showed it can still attack its host app (with return-oriented programming, see [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %})). Any honest threat model must include **untrusted enclaves**, not just untrusted hosts.

## Arm's security extensions

| Feature | Arm version | What it does |
|---|---|---|
| **TrustZone** | 2004 | splits the CPU into a normal and a **secure world**. The secure world runs a small trusted OS, the **TEE** (trusted execution environment), for keys, fingerprint matching, payments and DRM. Secure/normal is independent of user/kernel mode |
| **PAC** (pointer authentication) | v8.3, first in Apple's A12 (2018) | signs pointers such as return addresses with a secret key, in their unused top bits. A forged pointer fails the check |
| **BTI** (branch target identification) | v8.5 | indirect branches may only land on marked instructions |
| **MTE** (memory tagging) | v8.5 | every 16 bytes of memory and every pointer carry a 4-bit tag; a mismatch traps. Catches use-after-free and overflows, probabilistically |
| **CCA** (Confidential Compute Architecture) | v9 | adds a **Realm** world for confidential VMs |

Phones were TrustZone's killer app: operators wanted to lock subsidised handsets and regulators wanted tamper-resistant radio software. For years phone makers kept the secure world closed to app developers, and the book raises the same worry as with SGX: opaque trusted apps (DRM, or code mandated by a government) that nobody can audit.

MTE has moved from paper to phones: the Pixel 8 (2023) was the first phone to ship it, Android's Advanced Protection mode can turn it on, and Apple's iPhone 17 (2025) uses an enhanced version, on by default, in its "Memory Integrity Enforcement".

**CHERI**, built by a Cambridge-led team, goes further: pointers become **capabilities** that carry bounds and permissions checked by hardware, so many sandboxes can share one process cheaply. Arm built the **Morello** research prototype (boards from 2022), not a product; CHERI work now continues mostly on RISC-V (for example Microsoft's CHERIoT microcontrollers). The book argues that if operating systems used it thoroughly, most recent zero-day exploits would have failed.

Check what your Linux machine has:

```
$ grep -owE 'nx|smep|smap|ibt|user_shstk|sgx' /proc/cpuinfo | sort -u
ibt
nx
smap
smep
user_shstk
```

On Arm, look for `paca`, `bti` and `mte` in the `Features` line instead.

## Confidential computing

The book's newest item, AMD's 2016 memory encryption, grew into a whole field: protect a **whole VM** from the cloud provider's hypervisor and admins, not just a small enclave.

| Technology | Vendor |
|---|---|
| **SEV-SNP** (Secure Encrypted Virtualization, Secure Nested Paging) | AMD EPYC |
| **TDX** (Trust Domain Extensions) | Intel Xeon |
| **CCA** Realms | Arm v9 |

All three encrypt the guest's memory with keys the hypervisor never sees and offer **remote attestation**: the guest can prove to a remote party which code it runs. Major clouds offer such confidential VMs.

> **Note:** confidential computing moves trust to the CPU vendor; it doesn't remove it. Side channels still apply, and in 2024–2025 researchers broke SEV-SNP and SGX/TDX guarantees with cheap hardware attached to the memory modules or bus (for example BadRAM). Physical attacks are mostly outside these designs' threat models.

> **Key idea:** all software access control rests on the CPU's privilege levels and page permissions. Each new hardware layer (hypervisor, secure world, enclave) adds protection and also a new, more privileged place for bugs and hidden code.
