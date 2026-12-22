---
title: "Faces"
order: 2
level: biometrics
summary: "Why people are bad at checking photo ID, how deep learning made face recognition accurate, its uneven errors, the backlash and new laws, and face unlock on phones."
topics: ["face recognition", "photo ID", "demographic bias", "AI Act"]
takeaways:
  - "People are bad at matching strangers to photos, yet photo ID on cards cut fraud through deterrence, not checking."
  - "Verification, a watch list and mass tracking are different problems; early face systems were mostly security theatre."
  - "Deep learning cut errors tenfold, but false matches differ by group, and a match from a big database is a lead, not evidence."
  - "The law is catching up: BIPA, the Bridges ruling, Clearview fines and the EU AI Act bans on scraping and real-time public ID."
  - "Unattended face login needs presentation attack detection (liveness) to rule out photos, screens and masks."
---

## People are bad at photo ID

Recognizing faces is the oldest identification method of all, and we are very good at it with people we know. Photo ID assumes we are also good at matching a **stranger** to a **photo**, and that is false.

In a University of Westminster experiment, students shopped with four credit cards each, carrying photos of four kinds:

| Photo | Stands for |
|---|---|
| genuine and recent | the ideal case |
| genuine but older, different hair and clothes | a normal ID photo |
| a different person, picked as the closest look-alike from about a hundred | a criminal with a stack of stolen cards |
| a random person of the same sex and race | a lazy criminal |

Experienced cashiers, with time and no pressure, could not tell the look-alike fraud from the genuine-but-old photo, and some could not even tell the ideal photo from the random one. Yet banks that put photos on cards saw fraud fall: the benefit was **deterrence**, not checking. Eyewitnesses do better but not well; misidentification is thought to be the main cause of wrongful imprisonment.

This matters because photo ID **bootstraps** most other credentials: the password or smartcard you get at work started with someone glancing at your passport.

## Three different problems

"Face recognition" covers tasks of very different difficulty:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="Three tasks from easier to harder. Passport gate: a cooperative person in controlled light, compared one to one. Forensic video: poor footage compared with a suspect. Crowd surveillance: a moving, uncooperative crowd searched against a watch list of thousands.">
    <defs><marker id="faces-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="10" y="10" width="230" height="44" rx="8" /><text x="125" y="32">passport gate</text></g>
    <g class="node node--proc"><rect x="265" y="10" width="230" height="44" rx="8" /><text x="380" y="32">forensic video</text></g>
    <g class="node node--call"><rect x="520" y="10" width="230" height="44" rx="8" /><text x="635" y="32">crowd watch list</text></g>
    <text class="edge-label" x="125" y="82">cooperative, 1:1</text>
    <text class="edge-label" x="125" y="102">controlled light</text>
    <text class="edge-label" x="380" y="82">blurred footage</text>
    <text class="edge-label" x="380" y="102">vs one suspect</text>
    <text class="edge-label" x="635" y="82">moving, unaware</text>
    <text class="edge-label" x="635" y="102">1:N, thousands listed</text>
    <path class="edge" d="M20 150H738" marker-end="url(#faces-head)" />
    <text class="edge-label" x="380" y="140">harder</text>
  </svg>
  <figcaption>The same technology, from easy verification to hard identification in the wild</figcaption>
</figure>

Early deployments were mostly **security theatre**. A London borough advertised in 1998 that its cameras scanned crowds for hundreds of known criminals; crime dropped, but the system held only a couple of dozen faces and never matched one. Trials in Tampa and at Boston's Logan airport after 9/11 caught nobody or drowned in false alarms. In 2001 UK tests, face recognition had an equal error rate near 10%, one of the worst. Still, ICAO made the face the mandatory biometric in chip passports, with fingerprints and irises optional.

## Deep learning changed the numbers

From about 2012, convolutional neural networks cut error rates by an order of magnitude. NIST's evaluation (FRVT, renamed **FRTE**, Face Recognition Technology Evaluation, in 2023) tests vendors on millions of mugshots, border photos and photos taken "in the wild":

