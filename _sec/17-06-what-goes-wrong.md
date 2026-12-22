---
title: "What goes wrong"
order: 6
level: biometrics
summary: "How biometric systems fail: blunders, changed assumptions, fake and injected samples, unequal error rates, collusion and coercion, misread statistics, templates that leak faces, and humans who defer to machines."
topics: ["presentation attacks", "injection attacks", "birthday paradox", "templates"]
takeaways:
  - "Biometrics break when assumptions shift: attended to unattended, small to national databases, 1:1 verification to 1:N search."
  - "Defend with freshness (random phrases, flashing selfie video), and against injected video with device and camera checks."
  - "Collusion and coercion are real: Alice can degrade her own enrolment, and a finger can be pressed to a phone by force."
  - "At a one-in-a-million false match rate a false pair appears among 1,177 people; requiring both biometrics trades the errors."
  - "Templates are not hashes: hill-climbing on match scores rebuilds a face, so never return scores to untrusted callers."
---

## The usual crop

Biometric systems fail through the same **bugs, blunders and complacency** as everything else:

- A supplier of biometric door systems to thousands of organizations left its database of fingerprints, face photos and passwords open online in 2019 (see [Sandboxes and VMs]({{ site.baseurl }}{% link _sec/06-06-sandboxes-and-vms.md %})).
- Uber lost its London licence in 2019 partly because its photo checks let banned drivers work under other drivers' accounts.
- DNA typing first suffered high false positive rates from careless lab work, which led to miscarriages of justice.

As with fingerprints, a system everyone believes infallible makes its operators careless enough to break it.

Like alarms and seals, biometrics suffer from the **environment**: noise, dirt, vibration and bad lighting; voices change with alcohol and stress. And they break when the assumptions they were built on change:

| From | To | What breaks |
|---|---|---|
| attended | unattended | nobody notices a fake finger or a photo |
| cooperative users | hostile or indifferent ones | people who want to fail, or don't care to pass |
| small database | national scale | rare false matches become certain |
| verification | identification | error rates that were fine for 1:1 are useless for 1:N |
| closed system | open one | anyone can enrol, probe and replay |

## Where attacks hit

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 184" role="img" aria-label="The biometric pipeline: person, sensor, capture app, matcher, decision, with a template store feeding the matcher. Attacks: coercion or collusion at the person; presentation attacks such as moulds, photos and masks at the sensor; injection of virtual camera video into the capture app; hill-climbing on scores returned by the matcher; and theft or substitution of stored templates.">
    <defs><marker id="wrong-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M124 60H158" marker-end="url(#wrong-head)" />
    <path class="edge" d="M280 60H314" marker-end="url(#wrong-head)" />
    <path class="edge" d="M436 60H470" marker-end="url(#wrong-head)" />
    <path class="edge" d="M592 60H626" marker-end="url(#wrong-head)" />
    <path class="edge" d="M532 134V82" marker-end="url(#wrong-head)" />
    <g class="node node--muted"><rect x="4" y="40" width="120" height="40" rx="8" /><text x="64" y="60">person</text></g>
    <g class="node node--proc"><rect x="160" y="40" width="120" height="40" rx="8" /><text x="220" y="60">sensor</text></g>
    <g class="node node--proc"><rect x="316" y="40" width="120" height="40" rx="8" /><text x="376" y="60">app</text></g>
    <g class="node node--proc"><rect x="472" y="40" width="120" height="40" rx="8" /><text x="532" y="60">matcher</text></g>
    <g class="node node--ok"><rect x="628" y="40" width="128" height="40" rx="8" /><text x="692" y="60">decision</text></g>
    <g class="node node--call"><rect x="472" y="136" width="120" height="40" rx="8" /><text x="532" y="156">templates</text></g>
    <text class="edge-label" x="64" y="104">coercion,</text>
    <text class="edge-label" x="64" y="124">collusion</text>
    <text class="edge-label" x="220" y="104">presentation:</text>
    <text class="edge-label" x="220" y="124">mould, photo</text>
    <text class="edge-label" x="376" y="104">injection:</text>
    <text class="edge-label" x="376" y="124">fake camera</text>
    <text class="edge-label" x="610" y="14">hill-climbing</text>
    <text class="edge-label" x="610" y="30">on scores</text>
    <text class="edge-label" x="652" y="150">stolen or</text>
    <text class="edge-label" x="652" y="170">swapped</text>
  </svg>
  <figcaption>Every link from the finger to the yes/no can be attacked, not just the sensor</figcaption>
</figure>

### Fakes and freshness

Most biometrics can be attacked with a **recording**: a fingerprint mould, an iris photo, a voice clip. In South Africa, where fingerprints pay pensions, there are persistent tales of "granny's finger in the pickle jar" being the most valuable thing she left her family. Unattended operation is the hard case. Casual prints on glasses and doorknobs are usually too smudged to use, but a good print is easy to mould, and the attacks do happen.

