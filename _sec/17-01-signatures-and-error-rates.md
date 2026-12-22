---
title: "Signatures & error rates"
order: 1
level: biometrics
summary: "What biometrics are, why handwritten signatures still work despite being easy to forge, and the vocabulary of every biometric: false accepts, false rejects, thresholds and the equal error rate."
topics: ["false accept rate", "false reject rate", "equal error rate", "signatures"]
takeaways:
  - "Signatures work through context (liability, intent, rare disputes); examiners erred on 6.5% of samples, untrained people 38%."
  - "A threshold turns a score into yes or no; moving it trades false accepts (fraud) against false rejects (insult)."
  - "The equal error rate is one number for comparing systems, but excluding goats from tests hides who the errors hit."
  - "A 1% error is fine as a filter for human review and a show-stopper at a shop till; biometrics work best attended."
---

## What a biometric is

A **biometric** recognizes a person by measuring something about them:

| Kind | Examples |
|---|---|
| body (anatomy, physiology) | face, fingerprint, iris, hand geometry, vein pattern |
| ingrained skill or behaviour | handwritten signature, typing rhythm, gait |
| a mix of both | voice |

The idea is ancient: the Bible's "shibboleth" story has soldiers telling friend from enemy by accent. What changed in the 21st century is scale:

- **States identify whole populations.** India's Aadhaar holds the fingerprints and iris codes of over a billion residents; passports carry a chip with a face image, and border gates compare it with your live face.
- **Face recognition got good.** Deep neural networks, from about 2012, cut error rates by an order of magnitude, which also made mass surveillance cheap.
- **Phones carry sensors.** Fingerprint and face unlock on billions of phones guard everything people keep on them.

## Signatures: weak, but well embedded

A handwritten signature is easy to forge, yet it has worked for centuries because of the **context** around it:

- **Liability.** Under Britain's Bills of Exchange Act 1882, still echoed in Commonwealth law, a forged signature is void, so the bank carries the risk. That is good for customers, and one reason banks preferred PINs and tokens, where they can more easily blame the customer.
- **Intent is what counts.** In most English-speaking countries a signature means "I agree", so an illiterate person's "X" or a typed name under an email is legally valid unless a specific rule says otherwise.
- **Disputes are rare.** Who did what is usually clear from the circumstances, so the weak mechanism seldom gets tested in court. The real mess is the thicket of national procedures: witnesses, notaries, initials on every page.

How well do people check signatures? In one experiment, professional document examiners misattributed about 6.5% of handwriting samples; untrained people of similar education got about 38% wrong, and paying them did not help. Examiners' errors seem to come from their preconceptions and the context they were given. A shop assistant glancing at a card is far worse.

> **Note:** the card networks made signatures optional at US checkouts in 2018, and contactless payments rarely ask for any. A card signature mainly helped the bank: it hands a thief a specimen to copy, which makes it harder for the real cardholder to disown the forgery.

Laws for electronic signatures followed: the US **ESIGN Act** (2000) made click-to-agree contracts valid, and the EU's **eIDAS** regulation (2014) made member states accept approved electronic signatures, including ones made by cloud signing services. Its 2024 revision (eIDAS 2.0) requires each member state to offer citizens a **European Digital Identity Wallet**, due by the end of 2026.

**Automatic signature verification** began in the 1980s for bank cheque processing: a computer flagged large cheques for a human to compare. Signature **tablets** from the early 1990s also record the pen's dynamics, such as speed and where it lifts, and couriers use them to collect proof of delivery.

## The vocabulary of errors

