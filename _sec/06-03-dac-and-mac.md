---
title: "DAC & MAC"
order: 3
level: access-control
summary: "Discretionary control, where owners and root decide, versus mandatory control, where a policy set by someone else decides; trusted boot, and the Linux MAC toolkit."
topics: ["DAC", "MAC", "TPM", "SELinux"]
takeaways:
  - "In DAC each owner decides who may use their files and root can override; in MAC a central policy binds everyone, including root."
  - "The TPM measures each boot stage into PCRs, and a key sealed to those values is released only if the expected software booted."
  - "Trusted boot moves real control from the owner to the OS vendor, protecting you from malware and limiting what you may run."
  - "Linux Security Modules hook in after normal checks: SELinux uses labels and types, AppArmor uses per-program profiles."
  - "Running setenforce 0 because an app broke removes the protection everywhere, usually for good."
---

## Who is the boss?

In the early days, whoever sat at a computer controlled all of it: load any software, read any memory, change anything. **Discretionary access control** (DAC) grew from that: you start as the administrator, then create less-privileged accounts for less-trusted work, and each owner decides who else may use their files.

**Mandatory access control** (MAC) takes that discretion away. A policy set by someone else applies to everyone, including the owner and the administrator.

| | DAC | MAC |
|---|---|---|
| Who sets the rules | each resource's owner, with root above everyone | a central authority: a government, the organisation, the OS vendor |
| Can root override it? | yes | only by changing the policy, which may itself be locked |
| Main job | keep users apart | stop data flowing where policy forbids; stop malware or insiders tampering with the system |
| Examples | Unix modes, Windows DACLs | multilevel security, SELinux, AppArmor, Windows integrity levels, phone app sandboxes, DRM |

## Where MAC came from

| Driver | Goal |
|---|---|
| US military, from the 1970s | **multilevel security** (MLS): a Top Secret file must never reach a user cleared only for Secret, whatever any user or even the administrator does. The book returns to this in a later chapter |
| safety engineering, from the 1980s | **safety integrity levels**: a more dependable system must never rely on a less dependable one |
| the music and film industries, 1990s | **DRM**: stop a subscriber sharing with a non-subscriber, which is the same shape as stopping a Top Secret user sharing with a Secret one |
| the military again | the protection mechanism itself must be **tamper-resistant**, or the policy means nothing |

In the early 2000s these strands met in the PC. Microsoft and Intel, partly to support DRM, set up what is now the **Trusted Computing Group**, and put a **Trusted Platform Module** (TPM) on the motherboard: a smartcard-like chip that records what was booted and guards keys.

## Trusted boot

The TPM supports **measured boot**: each stage hashes the next one before running it and records the hash in the TPM's registers (PCRs). A key can be **sealed** to those values, so the TPM releases it only if the machine booted exactly the expected software.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 182" role="img" aria-label="Firmware loads the boot loader, which loads the OS kernel. Each stage's hash is recorded in the TPM. The TPM releases the disk encryption key only if the recorded hashes match the values the key was sealed to.">
    <defs><marker id="dacmac-boot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 30H188" marker-end="url(#dacmac-boot-head)" />
    <path class="edge" d="M340 30H398" marker-end="url(#dacmac-boot-head)" />
    <path class="edge" d="M66 50V108" marker-end="url(#dacmac-boot-head)" />
    <path class="edge" d="M265 50V108" marker-end="url(#dacmac-boot-head)" />
    <path class="edge" d="M470 50V108" marker-end="url(#dacmac-boot-head)" />
    <path class="edge" d="M540 130H598" marker-end="url(#dacmac-boot-head)" />
    <text class="edge-label" x="160" y="20">loads</text>
    <text class="edge-label" x="369" y="20">loads</text>
    <text class="edge-label" x="88" y="84">hash</text>
    <text class="edge-label" x="287" y="84">hash</text>
    <text class="edge-label" x="492" y="84">hash</text>
    <text class="edge-label" x="569" y="172">if PCRs match</text>
    <g class="node node--proc"><rect x="1" y="10" width="130" height="40" rx="8" /><text x="66" y="30">firmware</text></g>
    <g class="node node--proc"><rect x="190" y="10" width="150" height="40" rx="8" /><text x="265" y="30">boot loader</text></g>
    <g class="node node--proc"><rect x="400" y="10" width="140" height="40" rx="8" /><text x="470" y="30">OS kernel</text></g>
    <g class="node node--call"><rect x="1" y="110" width="539" height="40" rx="8" /><text x="270" y="130">TPM: hashes of everything loaded</text></g>
    <g class="node node--ok"><rect x="600" y="110" width="158" height="40" rx="8" /><text x="679" y="130">disk key</text></g>
  </svg>
  <figcaption>Change any stage, and the hashes change and the sealed key stays locked</figcaption>
