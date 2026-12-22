---
title: "Fingerprint checks"
order: 3
level: biometrics
summary: "How fingerprints became an identification system, checking claims against watch lists versus checking who you say you are, why you need ten fingers to search millions, fake fingers, and fingerprints on phones."
topics: ["fingerprints", "AFIS", "watch lists", "fake fingers"]
takeaways:
  - "Henry's index split files into 1,024 bins with one bit per finger, and the same index let a crook be misfiled as a first offender."
  - "Negative claims (not on file) search a database; positive claims (I am Alice) check one enrolment; some uses are deterrence."
  - "One finger can verify a claim, but searching millions needs all ten, and staff and queues cost more than scanners."
  - "Prints can be copied from gelatine, glass or photos and never changed, so on phones they should only unlock a hardware key."
  - "NIST SP 800-63B-4: a biometric only activates a physical authenticator, with a 1 in 10,000 false match rate for every group."
---

## From ink to AFIS

**Automatic fingerprint identification systems** (AFIS) read the friction ridges on your fingertips and compare **minutiae**: the points where ridges end or split. Some also use the pores along the ridges.

Fingerprints were discovered many times:

| When | Who or where | Use |
|---|---|---|
| 7th to 8th century | Chinese and Japanese legal codes | an alternative to a seal or signature |
| 1858 | William Herschel, colonial magistrate in India | signing contracts, stopping pension fraud by impostors |
| 1870s | Henry Faulds, missionary doctor in Japan | matching **latent prints** left at crime scenes |
| 1890s | Francis Galton | showed prints last a lifetime; first classification |
| 1892 | Juan Vucetich, Argentina | first murder conviction from a print |
| 1900 | Edward Henry, with Azizul Haque and Hem Chandra Bose | the loops, whorls and arches classification and an **index**, spread from London's police |

Henry's real step was **indexing**. One bit per finger, "is it a whorl?", split the files into 1,024 bins, so a clerk searched one bin instead of every record:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>01101</code><small>right hand</small></span>
    <span class="part part--2"><code>10010</code><small>left hand</small></span>
    <span class="part part--plain"><code> = bin 434</code><small>of 1,024</small></span>
  </div>
  <figcaption>One bit per finger, 1 = whorl: ten bits index the file; take the fingers in the wrong order and the record lands in the wrong bin</figcaption>
</figure>

That index was also its weak spot: a crook who distracted or bribed the officer so the fingers were taken in the wrong order got filed in the wrong bin, and was treated as a first offender.

Police use fingerprints for two different jobs: **identifying people** (the main use in the US) and **crime-scene forensics** (the main use in Europe, see [Prints in court]({{ site.baseurl }}{% link _sec/17-04-prints-in-court.md %})).

## Positive and negative claims

| Claim | Question | Examples |
|---|---|---|
| **negative**: "I am not someone you have on file" | is this person on a watch list, or already enrolled under another name? | arrests checked against the FBI's Next Generation Identification (about 8,000 fugitives found a month in the book's figures); clearance and child-care job checks; US border checks against the DHS IDENT database; Aadhaar's check that nobody enrols twice |
| **positive**: "I am Alice" | is this the person who enrolled? | building entry, welfare payments, bank customers in India and Saudi Arabia, phone unlock |

Some uses are really **deterrence**. US banks that fingerprint non-customers cashing cheques saw cheque fraud roughly halve; a British van-hire firm takes a thumbprint and hands it to the police if the van is used in a crime. Cheap readers used for welfare payments had error rates up to about 5%, yet they shrank welfare rolls so much that they spread fast in the 1990s.

## One finger or ten

**Rule of thumb: one finger can verify a claim; searching millions needs all ten.**

- In 2004, the US DHS scanned two index fingers of each visitor against about 6 million records: 0.31% false matches and 4% missed matches. It moved to **ten prints** (four fingers of each hand, then both thumbs).
- Good systems have an equal error rate a little below 1% **per finger**. Catching a fugitive with few false alarms takes something like eight matching fingers out of ten.
- Ten-prints are slow: in a UK trial about 20% of people failed to enrol properly and verification took over a minute. Fingerprinting every arrival means many more immigration lanes, and building and staff costs dwarf the technology.
- The EU's **Entry/Exit System** records four fingerprints plus a face image for non-EU short-stay visitors (no fingerprints for children under 12). It started on 12 October 2025 and became fully operational on 10 April 2026.

