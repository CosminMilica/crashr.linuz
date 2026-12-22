---
title: "Disk encryption"
order: 1
level: crypto-engineering
summary: "Six crypto platforms that bigger systems stand on, starting with the simplest: full-disk encryption, how it works, how it keeps getting broken, and who holds the recovery key."
topics: ["full-disk encryption", "XTS", "TPM", "cold boot"]
takeaways:
  - "A random disk key encrypts the data (XTS-AES) and your password only unwraps it, so changing it does not re-encrypt the disk."
  - "FDE protects a lost device, not a running one; stop offline guessing with a TPM that limits tries or a slow memory-hard KDF."
  - "Attacks hit the edges: cold boot, factory-reset leftovers, untrustworthy self-encrypting drives, TPM bus sniffing, old boot code."
  - "A pre-boot PIN stops the TPM releasing the key without the user; phones now use per-file keys tied to the passcode."
  - "Ask who holds the recovery key: one escrowed in a vendor cloud can be handed over under legal compulsion."
---

## Crypto as a platform

Cryptography is often used to build one trustworthy component that a larger design can lean on. Such designs come from three worlds:

| World | Philosophy | Where the course covers it |
|---|---|---|
| government | keep the trusted computing base tiny: data diodes, multilevel encryptors | [Guards & diodes]({{ site.baseurl }}{% link _sec/09-05-guards-and-diodes.md %}) |
| banking | smartcards authenticate customers, HSMs guard PINs and keys | [PINs and HSMs]({{ site.baseurl }}{% link _sec/12-05-pins-and-hsms.md %}) |
| crypto research of the 1980s and 1990s | solve social problems with maths: anonymous communication against state surveillance, censorship-resistant publishing, untraceable cash, rig-proof elections | this section |

In all three, real life turned out messier than the designers hoped. A crypto component rarely just shrinks the attack surface: it gets tangled up with policy, compliance and liability.

This section looks at six platforms, in rising order of complexity:

| Platform | What it gives you |
|---|---|
| **full-disk encryption** | a stolen device yields hardware, not data |
| **Signal** | secure messaging that survives phone compromise |
| **Tor** | hides who you talk to and which sites you visit |
| **HSMs** | a trusted box for payment keys since the 1980s |
| **enclaves** | the CPU vendors' attempt at a general-purpose trusted platform (later in this section) |
| **blockchains** | a ledger kept by mutually mistrustful parties (later in this section) |

All but HSMs are also used by criminals. The book draws a striking contrast: the best efforts of the largest technology firms to build trusted computers (enclaves) produced flawed products, while the gangsters' trusted computer (Bitcoin) has kept working despite huge rewards for breaking it, at least so far.

## How full-disk encryption works

**Full-disk encryption** (FDE) encrypts data as it is written to disk and decrypts it as it is read back. The key depends on an unlock step at boot, such as a password, and is forgotten when the machine powers off (or hibernates, if set up well). A doctor who leaves a laptop on a train loses the hardware, not the medical records.

Under the hood, a random **disk key** encrypts the data, and the unlock step only unwraps that key. Changing the password re-wraps the disk key; it doesn't re-encrypt the disk. Sectors are encrypted with **XTS-AES**, a mode built for disks: each block is tweaked by its sector number, and the ciphertext stays the same size as the plaintext (see [Modes of operation]({{ site.baseurl }}{% link _sec/05-04-cipher-modes.md %})). With AES instructions in the CPU, BitLocker, FileVault and Linux dm-crypt cost only a few percent of performance.

FDE has become a compliance requirement in many industries. Under the GDPR, losing a device whose data is unintelligible to the finder normally doesn't require you to notify the people affected.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 164" role="img" aria-label="Unlocking an encrypted disk: a password or PIN goes to a TPM or a slow key derivation function, which releases the disk key into RAM, and XTS-AES then encrypts each sector. Each step has its own attack: offline guessing of a weak password, sniffing the key on the bus from a discrete TPM, cold boot or DMA reading the key from RAM, and changing encrypted blocks without detection.">
    <defs><marker id="fde-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 32H195" marker-end="url(#fde-head)" />
    <path class="edge" d="M367 32H391" marker-end="url(#fde-head)" />
    <path class="edge" d="M563 32H587" marker-end="url(#fde-head)" />
    <path class="edge" d="M86 100V58" stroke-dasharray="6 5" marker-end="url(#fde-head)" />
    <path class="edge" d="M282 100V58" stroke-dasharray="6 5" marker-end="url(#fde-head)" />
    <path class="edge" d="M478 100V58" stroke-dasharray="6 5" marker-end="url(#fde-head)" />
    <path class="edge" d="M674 100V58" stroke-dasharray="6 5" marker-end="url(#fde-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="170" height="44" rx="8" /><text x="86" y="32">password, PIN</text></g>
    <g class="node node--proc"><rect x="197" y="10" width="170" height="44" rx="8" /><text x="282" y="32">TPM or slow KDF</text></g>
    <g class="node node--proc"><rect x="393" y="10" width="170" height="44" rx="8" /><text x="478" y="32">disk key in RAM</text></g>
    <g class="node node--ok"><rect x="589" y="10" width="170" height="44" rx="8" /><text x="674" y="32">XTS-AES sectors</text></g>
    <g class="node node--call"><rect x="1" y="102" width="170" height="56" rx="8" /><text x="86" y="120">guess weak</text><text x="86" y="141">passwords</text></g>
    <g class="node node--call"><rect x="197" y="102" width="170" height="56" rx="8" /><text x="282" y="120">sniff the</text><text x="282" y="141">TPM bus</text></g>
    <g class="node node--call"><rect x="393" y="102" width="170" height="56" rx="8" /><text x="478" y="120">cold boot,</text><text x="478" y="141">DMA</text></g>
    <g class="node node--call"><rect x="589" y="102" width="170" height="56" rx="8" /><text x="674" y="120">edit blocks,</text><text x="674" y="141">no alarm</text></g>
  </svg>
  <figcaption>Every link of the unlock chain has had its own published attack</figcaption>
