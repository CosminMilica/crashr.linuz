---
title: "Apple & Android"
order: 4
level: access-control
summary: "Unix underneath, app sandboxes and permission prompts on top: how macOS, iOS and Android control access, and where the ecosystem matters more than the mechanism."
topics: ["app sandbox", "permissions", "code signing", "Secure Enclave"]
takeaways:
  - "macOS, iOS and Android start from Unix permissions and add per-app sandboxes, capabilities, mandatory controls and signing."
  - "Phone permissions are capabilities granted by trust on first use; Android moved from all at install to ask at first use in 6."
  - "The iOS Secure Enclave mixes a chip-fused key with your passcode, so guesses run on that device with delays set in hardware."
  - "Android gives each app its own Linux user ID and a self-signed key that proves only that the same developer shipped the update."
  - "Apple holds hard control over what runs; Android relies on an open ecosystem and user consent."
---

## Three Unix descendants

macOS, iOS and Android all start from Unix file permissions ([Unix & capabilities]({{ site.baseurl }}{% link _sec/06-02-unix-and-capabilities.md %})), then add what Unix lacks: a sandbox per app, capabilities for device services, mandatory controls that protect the system itself, and code signing.

| | macOS | iOS | Android |
|---|---|---|---|
| Base | XNU: the Mach kernel plus a BSD layer from FreeBSD | the same kernel family as macOS | Linux |
| App isolation | App Sandbox (required in the Mac App Store, optional elsewhere) | every app in its own sandbox container | every app runs as its own Linux user ID |
| Permissions | TCC consent prompts: camera, microphone, screen recording, your folders | prompt on first use | declared in the manifest, dangerous ones prompted at runtime |
| MAC | TrustedBSD framework (since 10.5) under the sandbox and SIP | sandbox profiles that protect the system | SELinux, enforcing since Android 5 |
| Who signs apps | developers with Apple-issued IDs, plus Apple notarization | Apple | the developer, with a self-signed key |

## macOS

Memory protection keeps apps out of each other's memory and the kernel's, which is why Force Quit can kill a hung app without a reboot. At the file level macOS is close to standard Unix. The root account is disabled by default; users in the admin group run `sudo` or approve installs with **their own** password. Most damage still comes from what an admin user agrees to.

Since the book, Apple has added several layers that hold even against an admin:

| Mechanism | Since | What it does |
|---|---|---|
| **Gatekeeper** + **notarization** | notarization required from macOS 10.15 (2019) | downloaded software must be signed by an identified developer and scanned by Apple, or the user must override a warning |
| **System Integrity Protection** (SIP) | 10.11 (2015) | even root cannot modify system files or attach to system processes |
| **Signed System Volume** | 11 (2020) | the system lives on a read-only, cryptographically sealed volume |
| **TCC** (Transparency, Consent and Control) | grown over many releases | per-app consent for camera, microphone, screen recording, contacts, Desktop and Documents, full disk access |

> **Note:** TCC turns many decisions into prompts, and users click "Allow" to get on with their work. Bugs that let one app inherit another's TCC grants are a recurring class of macOS vulnerabilities.

## iOS

Apple fused Mach with FreeBSD and simplified it; for example, each file has a single path name, and that path is what the access rules check. A mandatory layer tamper-proofs the core system, originally because Apple feared apps would brick phones and cause warranty claims.

**Permissions are capabilities.** An app asks for access to a device service (camera, microphone, contacts, location, photos) the first time it needs it, and gets it only if you agree. This **trust on first use** model goes back to Java on 1990s phones. Many device services open **side channels**: an app denied the keyboard might still infer your typing from the motion sensors.

**A closed ecosystem.** An iPhone runs only apps Apple has signed (corporate apps aside). That lets Apple take a share of app revenue, and also screen apps for malware and abuse. Since iOS 17.4 (2024), EU law (the Digital Markets Act) forces Apple to allow other app stores in the EU, but those apps still pass Apple's notarization.

**The Secure Enclave.** From the iPhone 5S (2013), biometrics, payments and file keys are handled by a separate secure processor, because Apple trusted neither iOS nor TrustZone with them. Its design choices teach a lot:

| Design choice | Lesson |
|---|---|
| a unique key fused into each chip is mixed with your passcode | guesses must run on that device, at its speed |
| the Enclave enforces growing delays between wrong passcodes, with an optional wipe after ten | the retry limit is enforced in hardware, not by iOS |
| after a restart, most file keys stay locked until the first unlock | a phone that has been unlocked once since boot is easier for forensic tools than a freshly restarted one |
| some keys stay usable while locked, so notifications can show who wrote | convenience opens a gap; since iOS 18 an iPhone left locked for a few days restarts itself to close it |
| it blocks rollback to older, buggy firmware | an attacker can't downgrade to a vulnerable version |