Errors fall unevenly. Manual workers wear their ridges down, the young and the old have faint prints, and amputees, people with extra fingers and the rare people born without fingerprints fail outright.

## Fake fingers

| Attack | What it showed |
|---|---|
| gelatine "gummy fingers" (Tsutomu Matsumoto, 2002) | cheap moulds fooled all eleven commercial readers tested |
| breathing on a sensor, lifting a print with tape (c't magazine, 2002) | cheap capacitive readers re-read the last user's latent print |
| a minister's thumb from press photos (Chaos Computer Club, 2014) | you leave usable copies of your prints everywhere, including in photographs |
| **MasterPrint** (2016; neural-network "DeepMasterPrints" in 2018) | phones store several partial prints and accept any of them, so one synthetic print matched about 6% of users |
| enrolling the screen protector (Samsung S10, 2019) | the ultrasonic reader accepted anyone's finger, and banks blocked their apps on it |
| holding a suspect's or a dead person's finger to the phone | a biometric can be taken from you without your cooperation |

Prints also leak in bulk. The 2015 OPM breach exposed about 5.6 million US federal employees' fingerprints, and unlike a password you can never change them. Meanwhile readers spread into low-value uses such as club car parks and school libraries: most European data protection authorities object to them in schools, while schools in England and Wales need a parent's consent under a 2012 law.

## Fingerprints on phones

Apple put a fingerprint reader on the iPhone 5S (2013); Android makers followed. Done properly, the phone's biometric is a **local unlock**, not a password sent anywhere:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="The finger touches the sensor, which sends the image to a secure chip. The chip holds the template and does the matching; on a match it unlocks a key, which signs a login such as a passkey. The template stays in the chip and the website never sees the biometric.">
    <defs><marker id="fp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 40H168" marker-end="url(#fp-head)" />
    <path class="edge" d="M290 40H348" marker-end="url(#fp-head)" />
    <path class="edge" d="M520 40H588" marker-end="url(#fp-head)" />
    <text class="edge-label" x="144" y="30">touch</text>
    <text class="edge-label" x="319" y="30">image</text>
    <text class="edge-label" x="554" y="30">unlock</text>
    <g class="node node--muted"><rect x="10" y="20" width="110" height="40" rx="8" /><text x="65" y="40">finger</text></g>
    <g class="node node--proc"><rect x="170" y="20" width="120" height="40" rx="8" /><text x="230" y="40">sensor</text></g>
    <g class="node node--ok"><rect x="350" y="20" width="170" height="40" rx="8" /><text x="435" y="40">secure chip</text></g>
    <g class="node node--ok"><rect x="590" y="20" width="160" height="40" rx="8" /><text x="670" y="40">key signs</text></g>
    <text class="edge-label" x="230" y="86">liveness check</text>
    <text class="edge-label" x="435" y="86">template + match</text>
    <text class="edge-label" x="435" y="106">stay inside</text>
    <text class="edge-label" x="670" y="86">site sees a</text>
    <text class="edge-label" x="670" y="106">signature only</text>
  </svg>
  <figcaption>The biometric unlocks a key held in secure hardware; the server never receives it</figcaption>
</figure>

The matching runs in secure hardware such as Apple's Secure Enclave (see [Apple and Android]({{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %})), and Android grades phone biometrics into classes by how well they resist spoofing; only the strongest class may unlock keys in the phone's keystore, which is what banking apps should insist on. With **passkeys** the fingerprint or face just unlocks a per-site private key on the device (see [Managers and passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %})).

NIST's SP 800-63B-4 (2025) sets the rules for this in US government systems:

- a biometric is never an authenticator **on its own**; it may only activate a physical one, such as the phone or a security key;
- the false match rate must be 1 in 10,000 or better **for every demographic group**;
- at most five failed attempts in a row (ten if liveness detection is used) before delays, and comparison should happen **locally** rather than on a central server.

> **Key idea:** to check a claim, one finger may do; to search a watch list of millions you need ten, and staff and queues cost more than the scanners. Fingerprints can be copied from glasses and photos and never changed, so on phones they should only unlock a key held in secure hardware.
