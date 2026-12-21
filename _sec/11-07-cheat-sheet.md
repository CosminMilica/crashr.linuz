---
title: "Cheat sheet"
order: 7
level: inference-control
summary: "Section 11 on one page: trackers and classical controls, combining and inserting, medical linkage, location and social traces, differential privacy and the anonymity gap."
topics: ["cheat sheet"]
---

## Inference control on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/11-01-trackers.md %}">Queries &amp; trackers</a></h3>
    <dl>
      <dt>Quasi-identifier</dt><dd>harmless alone, identifying together: postcode, birth date, sex</dd>
      <dt>Size control</dt><dd>answer only if the set has between <i>t</i> and <i>N − t</i> records</dd>
      <dt>Tracker</dt><dd>two allowed queries whose difference is one person</dd>
      <dt>Cell suppression</dt><dd>hiding one cell forces hiding a rectangle (2<sup>m</sup> − 1 more)</dd>
      <dt>k-anonymity</dt><dd>each record looks like <i>k</i> − 1 others; fails if they share the secret</dd>
      <dt>Noise</dt><dd>perturbation, tabular adjustment, sampling, swapping: ad hoc before 2006</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/11-02-active-attacks.md %}">Combine &amp; insert</a></h3>
    <dl>
      <dt>Threat model</dt><dd>who queries, what they know, can they write</dd>
      <dt>Narrow case</dt><dd>shares not counts, random drops, shifted timing</dd>
      <dt>Composition</dt><dd>two safe releases can be unsafe together</dd>
      <dt>Active attack</dt><dd>insert a record for the target, watch its pseudonym appear</dd>
      <dt>Structure</dt><dd>a family tree's shape is an identifier</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/11-03-medical-records.md %}">Medical records</a></h3>
    <dl>
      <dt>Linkage attack</dt><dd>join on quasi-identifiers with a voter roll</dd>
      <dt>ZIP + DOB + sex</dt><dd>unique for about 87% of Americans</dd>
      <dt>Stable pseudonym</dt><dd>one known episode unlocks the whole history</dd>
      <dt>HIPAA</dt><dd>Safe Harbor or Expert Determination; narrow scope</dd>
      <dt>care.data</dt><dd>sold widely, abandoned 2016</dd>
      <dt>Now</dt><dd>secure data environments: analyse inside, no copies out</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %}">Traces &amp; graphs</a></h3>
    <dl>
      <dt>AOL, Netflix</dt><dd>search logs and ratings re-identified (2006–08)</dd>
      <dt>Long tail</dt><dd>a few rare choices are a fingerprint</dd>
      <dt>Location</dt><dd>four points single out most people; home + work ≈ unique</dd>
      <dt>Ad ID</dt><dd>an identifier, not an anonymiser</dd>
      <dt>Social graph</dt><dd>shape alone can be matched to a known network</dd>
      <dt>FTC 2024</dt><dd>first bans on selling sensitive location data</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/11-05-differential-privacy.md %}">Differential privacy</a></h3>
    <dl>
      <dt>Reconstruction</dt><dd>many accurate answers rebuild the database</dd>
      <dt>Definition</dt><dd>with or without you, odds differ by at most e<sup>ε</sup></dd>
      <dt>Noise</dt><dd>Laplace, scale = sensitivity / ε</dd>
      <dt>Budget</dt><dd>ε adds up across releases; set by policy</dd>
      <dt>Central / local</dt><dd>trusted curator / noise on each device</dd>
      <dt>Census 2020</dt><dd>TopDown, about ε = 17 for person data</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/11-06-anonymity-gap.md %}">The anonymity gap</a></h3>
    <dl>
      <dt>Privacy set</dt><dd>who you hide from: 100–200 people you know</dd>
      <dt>Anonymity set</dt><dd>who you could be confused with</dd>
      <dt>Tactical</dt><dd>UKAN-style risk management; strategic = DP</dd>
      <dt>ML models</dt><dd>membership inference, training data extraction</dd>
      <dt>GDPR</dt><dd>pseudonymised is still personal; anonymous is out of scope</dd>
      <dt>Alternatives</dt><dd>access control, consent, ethics review, DP synthetic data</dd>
    </dl>
  </section>
</div>