Defences make the sample **fresh**: an unpredictable phrase to read out, or a selfie video while the phone screen flashes colours, as one version of the UK's post-Brexit settlement app did. This is **presentation attack detection** (PAD), tested under ISO/IEC 30107.

Since the book, remote identity checks (a selfie plus a photo of your ID, to open a bank account or pass a "know your customer" check) have become a major target for a different attack. **Injection** skips the camera entirely: the attacker feeds a deepfake video or a replayed recording into the app through a virtual camera driver, an emulator or a tampered app. The PAD checks never see a physical fake to detect. Defences include checking the integrity of the device and camera and the session metadata; the European standard CEN/TS 18099 (2024) covers injection attack detection.

Freshness matters in forensics too: a print can't be dated. A suspect's print on a bank counter means little if he says he was there last week, unless the branch can show it polishes the counter every evening; then the cleaning routine becomes part of the evidence.

### Unequal error rates

No biometric works equally well for everyone. Manual workers and the elderly have worn fingerprints (some hardened criminals wear theirs on purpose); dark eyes and large pupils give weaker iris codes; people without fingers or eyes can't enrol at all, one reason Aadhaar takes both. The UK Home Office launched a passport photo checker in 2019 knowing it worked badly for people with dark skin.

The book argues that calling such people "goats" is foolish and discriminatory: a system that is, or looks, socially regressive invites principled resistance and legal challenges, and fraudsters can simply pretend to be disabled to get the weaker fallback. NIST's SP 800-63B-4 now requires the false match rate target to hold **for every demographic group**.

### Collusion and coercion

**Collusion.** Alice opens an account, her friend Betty withdraws the money, and Alice complains of theft with a perfect alibi. Besides lending Betty a rubber copy of her finger, Alice can **degrade her own enrolment** so the threshold must be loose: several childish, inconsistent signatures, fingertips worn flat by a fortnight of bricklaying, or enrolling her voice while drunk.

**Coercion.** A biometric can be taken from you. In China, and since 2020 in Hong Kong, police hold an arrested person's finger to the phone or point the phone at their face; resisting means closing your eyes and scrunching your face. Phones now offer a quick way to switch biometrics off until the passcode is entered (holding the side and volume buttons on an iPhone, "lockdown" on Android), and US courts are split on whether forcing a finger onto a phone is constitutional, while a memorized passcode is generally better protected.

## Statistics people get wrong

**The birthday problem.** With a false match rate of one in a million, the chance that **some** pair in the database falsely matches passes one half at only 1,177 people, because 1,177 people make about 692,000 pairs (see [Ideal boxes]({{ site.baseurl }}{% link _sec/05-02-ideal-boxes.md %})). So identification is far harder than verification, and a system built for authentication may fail when used as evidence.

**Combining biometrics doesn't improve everything.** Two tests improve one error rate and worsen the other:

| Rule | False accepts | False rejects | Example |
|---|---|---|---|
| require **both** to match | fall | rise | the EU border plan the book describes: fingerprints **and** face to enter |
| accept **either** | rise | fall | the same plan: fingerprints **or** face to leave |

It is like fitting two burglar alarms: both are less likely to be beaten at once, but you get the false alarms of both.

**Users differ.** Besides "goats" who match badly, there are **lambs** who are easy to impersonate and **wolves** who are good at impersonating others. Test on large, diverse populations before you deploy.

## Templates are not hashes

Vendors claimed that a stored **template** is a one-way summary from which nobody can be identified, so it isn't personal data. Andy Adler showed otherwise with **hill-climbing**: feed a face recognizer an image, read back the match score, tweak the image to raise the score, repeat. The image soon becomes a recognizable picture of the target, good enough to be accepted as them, and the same trick works on fingerprints. Modern face embeddings can also be inverted into recognizable faces.

Consequences:

- Don't return match scores to untrusted callers; limit attempts.
- Treat templates as sensitive personal data. The EU's GDPR counts biometric data used to identify people as a special category, and laws like Illinois' BIPA let people sue over them.
- Remember that you can't revoke a finger or a face. Template protection schemes (standardized in ISO/IEC 24745) store transformed templates that can be re-issued, and matching locally on the device keeps them out of central databases.

## Humans and machines

Humans can't check iris codes at all, so a guard cannot overrule the machine. With faces and prints they can, and the interaction matters. An examiner shown the computer's best candidate is likely to be biased towards it (**automation bias**). The book suggests the system could keep the examiner alert by mixing the best matches with some poor ones. Design biometrics to support human judgement and social norms, rather than treating people as a nuisance that must adapt.

Finally, some people object for reasons of belief: some Christian fundamentalists see biometric marks in the Bible's warnings about the mark of the beast. A system that must serve everyone has to plan for refusals.

> **Key idea:** biometric failures are mostly system failures: unattended sensors fooled by fakes or injected video, error rates that fall unevenly or explode with database size, templates that leak faces, and people who collude, coerce or defer to the machine. Design for attended use, test on diverse populations, and never assume a biometric is infallible.
