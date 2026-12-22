---
title: "App Store & beyond"
order: 9
level: phones
summary: "Apple's closed ecosystem and its limits: app review, jailbreaks, mercenary spyware and Lockdown Mode, abused enterprise certificates, ad tracking and App Tracking Transparency, forced opening by courts and the DMA, and the problems both platforms share: bad apps, revocation and stalking."
topics: ["App Store", "mercenary spyware", "Lockdown Mode", "Digital Markets Act"]
takeaways:
  - "Apple runs a console-style closed store with a 30% cut, and regulators are now forcing alternative stores and outside payments."
  - "iOS is the best protected mass-market phone, so attackers pay millions for zero-click chains or slip scam apps past review."
  - "Anything a phone parses unasked, such as an iMessage image, is attack surface; Lockdown Mode switches much of it off."
  - "Review is one filter, not a guarantee: the sandbox and permissions must hold even when a bad app gets in."
  - "Design for the stolen phone: revocation and recovery take about half the security work in a payment app."
---

## A games-console business model

Apple was ahead on usable security and had fine-grained permissions years before Android, yet it has kept a much more **closed** ecosystem. Like a games console, Apple is the only hardware vendor and takes a cut, 30% of app sales and of in-app purchases of digital goods. With about half the smartphone market in rich countries, that became an antitrust issue. The rules looked arbitrary: a dating service paid the cut while Uber didn't, and during the pandemic, yoga teachers and musicians who sold classes through an iPhone app paid an "Apple tax". Epic Games sued in the US in 2020, and the EU opened a competition investigation.

Apple also uses its control of hardware and OS to block competing app stores. In return it vets everyone: developers pay $99 a year, apps go through automated security tests and then human review against Apple's policies on payments, content and abuse, and apps may use only documented APIs. Because the platform is harder to instrument, academics have studied iOS less than Android.

| | iPhone | Android |
|---|---|---|
| Who makes the hardware | Apple only | hundreds of vendors |
| Where apps come from | the App Store (plus approved alternatives in the EU since 2024 and in Japan since 2025) | Play, vendor stores, other stores, sideloading |
| Who signs apps | Apple | the developer (verified identity coming, see [Android malware]({{ site.baseurl }}{% link _sec/22-08-android-malware.md %})) |
| Who ships OS updates | Apple, to every supported model at once | Google for Pixels; each vendor and often carrier for the rest |
| Main malware problem | targeted exploits, scam apps passing review | bulk malware, repackaging, pre-installed junk |

## Strong, but not bulletproof

The book rates iOS the **best protected mass-market system** against malware: remote zero-days sell for millions and are patched as soon as they are used at scale. Its advice for approving large payments: an iPad that runs only the bank's authenticator app and lives in a safe. A dedicated device with one job is hard to attack.

Workarounds exist all the same.

**Jailbreaks.** Hobbyists have long broken Apple's controls, to escape copy protection or to sideload apps without paying for a developer account. Apple patches each jailbreak, which at least gives it a reason to keep old devices updated. Boot ROM bugs can't be patched: **checkm8** (2019) affects iPhones from the 4S to the X and powers forensic kiosks sold to police forces. It doesn't defeat the passcode on phones with a Secure Enclave, but it reaches data available after the first unlock (see [Apple & Android]({{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %})). Carrier-unlocking services are another market that assumes physical access.

**Remote exploits.** States pay millions for exploits that take over an iPhone remotely. The UAE used one against dissidents; Saudi Arabia was accused of hacking Jeff Bezos's phone. Hacked websites did it in bulk: in 2019 Google's Project Zero found sites silently infecting every iPhone that visited them, a campaign later linked to surveillance of Uighurs. Since Apple patches fast, each exploit chain reaches only a limited number of targets before it is burnt. The book's advice for anyone worth a million-dollar exploit: have several phones and keep the number of the important one private (though a state can link phones that travel together).