</figure>

## Why the engineering is hard

The idea is simple; making it work on a real platform is not.

| Problem | Why it is hard | What good platforms do |
|---|---|---|
| **password guessing** | a key derived from a password lets a thief test guesses offline as fast as their hardware allows ([Online and offline guessing]({{ site.baseurl }}{% link _sec/03-09-guessing-and-lockout.md %})) | a TPM or security chip that limits guesses (BitLocker from 2007, Apple's Secure Enclave), or a deliberately slow, memory-hard KDF |
| **protecting the OS** | early products added one encrypted volume but left the operating system open to malware that grabbed the password | encrypt everything and check the boot chain ([Secure Boot]({{ site.baseurl }}{% link _modules/05-06-secure-boot.md %})) |
| **lifecycle** | recovery keys, software upgrades, swap and hibernation files, repairs, backups, factory reset before resale | let the platform vendor integrate it, which is why most people now use the FDE built into their phone or laptop |
| **hidden data** | some users want to deny that data exists | TrueCrypt offered a hidden volume visible only with the right password; the EncroChat crypto phone sold to criminals had a whole hidden partition |

TrueCrypt was abruptly discontinued in 2014, its anonymous developers telling users to switch products over an unspecified flaw. Some suspected a **warrant canary**: a regular "we are not under coercion" message that stops when a warrant arrives. Its fork VeraCrypt carries on.

## Attacks keep coming

| Year | Attack | Lesson |
|---|---|---|
| 2008 | **cold boot**: freeze the DRAM, reboot into a tiny OS, read the key from memory ([Inside an HSM]({{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %})) | a key in RAM is only as safe as the RAM |
| 2015 | most Android phones' **factory reset** left credentials, including FDE keys, recoverable on second-hand devices | the wipe is part of the crypto; unpatched phones stay broken |
| 2019 | Meijer and van Gastel found the three **self-encrypting drive** families holding about 60% of the market insecure; BitLocker trusted them and turned its own encryption off | hardware crypto you can't inspect may be worse than open software; Microsoft switched BitLocker to software encryption by default |
| 2019 to 2024 | **TPM bus sniffing**: the disk key crosses the motherboard in clear when no pre-boot PIN is set ([Big chips]({{ site.baseurl }}{% link _sec/18-07-big-chips.md %})) | a separate chip leaves a bus to tap |
| 2024 | *update:* **bitpixie**, a software-only downgrade: boot an old, vulnerable Windows boot manager over the network and read the BitLocker key it leaves in memory | backward compatibility in the boot chain; old signed code stays usable until its certificate is revoked |

The common fix for the last two is a **pre-boot PIN**, so the TPM releases nothing without the user.

## Side effects

- **Tick-box crypto.** Auditors demand encrypted cloud storage buckets, but a bucket doesn't leak through a burglar in the data centre; it leaks through bad access controls. The book doubts bucket encryption does more than satisfy compliance. *Update:* AWS has encrypted all new S3 objects by default since January 2023 and blocks public access on new buckets by default since April 2023; leaks from misconfigured permissions continue.
- **Abuse.** Freely available disk encryption code is one ingredient of ransomware (the other is cryptocurrency): a gang breaks in and encrypts your systems and backups, then sells you the key ([Ransomware]({{ site.baseurl }}{% link _sec/02-05-crime-economy.md %})).
- **False comfort.** People treat FDE as magic insurance and don't report a lost laptop that had it, even if the finder may have seen or can guess the password.

## Since 2020

| Platform | What changed |
|---|---|
| iPhone | **Data Protection** encrypts each file with its own key, wrapped by class keys tied to the passcode inside the Secure Enclave. Before the first unlock after a restart, most keys are unavailable; since iOS 18 (2024) a phone left locked for about three days restarts itself to return to that state |
| Android | **file-based encryption** replaced full-disk encryption: mandatory for new devices from Android 10, and FDE support was dropped in Android 13. Most data stays locked until the user's first unlock after boot |
| Mac | Macs with Apple silicon or the T2 chip always encrypt the internal SSD with a key held by the Secure Enclave; turning on FileVault binds that key to the user's password |
| Windows | Windows 11 24H2 turns on device encryption by default on many more PCs, with the recovery key saved to the user's Microsoft account |
| Linux | **LUKS2** with the memory-hard Argon2id KDF slows offline guessing; `systemd-cryptenroll` can bind a volume to a TPM2 or a FIDO2 key. dm-crypt sits in the device mapper layer ([Linux block stack]({{ site.baseurl }}{% link _perf/09-07-linux-block-stack.md %})) |

> **Note:** ask who holds the recovery key. A key escrowed in the vendor's cloud protects you from a thief but can be handed over under legal compulsion. In February 2025 Apple withdrew its end-to-end encrypted iCloud option (Advanced Data Protection) for new UK users rather than comply with a secret technical capability notice under the Investigatory Powers Act ([Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})).

> **Key idea:** even the simplest crypto product is more complex than it looks: the key must be unlocked, held, wiped and recovered, and each of those steps has been attacked. FDE protects a lost or stolen device, not a running one, and only as well as the platform that holds its key.
