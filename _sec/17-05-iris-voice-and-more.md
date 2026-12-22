---
title: "Iris, voice & more"
order: 5
level: biometrics
summary: "Iris codes, the most accurate biometric, and where they are used; voice recognition and why AI cloning has broken it; and the other biometrics, from typing rhythm and writing style to DNA."
topics: ["iris codes", "voice cloning", "deepfakes", "DNA"]
takeaways:
  - "Iris codes have the lowest false accept rate of any biometric, but real deployments see false rejects and failed enrolments."
  - "Aadhaar checks every iris code against all others so nobody enrols twice; the harm comes around it, in exclusion."
  - "Voice authentication is effectively broken: clones need seconds of audio, and NIST says voice comparison shall not be used."
  - "Never let a voice or video face authorize money; call back on a known number and require dual control."
  - "DNA is forensic, not access control, and genetic data outlives the firm that promised to guard it."
---

## Iris codes

The coloured ring around your pupil carries a random texture that is, as far as anyone knows, **unique**: different between identical twins and between your own two eyes. It forms before birth through a largely chaotic process, stays stable for life and sits behind the cornea, protected from wear. The US Department of Energy funded the early work to guard places like plutonium stores.

Leonard Flom and Aran Safir patented the idea in 1987; John Daugman made it work in 1993:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="Making and comparing an iris code: an infrared camera takes an eye image; software finds the iris between pupil and eyelids; unwraps it into concentric bands; turns wavelet phase into a 2,048-bit code; and compares two codes by XOR, counting differing bits. Codes from the same eye differ in about 10% of bits, codes from different eyes in about 50%.">
    <defs><marker id="iris-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 30H159" marker-end="url(#iris-head)" />
    <path class="edge" d="M287 30H316" marker-end="url(#iris-head)" />
    <path class="edge" d="M444 30H473" marker-end="url(#iris-head)" />
    <path class="edge" d="M601 30H630" marker-end="url(#iris-head)" />
    <g class="node node--muted"><rect x="4" y="10" width="126" height="40" rx="8" /><text x="67" y="30">eye image</text></g>
    <g class="node node--proc"><rect x="161" y="10" width="126" height="40" rx="8" /><text x="224" y="30">find iris</text></g>
    <g class="node node--proc"><rect x="318" y="10" width="126" height="40" rx="8" /><text x="381" y="30">unwrap</text></g>
    <g class="node node--proc"><rect x="475" y="10" width="126" height="40" rx="8" /><text x="538" y="30">2,048 bits</text></g>
    <g class="node node--ok"><rect x="632" y="10" width="126" height="40" rx="8" /><text x="695" y="30">XOR, count</text></g>
    <text class="edge-label" x="67" y="78">infrared</text>
    <text class="edge-label" x="67" y="98">camera</text>
    <text class="edge-label" x="224" y="78">skip pupil,</text>
    <text class="edge-label" x="224" y="98">lids, lashes</text>
    <text class="edge-label" x="381" y="78">concentric</text>
    <text class="edge-label" x="381" y="98">bands</text>
    <text class="edge-label" x="538" y="78">wavelet</text>
    <text class="edge-label" x="538" y="98">phase</text>
    <text class="edge-label" x="695" y="78">same eye ~10%</text>
    <text class="edge-label" x="695" y="98">other eye ~50%</text>
  </svg>
  <figcaption>Comparing two codes is just counting the bits that differ, which is fast enough to search huge databases</figcaption>
</figure>

| Strength | Weakness |
|---|---|
| lowest false accept rate of any biometric: zero in US and UK government tests; equal error rate better than one in a million | false rejects in the field: 6% in a 2002 US defence trial, 4% (9% for disabled users) in a 2005 UK Passport Office trial |
| matching is simple and fast, unlike aligning fingerprint minutiae | 10% failed to enrol in that UK trial, more among black users, over-60s and disabled people; dark eyes and large pupils give poorer codes |
| the key patents expired, so products got cheaper | eyelashes, glasses, even hangovers hide the iris; some people dislike infrared in their eyes |
| humans can't match irises, so no guard bias | humans can't check the machine either; capture at a distance makes covert collection possible |

**Deployments.** The United Arab Emirates has scanned arriving visitors since 2003 to catch expelled people returning with new, corruptly obtained passports; it has stopped hundreds of thousands. India's **Aadhaar** scanned the irises and fingerprints of over a billion residents and checked every iris code against all the others to ensure that nobody enrolled twice; each person gets a 12-digit number. It now covers over 1.3 billion people. In 2018 India's Supreme Court upheld it for welfare and tax but struck down compulsory use by private firms, such as banks and phone companies. The main harms come **around** the system rather than through it: people excluded when authentication fails, or pushed to enrol for services that should not need it.