- By 2018 the best algorithms found a person in a gallery of 12 million mugshots with a miss rate near 0.1%, though about 5% of searches still needed a human to adjudicate.
- Some match side views against frontal photos, a long-sought goal.
- A 2018 study found the best networks performed within the range of professional face examiners, and **humans plus algorithms** did best of all.
- What still hurts: ageing, injuries, blur, low-light and infrared images, and a second face in the shot.

**Errors are not equal across groups.** NIST's 2019 demographics report found that many algorithms gave far more false matches for some groups, notably West and East African and East Asian faces, and in one-to-many searches the highest false match rates were for African American women; several algorithms developed in Asia showed no such gap for East Asian faces. The most accurate algorithms since then have much smaller differentials, but at a fixed threshold false match rates still vary by group in many products. In the US, several people have been wrongly arrested after a face match; Detroit's 2024 settlement with Robert Williams bars its police from arresting on a face match alone.

> **Note:** a face match from a big database is a **lead, not evidence**. With a watch list of mugshots, the system always returns *someone* as the closest match, and an overconfident officer may act on it.

## From forensics to tracking

Accurate recognition turns CCTV from a tool for investigating crimes into one that **tracks people in real time**. China's systems are reported to flag ethnic Uighurs and Tibetans; Moscow used its cameras to enforce Covid quarantine. Private firms built larger face collections than the police: **Clearview AI** scraped billions of photos from the web and sells searches to law enforcement, so a single snapshot can reveal a stranger's name and online life.

The backlash, from the book's time to now:

| Year | Event |
|---|---|
| 2008 | Illinois' Biometric Information Privacy Act (BIPA) requires consent and lets individuals sue; Facebook settled for $650m in 2021 over photo tagging, and a 2024 amendment limits damages to one claim per person, not per scan |
| 2019 | San Francisco bans city agencies, including police, from using face recognition |
| 2020 | IBM leaves the market; Amazon pauses police sales of Rekognition (extended indefinitely in 2021); Microsoft stops selling to US police |
| 2020 | UK Court of Appeal (*Bridges*): South Wales Police's live face recognition was unlawful, breaching privacy, data protection and equality duties |
| 2022 | Clearview fined €20m each in Italy, Greece and France; a US settlement with the ACLU bars it from selling its database to most private companies |
| 2024 | Netherlands fines Clearview €30.5m; Meta pays Texas $1.4bn over face data; the UK's £7.5m fine is still being fought in the courts |
| 2025 | EU **AI Act** bans start (2 February): untargeted scraping of faces to build databases, real-time remote identification in public places by police except narrow, authorized cases (searching for victims, an imminent threat to life or a terrorist attack, suspects of serious crime), emotion recognition at work and school, and inferring race, religion, politics or sexual orientation from biometrics |

Meanwhile UK police use of live face recognition has grown, with London's Metropolitan Police the biggest user, and in December 2025 the Home Office consulted on a dedicated legal framework for police biometrics.

At borders, face matching is now routine. US Customs and Border Protection compares travellers' faces with a gallery built from the flight's passenger list; a rule in force from 26 December 2025 lets it photograph all non-citizens on entry and exit, while US citizens may still opt out. The EU's Entry/Exit System records visitors' faces and fingerprints (see [Fingerprint checks]({{ site.baseurl }}{% link _sec/17-03-fingerprint-checks.md %})).

## Face unlock on phones

Special hardware helps. Apple's **Face ID** (iPhone X, 2017) projects tens of thousands of infrared dots and reads the depth map, which copes with make-up, beards and some sunglasses. Apple claims a false accept rate of about 1 in 1,000,000, against 1 in 50,000 for its earlier fingerprint reader, but the odds are much worse for twins, close siblings and young children: families often find a brother can unlock a sister's phone.

Unattended face systems need **presentation attack detection** (PAD, or liveness): checks that the face in front of the camera is a live person and not a photo, screen or mask. ISO/IEC 30107 defines PAD and how to test it, and NIST's 2025 digital identity guidelines (SP 800-63B-4) require PAD for face recognition used in authentication.

> **Key idea:** humans can't match strangers to photos, and early face recognition was theatre; deep learning made it accurate enough for border gates and mass tracking. The hard questions are now about uneven errors and whether to allow it at all, and the law is starting to answer them.