*Update:* this market grew into an industry of **mercenary spyware** (vendors and clients in [Others & attribution]({{ site.baseurl }}{% link _sec/02-04-others-and-attribution.md %})). Typical attacks are **zero-click**: they need no action from the victim.

| Case | How it got in | What it shows |
|---|---|---|
| **FORCEDENTRY** (NSO's Pegasus, found 2021) | a malformed image file sent by iMessage, parsed automatically | every format a phone parses unasked is attack surface |
| **Operation Triangulation** (found by Kaspersky on its own staff, 2023) | an iMessage attachment, then a chain of four zero-days, including an undocumented hardware feature that bypassed kernel memory protection | even hardware protections can have hidden doors |
| **Predator** (Intellexa; Egypt, 2023) | a plain HTTP request redirected inside the mobile network, then browser and kernel exploits | network injection and phone exploits work together (see [3G to 5G]({{ site.baseurl }}{% link _sec/22-06-3g-to-5g.md %})) |
| **BlastPass** (NSO, 2023) | malicious PassKit attachments in iMessage | Apple said Lockdown Mode blocked it |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 178" role="img" aria-label="A zero-click exploit chain in five stages: a message arrives, a bug in a parser is exploited, the attacker breaks out of the sandbox, exploits the kernel, and installs an implant. Defences below each stage: Lockdown Mode cuts what is accepted, BlastDoor parses messages in a sandbox, memory tagging stops memory corruption, fast patching closes kernel bugs, and threat notifications warn the victim, who can reboot and get help.">
    <defs><marker id="zclick-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 32H156" marker-end="url(#zclick-head)" />
    <path class="edge" d="M288 32H313" marker-end="url(#zclick-head)" />
    <path class="edge" d="M445 32H470" marker-end="url(#zclick-head)" />
    <path class="edge" d="M602 32H627" marker-end="url(#zclick-head)" />
    <path class="edge" d="M66 120V58" stroke-dasharray="6 5" marker-end="url(#zclick-head)" />
    <path class="edge" d="M223 120V58" stroke-dasharray="6 5" marker-end="url(#zclick-head)" />
    <path class="edge" d="M380 120V58" stroke-dasharray="6 5" marker-end="url(#zclick-head)" />
    <path class="edge" d="M537 120V58" stroke-dasharray="6 5" marker-end="url(#zclick-head)" />
    <path class="edge" d="M694 120V58" stroke-dasharray="6 5" marker-end="url(#zclick-head)" />
    <text class="edge-label" x="145" y="94">blocks</text>
    <g class="node node--proc"><rect x="1" y="10" width="130" height="44" rx="8" /><text x="66" y="32">message in</text></g>
    <g class="node node--call"><rect x="158" y="10" width="130" height="44" rx="8" /><text x="223" y="32">parser bug</text></g>
    <g class="node node--call"><rect x="315" y="10" width="130" height="44" rx="8" /><text x="380" y="32">breakout</text></g>
    <g class="node node--call"><rect x="472" y="10" width="130" height="44" rx="8" /><text x="537" y="32">kernel bug</text></g>
    <g class="node node--call"><rect x="629" y="10" width="130" height="44" rx="8" /><text x="694" y="32">implant</text></g>
    <g class="node node--ok"><rect x="1" y="122" width="130" height="44" rx="8" /><text x="66" y="144">Lockdown Mode</text></g>
    <g class="node node--ok"><rect x="158" y="122" width="130" height="44" rx="8" /><text x="223" y="144">BlastDoor</text></g>
    <g class="node node--ok"><rect x="315" y="122" width="130" height="44" rx="8" /><text x="380" y="144">memory tags</text></g>
    <g class="node node--ok"><rect x="472" y="122" width="130" height="44" rx="8" /><text x="537" y="144">fast patches</text></g>
    <g class="node node--ok"><rect x="629" y="122" width="130" height="44" rx="8" /><text x="694" y="144">threat alerts</text></g>
  </svg>
  <figcaption>The attacker needs every link; the defender can break any one</figcaption>
</figure>

Apple's responses since 2020: **BlastDoor** (iOS 14) parses iMessage content in a tight sandbox; **threat notifications** (from 2021) warn users Apple believes were targeted by state-sponsored attackers; **Lockdown Mode** (iOS 16, 2022) switches off most message attachment types, link previews, some web technologies, unknown FaceTime calls, wired connections when locked and, since iOS 17, 2G; and Apple's 2025 iPhones added **Memory Integrity Enforcement**, hardware memory tagging that aims to stop the memory corruption these chains rely on. Google added a similar **Advanced Protection** mode to Android 16 (2025). Apple sued NSO in 2021 and dropped the case in 2024, saying it feared the trial could expose its own threat intelligence.

**Enterprise certificates.** Apple sells large firms certificates that let them install their own apps on staff phones without review. Facebook and Google both used theirs to distribute data-collecting apps to the public and had them suspended in 2019; the same scrutiny found porn, gambling and spyware apps abusing enterprise certificates, many obtained by posing as phone-company helpline apps. *Update:* scam gangs have since used enterprise certificates, ad hoc developer profiles and Apple's TestFlight beta-testing service to deliver fake crypto-trading apps to victims of "pig butchering" romance scams, outside the store's review.

**No Internet switch.** Like Android, iOS gives the user no way to block an app's network access entirely (only mobile data per app). iOS firewall apps can only block known ad servers, because one app can't even see another. Here iOS's isolation gets in the way of the user's privacy.

## Ads, tracking and review

The same market forces apply, so ad abuse happens on iOS too. Well-known apps, among them the dating apps Grindr and OkCupid, have passed large amounts of user data to advertisers; VPN and ad-blocking apps leaked data through embedded ad networks. One ad SDK in 1,200 apps installed on about 300 million iPhones stole clicks from its host apps, using stealth features that may have helped it past review. And a paid app is no guarantee of no tracking, on either platform.

Apple keeps tightening permissions: iOS 13 replaced "always allow" location at install time with "allow once" and "while using the app" and limited location from Wi-Fi and Bluetooth; iOS 14 added approximate location and photo library limits. The book expected iOS 14 to make the advertising identifier (IDFA) opt-in from September 2020, "essentially killing it", and noted that it would also favour Apple's own ad business over Google's, Facebook's and others'.

*Update:* **App Tracking Transparency** (ATT) arrived in iOS 14.5 in April 2021, after a delay: an app must ask before tracking you across other companies' apps and sites, and most users say no (see [Privacy & organisations]({{ site.baseurl }}{% link _sec/08-08-privacy-and-organisations.md %})). Apple also added **privacy nutrition labels** (December 2020), self-declared like Google's. The competition concern was real: France's competition authority fined Apple €150 million in 2025 over the way ATT was run, finding it harder on third-party apps than on Apple's own.

**Politics in the store.** Both stores carried a Saudi government app that let men control the travel of women in their families, and in the 2019 Hong Kong protests Apple removed a crowdsourced map protesters used to avoid the police (Google kept it). Central control of what runs makes the store a lever for governments.

**Contact tracing** in 2020 showed the same power. Bluetooth is a poor ranger, and coverage multiplies: if a fraction *p* of people run the app, both sides of a contact run it with probability *p*², so Singapore's 12% uptake missed over 98% of contacts. Apple and Google refused governments wider Bluetooth access and offered their own privacy-preserving **Exposure Notification** API instead; critics said firms were taking decisions that belong to elected governments. *Update:* most countries, the UK included, switched to that API in 2020, and most of the apps were wound down by 2023.

### Since 2020: the walls come down

| Year | Change |
|---|---|
| 2021 | US judge in **Epic v Apple** orders Apple to let apps link to outside payment; Apple wins on most other counts |
| 2023-25 | a US jury finds **Google Play** an illegal monopoly (2023); the court orders Google to carry rival stores in Play and allow outside payments in the US, upheld on appeal in 2025 |
| 2024 | the EU **Digital Markets Act**: iOS 17.4 allows alternative app marketplaces and, later, web distribution in the EU; apps still need Apple's **notarization** (automated checks plus basic review), and new fees apply |
| 2025 | the European Commission fines Apple €500 million for **anti-steering** rules that stopped developers pointing users to cheaper offers; a US judge finds Apple in contempt of the 2021 order and bars it from charging commission on link-out purchases (appeals followed) |
| 2025 | Japan's smartphone competition law takes full effect in December, bringing alternative stores to iOS there |

Apple argues that sideloading and alternative stores make users less safe; critics answer that review already fails. Both have a point:

- **Review misses things.** A fake LastPass app sat in the App Store in 2024; in 2025 researchers found **SparkCat**, malware that scanned users' photo galleries for crypto wallet recovery phrases using on-device text recognition, in apps on both the App Store and Play; and scam apps regularly pass review by behaving innocently until a server switches them to their real purpose.
- **Notarization is lighter than review**, so the EU marketplaces rely more on the platform's sandbox and less on Apple's judgement of content.

The lesson is the same as on Android: review is one filter, not a guarantee, and the sandbox and permission model have to hold even when a bad app gets through.

## Cross-cutting issues

The two ecosystems now cover far more than phones: watches, TVs, thermostats, doorbell cameras, building sensors and smart speakers belong to one family or the other, or to Amazon's Alexa, and many run apps. Beyond the operators' failings and the ad ecosystems already covered, a major problem is simply **poorly engineered apps**. When billions of people trust apps with their money, friendships and love lives, bad apps do real harm.

The issue developers most often fail to think through is **revocation**: what happens when the phone is stolen? The book's author, helping design a payment app, says about half the security work went on exactly that:

- how payments are blocked quickly when alerts come from different parties (user, bank, operator, police);
- how the victim gets back in when they buy a new phone the next day, and who authenticates them: the phone shop, or a call centre;
- how the vendors' own cloud backup and restore services interact with all of this.

The counter-example is **FordPass**: a renter who paired the app with a rental car could still track, unlock and start it months after returning it. *Update:* researchers have since shown similar flaws across the car industry's apps and web services, among them a 2024 bug in Kia's dealer portal that let anyone take over remote functions of many cars knowing only the licence plate. Badly designed apps can expose safety-critical systems.

*Update:* phone theft itself changed tactics: thieves watched people type their passcode in bars, stole the phone and used the passcode to change the Apple ID or Google account password. Apple's **Stolen Device Protection** (iOS 17.3, 2024) requires Face ID or Touch ID, plus a one-hour delay away from familiar places, for changing such settings; Android added **theft protection** with automatic screen lock when the phone is snatched (2024). Both are revocation and recovery engineering of the kind the book asks for.

**Stalking** is a cross-cutting abuse too. **Stalkerware** apps, sold to spy on a partner, sit in the grey zone between parental control and malware (the US FTC banned one vendor, SpyFone, from the business in 2021). Bluetooth item trackers such as Apple's **AirTag** (2021) were soon used to follow people; Apple and Google added unknown-tracker alerts and, from 2024, an industry specification lets iPhones and Android phones warn about each other's trackers travelling with you (see [Geeks & the swamp]({{ site.baseurl }}{% link _sec/02-07-geeks-and-the-swamp.md %})).

Finally, goods that depend on apps break when the apps stop being maintained. The EU's **Sale of Goods Directive** (2019, applied from 2022) requires sellers to provide updates for goods with digital elements for as long as a buyer can reasonably expect; the Cyber Resilience Act and the ecodesign rules for phones go further (see [Android's platform]({{ site.baseurl }}{% link _sec/22-07-android-platform.md %})).

> **Key idea:** Apple's closed model gives the strongest everyday protection, so attackers either pay millions for zero-click exploit chains or slip scams past review; Lockdown Mode, sandboxed parsers and memory tagging raise that price. Regulators are now forcing both walled gardens open, and on every platform the hard engineering is in the abuse cases: theft, revocation, tracking and stalking.
