---
title: "Cheat sheet"
order: 10
level: assurance
summary: "Section 28 on one page: why evaluation exists, medical and aviation safety, the Orange Book, FIPS 140 and the Common Criteria, maximum complacency, reliability growth, open source, safety meets security, sustainability and the book's closing thoughts."
topics: ["cheat sheet"]
---

## Assurance & sustainability on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-01-why-evaluate.md %}">Why evaluate</a></h3>
    <dl>
      <dt>Reason</dt><dd>a lemons market: buyers can't see quality</dd>
      <dt>Key question</dt><dd>who orders the test, and who pays for it</dd>
      <dt>Spectrum</dt><dd>from the buyer in charge to CE self-marking</dd>
      <dt>Decay</dt><dd>every fixed standard slowly goes stale</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-02-medical-and-aviation.md %}">Pumps & planes</a></h3>
    <dl>
      <dt>Medical</dt><dd>usability kills (infusion pumps, Therac-25)</dd>
      <dt>Loop</dt><dd>post-market surveillance, not a one-off gate</dd>
      <dt>737 MAX</dt><dd>MCAS and oversight delegated to the maker</dd>
      <dt>New rules</dt><dd>FDA 524B with an SBOM, EU MDR</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-03-orange-fips-cc.md %}">Orange to CC</a></h3>
    <dl>
      <dt>Orange Book</dt><dd>buyer-run; ITSEC let the vendor pick the lab</dd>
      <dt>FIPS 140</dt><dd>tests the hardware, not what runs on it</dd>
      <dt>CC terms</dt><dd>TOE, protection profile, security target, EAL1 to EAL7</dd>
      <dt>Reality</dt><dd>products are certified; security belongs to systems</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-04-maximum-complacency.md %}">Maximum complacency</a></h3>
    <dl>
      <dt>Game</dt><dd>the sponsor shops for the easiest certifier</dd>
      <dt>Result</dt><dd>a liability shield, not a quality signal</dd>
      <dt>Newer schemes</dt><dd>ISO 27001, Cyber Essentials, PSTI, outside ratings</dd>
      <dt>Ask</dt><dd>who benefits from the stamp</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-05-reliability-and-hostile-review.md %}">Growth & review</a></h3>
    <dl>
      <dt>One bug</dt><dd>found fast; many bugs leave a long k/t tail</dd>
      <dt>Arithmetic</dt><dd>MTBF of N hours needs about N hours of testing</dd>
      <dt>Attacker</dt><dd>needs one bug, so out-tests most defenders</dd>
      <dt>Hostile review</dt><dd>fuzzing, bug bounties, testers in parallel</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-06-open-source-and-process.md %}">Open & process</a></h3>
    <dl>
      <dt>Open code</dt><dd>helps attack and defence equally</dd>
      <dt>Deciders</dt><dd>capable effort and who funds it</dd>
      <dt>Since 2020</dt><dd>OpenSSF, OSS-Fuzz, Sovereign Tech Fund</dd>
      <dt>Process</dt><dd>CMM, ISO 9001: a good team beats a certificate</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-07-safety-meets-security.md %}">Safety meets security</a></h3>
    <dl>
      <dt>Difference</dt><dd>safety handles faults; security adds an opponent</dd>
      <dt>Cars</dt><dd>UN R155 and R156 (see section 25)</dd>
      <dt>Dieselgate</dt><dd>the vendor itself can be the opponent</dd>
      <dt>EU law</dt><dd>Cyber Resilience Act, new Product Liability Directive</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-08-sustainability.md %}">Sustainable security</a></h3>
    <dl>
      <dt>Shift</dt><dd>from a certificate at sale to a promise to keep patching</dd>
      <dt>Support period</dt><dd>Sale of Goods Directive, CRA, PSTI, ecodesign</dd>
      <dt>Gap</dt><dd>hardware outlives its software support</dd>
      <dt>Open problems</dt><dd>long-lived equipment, expiring certificates</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/28-09-beyond-computer-says-no.md %}">Beyond 'no'</a></h3>
    <dl>
      <dt>Field grew</dt><dd>technology, incentives, usability, psychology, politics</dd>
      <dt>Watch</dt><dd>complexity, sustainability, politics</dd>
      <dt>Your part</dt><dd>engineers should join the policy debate</dd>
    </dl>
  </section>
</div>
