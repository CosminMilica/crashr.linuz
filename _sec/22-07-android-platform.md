---
title: "Android's platform"
order: 7
level: phones
summary: "Phone platforms as ecosystems: how Apple and Google took power from the operators, Android's three-party consent model, app markets and developers, poor vendor engineering and slow updates, and the long struggle with permissions."
topics: ["app stores", "patch gap", "permissions", "Play Integrity"]
takeaways:
  - "Android uses three-party consent (user, developer, platform), and each app runs as its own Linux user ID."
  - "Most Android devices ran known-vulnerable versions because a vendor earns nothing from a phone already sold."
  - "Treble, Mainline, monthly bulletins and EU rules take updates out of vendors' hands step by step."
  - "A factory reset on old flash could leave data behind; file-based encryption makes it crypto-erase by destroying the keys."
  - "Users click Allow and developers copy forum code, so consent fails on both sides; APIs need safe defaults."
---

## From operators to platforms

The second half of the phone story is the **app ecosystems**. The hardest question they raise is whether the phone itself can be trusted, or whether it might act against you.

Before the iPhone (2007), security was split along the supply chain: chip designers, chip makers, OS vendors, handset makers and operators passed the buck to each other while fighting over control and copy protection. Operators wouldn't let handset makers deal with customers directly. Arm launched TrustZone in 2004 (see [Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %})), and by 2007 several hundred viruses a year were hitting Symbian phones, so vendors added code signing and access controls.

Apple changed three things at once: the handset maker owned the customer relationship, writing apps became easy, and the **App Store** became the centre of a semi-closed platform with Apple taking a cut. Phones switched freely between the operator's network and Wi-Fi, and power moved from operators to the platform. Google launched Android a year later as an **open** platform anyone could build for, hoping to repeat Microsoft's win over Apple on PCs. Instead the two ecosystems converged.

Business models shape maintenance. Apple earns from the platform for years after the sale, so it keeps patching; the book noted iPhones got at least five years of patches and Android phones three, often less. *Update:* the gap has narrowed at the top end: Google's Pixel 8 (2023) and Samsung's Galaxy S24 (2024) came with **seven years** of updates, though cheap Android phones still get far less.

The phone is more than its main processor. It holds dozens of other CPUs (baseband modem, DSPs, Wi-Fi and Bluetooth chips), each with firmware that can be attacked: bugs in Qualcomm DSPs affected handsets from many makers. *Update:* in 2023 Google's Project Zero found flaws in Samsung's Exynos modems that let an attacker take over the baseband knowing only the victim's phone number. Rich sensors add side channels: an app denied the screen can still guess a PIN from the motion sensors (see [Sound & light]({{ site.baseurl }}{% link _sec/19-05-sound-and-light.md %})).

So phone security is best understood as an **ecosystem**, not a list of features: the apps, their back-end services, the ad networks bundled in them, the web, messaging apps that replaced calls, and watches, TVs and cars running the same platforms. By 2019 most Internet access worldwide was from mobile devices.

## The Android model

