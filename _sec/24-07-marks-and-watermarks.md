---
title: "Marks & watermarks"
order: 7
level: copyright-drm
summary: "Hiding data in data: copyright marks, fingerprints and steganography, copy generation management, embedding techniques, the attacks that broke them, why recognition replaced marking, and AI watermarks today."
topics: ["watermark", "steganography", "fingerprint", "Content ID"]
takeaways:
  - "A fingerprint is a different hidden serial number in each copy; a watermark is a copyright mark that must survive attack."
  - "Stego wants low probability of detection; a copyright mark wants to survive an attacker who knows it is there."
  - "Least-significant-bit hiding is trivial to detect and wipe; robust marks spread a keyed sequence across the content."
  - "Averaging, collusion, StirMark distortion and a public detector used as an oracle broke most schemes."
  - "Recognition (Content ID) and signed provenance (C2PA) proved more practical than invisible ink; a missing mark proves nothing."
---

## What information hiding is for

**Information hiding** puts one piece of data inside another: a secret message in an MP3, a serial number in a video. Hollywood wanted it in the mid-1990s for copyright; the military wanted unobtrusive communication; the public worried about government control of cryptography. The vocabulary:

| Term | Meaning |
|---|---|
| **cover** | the innocent audio, image, video or text that carries the hidden data |
| **watermark** | a copyright message in the content that is hard to remove; it may be visible or not |
| **fingerprint** | a hidden **serial number**, different in each copy, so a leak can be traced to a buyer |
| **steganography** | hiding a message so that its very existence is undetectable |
| **marking key / stego-key** | the secret that selects where and how the data is hidden; needed to read or detect it |

Steganography is the classic **prisoners' problem**: Alice and Bob want to plan an escape, the warden Willie reads everything, and encrypted-looking traffic gets them punished. They must hide the message inside normal-looking text, relying on a shared key, not on Willie being unaware of the method (Kerckhoffs again).

Copyright marking is the same toolbox with a different threat. Stego wants a **low probability of being detected**; a copyright mark wants to **survive an attacker** who knows a mark is there, which costs bandwidth: the mark carries only a few bits. The comparison with electronic warfare (low-probability-of-intercept versus jam-resistant radio) is apt, and spread spectrum came from there.

## Copy generation management

The DVD makers feared the **analogue hole**: video decoded to analogue can be re-recorded, so encryption alone doesn't stop copying. They designed a scheme in which compliant recorders read a mark in the content:

| Mark | Recorder behaviour |
|---|---|
| none | record freely (home video) |
| **copy once** | record, but the copy is marked **copy no more** (broadcast TV) |
| **never copy** | refuse (commercial discs) |

A way to build it with a hash chain: pick a random ticket X, hide **h(h(X))** in the video as the mark; a player needs to be shown **h(X)** to play, and hashes it to check; a recorder needs **X** to record, and then writes only h(X) to the new disc. A "copy once" original becomes a "copy no more" disc, because a copy cannot reveal X.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="A hash chain for copy control. A secret ticket X is hashed to h of X, which is hashed again to h of h of X. The doubly hashed value is hidden in the video as the mark. A player needs h of X to play, and a recorder needs X itself to make one copy, writing only h of X to the copy.">
    <defs><marker id="cgms-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 32H279" marker-end="url(#cgms-head)" />
    <path class="edge" d="M480 32H558" marker-end="url(#cgms-head)" />
    <path class="edge" d="M101 54V84" marker-end="url(#cgms-head)" />
    <path class="edge" d="M380 54V84" marker-end="url(#cgms-head)" />
    <path class="edge" d="M659 54V84" marker-end="url(#cgms-head)" />
    <text class="edge-label" x="240" y="22">hash</text>
    <text class="edge-label" x="519" y="22">hash</text>
    <g class="node node--proc"><rect x="1" y="10" width="200" height="44" rx="8" /><text x="101" y="32">X (ticket)</text></g>
    <g class="node node--proc"><rect x="280" y="10" width="200" height="44" rx="8" /><text x="380" y="32">h(X)</text></g>
    <g class="node node--call"><rect x="559" y="10" width="200" height="44" rx="8" /><text x="659" y="32">h(h(X))</text></g>
    <g class="node node--muted"><rect x="1" y="86" width="200" height="40" rx="8" /><text x="101" y="106">recorder shows X</text></g>
    <g class="node node--muted"><rect x="280" y="86" width="200" height="40" rx="8" /><text x="380" y="106">player shows h(X)</text></g>
    <g class="node node--muted"><rect x="559" y="86" width="200" height="40" rx="8" /><text x="659" y="106">hidden in video</text></g>
  </svg>
  <figcaption>One-way hashing makes "copy once" a one-way step: you can go from X down the chain, never back up</figcaption>
</figure>

The scheme ended up in Blu-ray, which was a pain for developers and a market failure. It also needs a mark detector with **both** a low missed-alarm rate and a low **false-alarm** rate (the ROC trade-off from [Signatures & error rates]({{ site.baseurl }}{% link _sec/17-01-signatures-and-error-rates.md %})): if a player mistakes your child's birthday video for "never copy", you will be tempted to buy a pirate player.

## How to hide data