Apple also feared an unpatchable flaw in the boot ROM. That happened: **checkm8** (2019) affects the boot ROM of a whole range of older iPhone chips and can never be fixed in those devices. Apple documents all this in its **Apple Platform Security** guide (formerly the iOS Security white paper). For people targeted by spyware, **Lockdown Mode** (iOS 16, 2022) switches off risky features such as complex message attachments.

## Android

Android is the most widely used operating system; Google reported over three billion active devices in 2021. Each app gets its **own Linux user ID**, so ordinary file permissions keep apps out of each other's data, and per-user limits stop one app hogging memory and CPU.

**Signing.** Apps ship as signed `.apk` packages, but with a **self-signed** developer key: the key does not prove who the developer is, only that each update comes from the same developer as the first install. That keeps the ecosystem open while protecting updates.

**Permissions.** Each package's manifest lists the permissions it wants, and the "dangerous" ones (those that can cost money or expose personal data) need your approval.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 182" role="img" aria-label="An app wants the camera. If the permission is not declared in its manifest, the platform refuses. If it is declared and was granted before, the app uses the camera. If not, the system shows a prompt: allow lets it use the camera, deny refuses.">
    <defs><marker id="android-perm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H218" marker-end="url(#android-perm-head)" />
    <path class="edge" d="M350 40H398" marker-end="url(#android-perm-head)" />
    <path class="edge" d="M570 40H618" marker-end="url(#android-perm-head)" />
    <path class="edge" d="M285 60V128" marker-end="url(#android-perm-head)" />
    <path class="edge" d="M485 60V128" marker-end="url(#android-perm-head)" />
    <path class="edge" d="M400 150H352" marker-end="url(#android-perm-head)" />
    <path class="edge" d="M570 150H689V62" marker-end="url(#android-perm-head)" />
    <text class="edge-label" x="374" y="30">yes</text>
    <text class="edge-label" x="594" y="30">yes</text>
    <text class="edge-label" x="300" y="98">no</text>
    <text class="edge-label" x="500" y="98">no</text>
    <text class="edge-label" x="376" y="142">deny</text>
    <text class="edge-label" x="626" y="142">allow</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">app: camera?</text></g>
    <g class="node node--proc"><rect x="220" y="20" width="130" height="40" rx="8" /><text x="285" y="40">declared?</text></g>
    <g class="node node--proc"><rect x="400" y="20" width="170" height="40" rx="8" /><text x="485" y="40">granted before?</text></g>
    <g class="node node--ok"><rect x="620" y="20" width="138" height="40" rx="8" /><text x="689" y="40">use camera</text></g>
    <g class="node node--muted"><rect x="220" y="130" width="130" height="40" rx="8" /><text x="285" y="150">refused</text></g>
    <g class="node node--call"><rect x="400" y="130" width="170" height="40" rx="8" /><text x="485" y="150">system prompt</text></g>
  </svg>
  <figcaption>The developer declares, the platform enforces, the user decides</figcaption>
</figure>

Early Android asked for everything at install time, all or nothing. People clicked through, and even flashlight apps asked for your contacts, because contact lists sell. Android 6 (2015) moved to Apple's model of asking at first use. Later versions kept tightening:

| Android | Change |
|---|---|
| 10 | background location is a separate permission; scoped storage starts limiting access to shared files |
| 11 | "only this time" grants; permissions of unused apps are reset automatically |
| 12 | approximate location; privacy dashboard; indicators and switches for camera and microphone |
| 13 | apps must ask before sending notifications; a photo picker shares chosen photos instead of the whole library |

**MAC.** Since Android 5, SELinux in enforcing mode confines system services as well as apps and logs violations; since Android 8, a seccomp filter also limits which system calls apps can make. Android's stated philosophy is that three parties must all agree before an action happens: the **user**, the **developer** and the **platform**.

> **Note:** for all three systems, the access control mechanism is only part of the story. App store review, update delivery, SIM cards, vendors' business models and government surveillance shape phone security as much; the book gives phones a chapter of their own later on.

> **Key idea:** Apple and Android build on Unix permissions, add a sandbox per app, treat app permissions as capabilities granted at first use, and protect the system with mandatory controls and code signing. Where Apple holds hard control over what runs, Android relies on an open ecosystem and the user's consent.