Android runs on phones, tablets, watches, TVs and cars, several billion active devices. Its access control is described in [Apple & Android]({{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %}); in short:

- **Three-party consent**: the user, the developer and the platform (Google) should all agree before an action happens.
- Each app runs as its own **Linux user ID**. Data in an app's private directory belongs to the app; data in shared storage belongs to the user; mandatory controls (SELinux) keep system data under the platform's control unless the phone is **rooted**.
- The threat model is broad, from physical attacks to exploits in the OS, libraries and other apps, and it assumes users **will** be tricked into installing malicious apps.

Then economics. Google took 30% of paid app revenue and banned adult apps from Play, which pushed many paid and adult apps to less safe channels: vendor deals, other stores, the developers' own websites. Google has offered to scan apps from outside Play since 2014. Since most apps are free and paid for by ads, **user data is the commodity**, and many apps from respectable firms (hardware vendors, operators, even security firms) are somewhat predatory.

The book's sharpest example: Android has no permission for the most important privacy control, **Internet access**. Internet access is granted to any app that asks, without a prompt, which suits advertisers: otherwise users would cut off the flashlight app the moment they installed it. Firewall apps that pose as VPNs can block it; most people keep the default.

*Update:* both stores cut their fee to 15% for small developers in 2021 and for many subscriptions, and court cases have forced both stores open further (see [App Store & beyond]({{ site.baseurl }}{% link _sec/22-09-app-store-and-beyond.md %})). Stock Android and iOS still have no per-app switch to deny all network access; some vendors' versions and privacy forks such as GrapheneOS add one.

## App markets and developers

Markets cut some risks and amplify others.

| Helps | Hurts |
|---|---|
| anyone can publish, so a novice can ship a simple app quickly | anyone can publish, including crooks |
| the SDK and framework force some safe patterns | developers copy confusing API usage from forums |
| the store pushes app updates automatically | OS updates still depend on each vendor |
| store scanning catches known malware | scanning is imperfect, and apps can change after review |

**Fragmentation** is the developer's daily pain: hundreds of handsets and many Android versions, each with different hardware behaviour (contact-tracing apps in 2020 struggled with Bluetooth differences between models). Protecting secrets such as banking keys is harder still. Arm hoped developers would use **TrustZone**, but it differed too much between vendors, so most turned to **obfuscation**. Android then added **KeyStore**, which keeps an app's keys in TrustZone, a secure element or a separate chip (**StrongBox**, from 2018) and stops other apps using them. Some banks still add obfuscation, hoping to slow malware that roots the phone and impersonates their app; some regulators insist on it.

*Update:* banks and games now also ask the platform whether the device and app are genuine. **Play Integrity** (which replaced SafetyNet Attestation, switched off in 2025) returns a verdict signed by Google, backed by hardware **key attestation**, on whether the app is the real one from Play and whether the phone runs certified, unmodified Android. It helps against automated fraud, but it also locks out users of rooted phones and alternative Android builds, a trade-off between security and owner control.

The business side is complicated too: platforms, device vendors, developers, publishers who add ads, ad networks, tool makers and users all want different things, and the rules differ for paid apps, free apps and apps with in-app purchases. The rules on identifiers were patchy: some (IMEI, phone number, advertising ID) needed consent, others (MAC address, hardware fingerprint) didn't. *Update:* since Android 10 ordinary apps can't read non-resettable identifiers such as the IMEI or serial number, and Wi-Fi MAC addresses are randomised per network by default.

## Bad implementations

The first systemic problem, visible by about 2010, was poor engineering by many of the vendors who licensed Android.

**Factory reset that doesn't reset.** Phones are resold, often in less developed countries. On many phones a factory reset left data in flash memory, because wear levelling in the eMMC and virtual SD card keeps old blocks; a buyer could recover the Google login token and read the previous owner's Gmail. The book adds that it is prudent to assume second-hand Android phones in some markets have been rooted and fitted with remote-access trojans by local distributors. *Update:* phones launched with Android 10 or later must use file-based encryption, so a reset that destroys the keys makes old data unreadable whatever the flash keeps (**crypto-erase**); **Factory Reset Protection** also stops a thief resetting a stolen phone and using it without the owner's Google password.

**Weak trusted environments.** Chip vendors' TrustZone TEEs lag years behind normal OS hardening: weak or no ASLR, huge trusted code bases, debug leaks, no execute prevention, side channels, and no good way to revoke a vulnerable **trusted app** (TA). On Qualcomm's design a TA could map memory of the main OS, so any buggy TA could root the phone (see [Big chips]({{ site.baseurl }}{% link _sec/18-07-big-chips.md %})).

**The patch gap.** The biggest problem is after-sales support. A 2015 study found that, averaged over 2011-15, 87% of Android devices ran versions with known vulnerabilities, often because the vendor never shipped a fix. A bug in a crypto library has to travel a long chain, and each link can take months or drop it for commercial reasons:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 276" role="img" aria-label="The Android patch chain. A fix made upstream goes into Android's open source project, then to the chip vendor, then to the phone maker, then to the carrier for locked phones, and finally to your phone, each step taking weeks to months. Some components now skip the chain: Google pushes them as Play system updates straight to the phone.">
    <defs><marker id="patch-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 42H278" marker-end="url(#patch-head)" />
    <path class="edge" d="M480 42H557" marker-end="url(#patch-head)" />
    <path class="edge" d="M659 64V118" marker-end="url(#patch-head)" />
    <path class="edge" d="M559 142H482" marker-end="url(#patch-head)" />
    <path class="edge" d="M280 142H203" marker-end="url(#patch-head)" />
    <path class="edge" d="M280 242H101V166" marker-end="url(#patch-head)" />
    <text class="edge-label" x="240" y="32">months</text>
    <text class="edge-label" x="519" y="32">months</text>
    <text class="edge-label" x="704" y="96">months</text>
    <text class="edge-label" x="520" y="132">months</text>
    <text class="edge-label" x="241" y="132">months</text>
    <text class="edge-label" x="190" y="234">weeks</text>
    <g class="node node--proc"><rect x="1" y="20" width="200" height="44" rx="8" /><text x="101" y="42">upstream fix</text></g>
    <g class="node node--proc"><rect x="280" y="20" width="200" height="44" rx="8" /><text x="380" y="42">Android (AOSP)</text></g>
    <g class="node node--call"><rect x="559" y="20" width="200" height="44" rx="8" /><text x="659" y="42">chip vendor</text></g>
    <g class="node node--call"><rect x="559" y="120" width="200" height="44" rx="8" /><text x="659" y="142">phone maker</text></g>
    <g class="node node--call"><rect x="280" y="120" width="200" height="44" rx="8" /><text x="380" y="142">carrier</text></g>
    <g class="node node--proc"><rect x="1" y="120" width="200" height="44" rx="8" /><text x="101" y="142">your phone</text></g>
    <g class="node node--ok"><rect x="280" y="220" width="200" height="44" rx="8" /><text x="380" y="242">Play system update</text></g>
  </svg>
  <figcaption>Each amber link can delay or drop a fix; Google has been moving parts of Android onto the short path at the bottom</figcaption>
</figure>

Google saw this by 2011 and offered vendors cheaper components if they promised to patch, with little effect; it later added certification programmes. The deeper issue is economic: a vendor earns nothing from a phone it has already sold. *Updates* since the book:

| Change | What it does |
|---|---|
| monthly **Android Security Bulletins** (since 2015) | a shared patch level that vendors can be measured against |
| **Project Treble** (Android 8, 2017) and the **Generic Kernel Image** | separate the vendor's hardware code from the OS so updates need less vendor work |
| **Project Mainline** (Android 10, 2019) | Google updates security-critical modules (media parsers, DNS, TLS certificates and more) through Google Play, skipping vendors and carriers |
| seven-year promises (Pixel 8, Galaxy S24) | competition on support length, at least at the top of the market |
| **EU ecodesign rules** for phones and tablets (from June 2025) | phones sold in the EU must get OS and security updates for at least five years after the model stops being sold, and spare parts for seven |
| **EU Cyber Resilience Act** | security updates for a declared support period across connected products (see [Ship then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %})) |