| Technique | Idea | Weakness |
|---|---|---|
| **least significant bits** | put the data in the noise bits | trivial to detect statistically (those bits stop correlating with the picture), trivial to wipe, killed by lossy compression |
| **key-selected positions** | a key picks the pixels or samples that carry bits (a digital Cardan grille: a mask with holes cut at secret places) | still fragile if the attacker simply overwrites a lot |
| **parity of selected items** | embed one bit as the parity of colour codes at keyed pixels; use only about 1% of the pixels | an attacker who re-embeds with another key damages only 1% of the bits, which an **error-correcting code** repairs |
| **repetition / patchwork** | the key splits pixels into two piles; raise one's brightness and lower the other's; the detector compares the piles | you learn one bit: marked with this key or not |
| **spread spectrum in a transform domain** | add a secret noise-like sequence for each symbol, spread across the whole image or track, in a frequency domain, shaped by **perceptual filtering** (stronger where the eye or ear is least sensitive) | the standard approach; robust to compression, but see below |
| **media specific** | shift text lines by a few hundredths of a millimetre, add faint echoes | less robust and less used |

The pattern matches [Differential power analysis]({{ site.baseurl }}{% link _sec/19-03-timing-and-power.md %}): the detector uses the key to sort the data into two piles and checks whether they are statistically different.

## Attacks on marks

Marking research moved fast in the late 1990s: someone proposed a scheme, someone else broke it the next year. Interest waned after the mid-2000s. What the attacks have in common:

| Attack | Idea |
|---|---|
| **average and subtract** | if every frame carries the same mark, average to find it and subtract it |
| **collusion** | compare several differently marked copies of the same content (even from several players decrypting the same stream) and cancel the differences |
| **small distortion** | resampling, click removal, random jitter in audio |
| **StirMark** | a tiny random stretch, shear or rotation, equivalent to printing and rescanning; broke nearly all schemes of its day and became a benchmark |
| **mosaic** | cut an image into pieces that look the same when reassembled on a page, but no piece triggers a detector |
| **oracle** | given a detector, tweak the image until detection fails |
| **public detection** | if anyone can run the detector, the attacker has an oracle |

Some problems turned out not to be problems. Proving **ownership** in court is easy with contracts and releases, not with technical marks; and mark detection in court means disclosing the key. Marking schemes also tend to end up used against someone other than the intended target.

A famous example: US colour copiers hide a faint **machine identification code** of tiny yellow dots (about a tenth of a millimetre each) in every copy, a hidden serial number that came out in a Dutch court case in 2004 and was decoded by an EFF-led effort. Whistleblowers can now remove it from documents before leaking them, and it is a reminder that **hidden fingerprints in printers and cameras are a privacy issue**, not only a forgery measure.

## Recognition replaced marking

What really ended video marking was not an attack but **latency**: live sport must not lag, and server-side marking of each viewer's stream adds delay. Streaming protocols changed to cut it, and that pushed the industry to look for **recognition** instead of **marking**: fingerprint the content as it is, keep a database, and match uploads against it.

- **Content ID** (YouTube) and similar systems check uploads and live streams against fingerprints of works that rights holders registered. The owner can block, or monetise by taking a share of the ad revenue.
- **Shazam**, bought by Apple in 2017, started as song recognition. **PhotoDNA** recognises known abuse images by perceptual hash, and the same family of techniques is used for other prohibited content.
- **Digimarc**, the best-known marking startup, moved from web crawling for marked images into banknote and packaging marks (euro notes carry such a mark, which scanners and image editors detect).

The trade-off: recognition makes the **platform** the judge. It misses what isn't in the database and can wrongly flag cover versions, parodies or public-domain recordings (see [Policy]({{ site.baseurl }}{% link _sec/24-08-policy-and-accessories.md %})).

*Update:* **forensic watermarking** survives in premium video: studios commonly require a per-viewer or per-session mark for high-value content, and some services avoid the latency problem by streaming two slightly different versions of each segment and letting the order of segments the viewer receives encode their identity.

## Marks for AI-generated content

The old problem has come back as **provenance of synthetic media**. Two families of approach exist:

| Approach | How it works | Strength | Weakness |
|---|---|---|---|
| **signed provenance metadata**, e.g. **C2PA Content Credentials** (an open standard from a coalition including Adobe, Microsoft, the BBC, Intel and Arm) | a cryptographically signed record of who made or edited a file and with which tool, attached to it | tamper-evident; works with a PKI | stripping the metadata is trivial (a screenshot, a re-export), and missing credentials prove nothing |
| **invisible watermark in the content**, e.g. Google DeepMind's **SynthID** for images, audio, video and text | the generator biases its output (pixels, audio samples or word choices) so that a detector with the key can recognise it | survives some compression and cropping | removable by regeneration, heavy editing or paraphrase; detection is probabilistic; works only if the generator cooperates |

Regulators have noticed. The EU **AI Act** requires providers of generative systems to mark outputs in a machine-readable way and requires deployers to disclose deepfakes; the transparency obligations were scheduled to apply from August 2026, and you should check the current state of any amendments.

The lessons of 1998 apply unchanged:

- A watermark gives a **positive** signal only; the absence of a mark proves nothing.
- Anyone who runs their own model (an open-weights model) simply doesn't mark.
- A public detector is an oracle for removal; a secret detector is not much use to the public.
- It is easier to **prove authenticity** (sign at the camera, with a hardware key) than to **prove falsity**, which is why the camera and phone makers joining C2PA matter more than detectors.

> **Key idea:** hiding a mark is easy; hiding it from an attacker who knows the scheme and can distort the content is not. Marking works for tracing (fingerprints) and for cooperating generators, and loses to a determined adversary; recognition of known works and signed provenance proved more practical than invisible ink.