**Attacks.** A photo of the iris fools cheap unattended terminals. Better ones check liveness, for instance **hippus**, the pupil's natural size wobble at about 0.5 Hz; attackers could answer with irises printed on contact lenses. At UAE borders, returning deportees used atropine eye drops to dilate their pupils, so suspects are now held until their eyes return to normal.

**World (formerly Worldcoin)**, launched in 2023, pays people in crypto tokens to have an "Orb" scan their irises, to prove they are a unique human online. Regulators pushed back: Kenya suspended it in 2023 and its High Court ordered the data deleted in 2025; Spain, Portugal and Hong Kong stopped scanning in 2024; Bavaria's data protection authority ordered GDPR-compliant deletion; Indonesia suspended it in 2025.

> **Note:** iris codes are the one biometric that, used properly, can tell you the person in front of you is the same human who enrolled, with essentially no false accepts. That is exactly what makes a central iris database so powerful, and so sensitive.

## Voice

**Speaker recognition** identifies *who* is talking; speech recognition, which transcribes *what* is said, must ignore exactly the quirks speaker recognition amplifies. Systems differ in whether the phrase is fixed, how noisy the line is and whether they verify one claim or search many voices.

Uses: **forensic phonology** (matching a recorded bomb threat to suspects), telephone banking, military identification, and checking that people under reporting duties or court orders are where they should be. A BBC reporter's non-identical twin got into his account through a bank's new voice ID in 2017.

Faking voices is old: in the 1990s, US surveillance aircraft could splice intercepted enemy radio into new, deceptive messages. **Deepfake** software made it easy, and in 2019 criminals used a cloned chief executive's voice to get another executive to pay €220,000.

Since the book, voice authentication has effectively broken:

- AI tools clone a voice from seconds of public audio. In 2023 a journalist used a free one to get into his own bank account through its voice ID.
- In early 2024 an employee of the engineering firm Arup in Hong Kong paid out about US$25 million after a **video call** in which the chief financial officer and colleagues were all deepfakes.
- The US FCC ruled in 2024 that AI-generated voices in robocalls fall under its robocall ban, after a fake President Biden call to New Hampshire voters.
- NIST's SP 800-63B-4 (2025) says voice comparison **shall not** be used for authentication.

> **Note:** reading out a random challenge phrase used to stop recorded replays; real-time voice cloning defeats it. Treat a voice or a video face as unauthenticated: confirm payments by calling back on a known number, use a second channel, and require dual control for large transfers.

## Other biometrics

| Biometric | Status |
|---|---|
| typing rhythm (**keystroke dynamics**) | failed as a 1980s login product; descends from wartime spotting of radio operators by their Morse "fist"; now used passively, with mouse and touch behaviour, in bank fraud detection |
| vein patterns | worst in the 2001 UK tests, but palm and finger vein readers later became common at Japanese bank ATMs |
| hand geometry | used at some airports; descends from 19th-century **Bertillonage**, which measured criminals' bodies |
| **stylometry** (writing style) | identifies authors of text and even of code; used on crime and extremist forums and against plagiarism. People can disguise their style if they try, though the disguise itself can often be detected; language models now make rewriting in another voice trivial |
| face heat maps, ear shape, gait, lip prints, heartbeat (ECG), scent | proposed or niche |

**DNA** is a forensic and paternity tool, far too slow for access control. Identical twins share it. It reveals ever more about you and your relatives, and it fails through people and process: sloppy labs caused false matches, and the UK's national database once had wrong or misspelled names on about half a million of its roughly six million records. In 2008 the European Court of Human Rights ruled against the UK keeping innocent people's DNA indefinitely. Consumer genealogy sites became a police tool: the "Golden State Killer" was found through GEDmatch in 2018. GEDmatch made police matching opt-in in 2019, but later that year a Florida detective got a warrant to search its whole database anyway. In 2023 attackers using reused passwords scraped ancestry data on millions of 23andMe users, and in 2025 the company went bankrupt and its genetic database was sold, showing how such data can outlive the firm that promised to guard it.

> **Key idea:** iris codes are the most accurate biometric and power the largest identity schemes, which is why regulators watch who collects them. Voice, once a convenient phone check, is now trivially cloned; never let a voice or a face on a call authorize money on its own.