Coordinated disclosure is hard when a fix needs a dozen firms to cooperate; the book returns to it, and to regulation, in later chapters.

## Permissions

Consent has always been the hard part. In early Android the manifest listed every permission and you approved all of them at install time or didn't get the app. People just clicked through: a 2012 study found only 17% paid attention at install and 3% could answer basic questions about what they had granted. Flashlight and utility apps became machines for harvesting and selling contact lists and browsing histories.

Android 6 (2015) switched to Apple's model of asking at **first use**, and tightening the dangerous permissions has driven Android's evolution more than anything else since:

| Android | Restriction |
|---|---|
| 6 | runtime prompts; precise location separated |
| 7 | apps can't see other apps' metadata |
| 8 | MAC randomisation; a single **advertising ID** for ads |
| 9 | no sensors in the background; phone and call logs restricted |
| 10 | background location separate; no IMEI or serial for ordinary apps |
| 11 to 14 | *update:* one-time grants, auto-reset for unused apps, approximate location, the privacy dashboard, camera and microphone indicators, the photo picker and partial photo access (details in [Apple & Android]({{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %})) |

Google also uses **store policy** as a permission layer: since 2019 only apps whose core function needs them (for example the default SMS app) may request SMS and call-log permissions on Play, and similar rules now cover installing other apps, seeing the list of installed apps and the accessibility service.

Why consent still fails, following an analysis by Yasemin Acar and colleagues:

| | Comprehension | Attention |
|---|---|---|
| **Users** | don't understand what a permission enables | just want to reach the service, so click Allow |
| **Developers** | confusing, poorly documented APIs; no fail-safe defaults | copy code from forums; request more than needed to "make it work" |

A large minority of apps, even system apps, ask for more than they need out of confusion. Thousands of **custom permissions** defined by hardware vendors, operators, security firms and browsers make the system harder still to understand. The book's point is that developer usability is a security problem in its own right: in app ecosystems, bugs come from developers driving complex framework APIs, so APIs need safe defaults.

> **Key idea:** Android's sandbox is sound, but its security is decided by the ecosystem around it: an ad-funded market that rewards data harvesting, vendors with little reason to patch phones they've already sold, and a consent model that users and developers both struggle with. Progress has come from narrowing permissions step by step and from taking updates out of vendors' hands.