</figure>

Windows Vista (2006) used this against persistent malware and for BitLocker disk encryption; other vendors adopted the TPM design, and Windows 11 (2021) requires a TPM 2.0. On Linux you can seal a LUKS disk key to the TPM with `systemd-cryptenroll --tpm2-device=auto`, and [Secure Boot]({{ site.baseurl }}{% link _modules/05-06-secure-boot.md %}) adds a chain of signatures on top. The hardware side comes back later in this section.

The book's point is about power: with trusted boot, the real supervisor of your machine is no longer you, the owner, but the operating system vendor, and the main purpose of such hardware, open or closed, is to lock a device to particular software. That protects you from malware and also limits what you may run.

## MAC on Linux today

Linux has a **Linux Security Modules** (LSM) framework: hooks in the kernel that run after the normal permission checks. Any module can say no; none can say yes to something DAC refused.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="A process makes a system call. First the DAC check, where the owner decides through mode bits and ACLs. If it allows, the MAC check through LSM hooks, where policy decides. If that also allows, the process reaches the object. Either check can deny the request.">
    <defs><marker id="dacmac-lsm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 38H178" marker-end="url(#dacmac-lsm-head)" />
    <path class="edge" d="M350 38H408" marker-end="url(#dacmac-lsm-head)" />
    <path class="edge" d="M580 38H638" marker-end="url(#dacmac-lsm-head)" />
    <path class="edge" d="M265 66L340 108" marker-end="url(#dacmac-lsm-head)" />
    <path class="edge" d="M495 66L460 108" marker-end="url(#dacmac-lsm-head)" />
    <text class="edge-label" x="140" y="28">syscall</text>
    <text class="edge-label" x="379" y="28">allow</text>
    <text class="edge-label" x="609" y="28">allow</text>
    <text class="edge-label" x="282" y="100">deny</text>
    <text class="edge-label" x="508" y="100">deny</text>
    <g class="node node--proc"><rect x="1" y="18" width="100" height="40" rx="8" /><text x="51" y="38">process</text></g>
    <g class="node node--proc"><rect x="180" y="10" width="170" height="56" rx="8" /><text x="265" y="28">DAC</text><text x="265" y="50">owner decides</text></g>
    <g class="node node--call"><rect x="410" y="10" width="170" height="56" rx="8" /><text x="495" y="28">MAC (LSM)</text><text x="495" y="50">policy decides</text></g>
    <g class="node node--ok"><rect x="640" y="18" width="118" height="40" rx="8" /><text x="699" y="38">object</text></g>
    <g class="node node--muted"><rect x="300" y="110" width="200" height="40" rx="8" /><text x="400" y="130">denied</text></g>
  </svg>
  <figcaption>MAC is a second, independent no: it can only take rights away</figcaption>
</figure>

| Module | Model | Typical home |
|---|---|---|
| **SELinux** | a label on every process and object, and a policy of which types may touch which (type enforcement); very fine-grained, complex | Fedora, RHEL, Android |
| **AppArmor** | per-program profiles listing allowed paths and capabilities; simpler to write | Ubuntu, Debian |
| **Smack** | simple labels | embedded systems |
| **Landlock** (Linux 5.13+) | an unprivileged process restricts its own file access, and since 6.7 some network access | programs sandboxing themselves |
| **BPF LSM** (Linux 5.7+) | policy written as BPF programs | custom security tooling |

```
$ getenforce                 # SELinux: Enforcing, Permissive or Disabled
$ ls -Z /etc/shadow          # the SELinux label of a file
$ sudo aa-status             # AppArmor: loaded profiles and confined processes
```

| Typical failure | Why it hurts |
|---|---|
| `setenforce 0` or disabling AppArmor "because the app broke" | the protection is gone everywhere, usually for good |
| broad or "unconfined" policies | the label exists, the restriction doesn't |
| root can load a new policy | on a general-purpose server, MAC mostly contains compromised **services**; it is strongest where the vendor, not the local admin, controls the policy, as on phones |

> **Key idea:** DAC lets owners and root decide; MAC adds a policy that even root cannot quietly override. Trusted boot makes the system tamper-resistant by tying keys to what was loaded, which also moves real control from the owner to the vendor.