Every biometric compares a fresh **sample** with a stored **template** and gets a similarity **score**. A **threshold** turns the score into yes or no, and no threshold separates everyone perfectly:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 262" role="img" aria-label="Two overlapping bell curves of match scores: impostors score low, genuine users score high. A vertical threshold line cuts through the overlap. Genuine users below the threshold are false rejects; impostors above it are false accepts. Moving the threshold right gives fewer false accepts and more false rejects.">
    <defs><marker id="sig-axis-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M40 210H730" marker-end="url(#sig-axis-head)" />
    <path class="edge" d="M60 209C150 205 180 66 260 66C340 66 370 205 460 209" />
    <path class="edge" d="M300 209C390 205 420 66 500 66C580 66 610 205 700 209" />
    <path class="edge" d="M380 36V214" stroke-dasharray="5 5" />
    <g class="node node--call"><rect x="200" y="20" width="120" height="32" rx="8" /><text x="260" y="36">impostors</text></g>
    <g class="node node--ok"><rect x="430" y="20" width="160" height="32" rx="8" /><text x="510" y="36">genuine users</text></g>
    <text class="edge-label" x="380" y="28">threshold</text>
    <text class="edge-label" x="316" y="234">false rejects</text>
    <text class="edge-label" x="446" y="234">false accepts</text>
    <text class="edge-label" x="700" y="234">score</text>
    <text class="edge-label" x="380" y="256">move the threshold right: fewer false accepts, more false rejects</text>
  </svg>
  <figcaption>The two curves overlap, so the threshold only chooses which error you get more of</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **enrolment** | capturing a person's biometric and storing a template; some people **fail to enrol** at all |
| **verification** (1:1) | checking a claim: "is this person the Alice they say they are?" |
| **identification** (1:N) | searching a database: "who is this?", or "is this person on the watch list?" |
| **false accept** (FAR, false match rate) | an impostor is accepted; banks call it the **fraud rate** |
| **false reject** (FRR, false non-match rate) | a genuine user is turned away; banks call it the **insult rate** |
| **ROC** (receiver operating characteristic) | the curve of false accepts against false rejects as the threshold moves; the term comes from radar, where too much gain shows only clutter and too little shows nothing |
| **equal error rate** (EER) | the point where the two error rates are equal; a single number for comparing systems |
| **goats** | people whose biometrics don't classify well (worn fingertips, no eyes); often quietly left out of vendors' statistics |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 146" role="img" aria-label="Two rows. Verification: a sample plus a claimed identity is compared with one template, giving accept or reject. Identification: a sample alone is searched against all N templates, giving a list of candidates.">
    <defs><marker id="sig-mode-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="78" width="760" height="62" rx="10" />
    <text class="band-label" x="16" y="37">verify 1:1</text>
    <text class="band-label" x="16" y="109">identify 1:N</text>
    <path class="edge" d="M300 37H348" marker-end="url(#sig-mode-head)" />
    <path class="edge" d="M510 37H558" marker-end="url(#sig-mode-head)" />
    <path class="edge" d="M300 109H348" marker-end="url(#sig-mode-head)" />
    <path class="edge" d="M510 109H558" marker-end="url(#sig-mode-head)" />
    <g class="node node--proc"><rect x="140" y="17" width="160" height="40" rx="8" /><text x="220" y="37">sample + claim</text></g>
    <g class="node node--muted"><rect x="350" y="17" width="160" height="40" rx="8" /><text x="430" y="37">compare to one</text></g>
    <g class="node node--ok"><rect x="560" y="17" width="190" height="40" rx="8" /><text x="655" y="37">accept / reject</text></g>
    <g class="node node--proc"><rect x="140" y="89" width="160" height="40" rx="8" /><text x="220" y="109">sample only</text></g>
    <g class="node node--muted"><rect x="350" y="89" width="160" height="40" rx="8" /><text x="430" y="109">search all N</text></g>
    <g class="node node--call"><rect x="560" y="89" width="190" height="40" rx="8" /><text x="655" y="109">candidate list</text></g>
  </svg>
  <figcaption>Identification makes N comparisons, so it needs far lower error rates than verification</figcaption>
</figure>

Some numbers to calibrate against:

| System | Equal error rate |
|---|---|
| signature tablet, at best | about 1%, and only after excluding goats |
| signature comparison from an image | several percent |
| UK banks' 1990s target for any biometric | 1% fraud rate with 0.01% insult rate: still beyond signatures and fingerprints |

A 1% error is fine as a **filter** that picks cheques for a human to examine. It is a show-stopper at a shop till, where one angry customer in a hundred is too many.

> **Note:** a single error rate hides who the errors fall on. If goats are excluded from the test, the published rate looks better while manual workers, the elderly and disabled people are quietly locked out in real use.

Biometrics usually work best **attended**: helping a guard decide, not replacing the guard.

> **Key idea:** a biometric never says yes or no by itself; a threshold trades false accepts against false rejects, and context such as liability and supervision decides whether the result is good enough. Even forgeable signatures work when the system around them is sound.
