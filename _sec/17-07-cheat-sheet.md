---
title: "Cheat sheet"
order: 7
level: biometrics
summary: "Section 17 on one page: error rates and thresholds, signatures, faces, fingerprints, forensic matching, iris and voice, and how biometric systems fail."
topics: ["cheat sheet"]
---

## Biometrics on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/17-01-signatures-and-error-rates.md %}">Signatures &amp; error rates</a></h3>
    <dl>
      <dt>biometric</dt><dd>body, behaviour or both: face, finger, iris, signature, voice</dd>
      <dt>verify vs identify</dt><dd>1:1 "is this Alice?" vs 1:N "who is this?"</dd>
      <dt>FAR / FRR</dt><dd>false accept (fraud) vs false reject (insult); the threshold trades them</dd>
      <dt>EER</dt><dd>where both rates are equal; signature tablets about 1% at best</dd>
      <dt>signatures</dt><dd>easy to forge, but liability and context make them work</dd>
      <dt>attended</dt><dd>biometrics work best helping a guard, not replacing one</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/17-02-faces.md %}">Faces</a></h3>
    <dl>
      <dt>photo ID</dt><dd>people can't match strangers to photos; the gain is deterrence</dd>
      <dt>difficulty</dt><dd>passport gate &lt; forensic video &lt; crowd vs watch list</dd>
      <dt>deep learning</dt><dd>errors down tenfold since 2012; NIST FRTE measures vendors</dd>
      <dt>uneven errors</dt><dd>false matches vary by group; a match is a lead, not evidence</dd>
      <dt>law</dt><dd>BIPA, Bridges (2020), Clearview fines, EU AI Act bans from 2025</dd>
      <dt>Face ID</dt><dd>3D depth plus PAD; about 1 in a million, worse for siblings</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/17-03-fingerprint-checks.md %}">Fingerprint checks</a></h3>
    <dl>
      <dt>negative claim</dt><dd>"not on your list": watch lists, no double enrolment</dd>
      <dt>positive claim</dt><dd>"I am Alice": doors, welfare, phones</dd>
      <dt>rule of thumb</dt><dd>one finger to verify, ten to search millions</dd>
      <dt>fakes</dt><dd>gelatine moulds, lifted latents, photos, MasterPrint</dd>
      <dt>can't revoke</dt><dd>OPM leaked 5.6 million sets of prints</dd>
      <dt>phones</dt><dd>match in secure hardware; the biometric only unlocks a local key</dd>
      <dt>SP 800-63B-4</dt><dd>never alone; FMR 1 in 10,000 for every group; local matching</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/17-04-prints-in-court.md %}">Prints in court</a></h3>
    <dl>
      <dt>McKie, Mayfield</dt><dd>"certain" 16-point and FBI matches were wrong</dd>
      <dt>Dror</dt><dd>context made experts reverse their own past calls</dd>
      <dt>scale</dt><dd>1 in 10 billion × billions of comparisons = expected false matches</dd>
      <dt>infallibility</dt><dd>breeds carelessness; failure is denied, then explodes</dd>
      <dt>reforms</dt><dd>NAS 2009, PCAST 2016, no "zero error" testimony</dd>
      <dt>blinding</dt><dd>linear sequential unmasking, independent verifiers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/17-05-iris-voice-and-more.md %}">Iris, voice &amp; more</a></h3>
    <dl>
      <dt>iris code</dt><dd>2,048 bits; same eye ~10% differ, other eye ~50%</dd>
      <dt>iris use</dt><dd>lowest false accepts; UAE borders, Aadhaar, World orbs</dd>
      <dt>iris attacks</dt><dd>photos, printed lenses; liveness via pupil wobble</dd>
      <dt>voice</dt><dd>cloned from seconds of audio; NIST forbids voice authentication</dd>
      <dt>deepfake calls</dt><dd>call back on a known number; dual control for payments</dd>
      <dt>DNA</dt><dd>forensic only; twins, lab errors, genealogy databases</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/17-06-what-goes-wrong.md %}">What goes wrong</a></h3>
    <dl>
      <dt>presentation</dt><dd>fake at the sensor; PAD per ISO/IEC 30107</dd>
      <dt>injection</dt><dd>deepfake fed past the camera; CEN/TS 18099</dd>
      <dt>birthday</dt><dd>1 in a million FMR: a false pair likely with 1,177 people</dd>
      <dt>AND / OR</dt><dd>combining lowers one error rate and raises the other</dd>
      <dt>zoo</dt><dd>goats match badly, lambs are easy prey, wolves imitate well</dd>
      <dt>templates</dt><dd>hill-climbing rebuilds faces; hide scores, protect templates</dd>
      <dt>people</dt><dd>collusion, coercion, automation bias, exclusion</dd>
    </dl>
  </section>
</div>
