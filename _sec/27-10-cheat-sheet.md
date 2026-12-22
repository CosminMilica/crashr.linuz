---
title: "Cheat sheet"
order: 10
level: secure-development
summary: "Section 27 on one page: risk registers, safety methods, threat modelling, protection goals and process, the SDL and SaaS, DevSecOps and the supply chain, the vulnerability cycle, organisational risk and the team."
topics: ["cheat sheet"]
---

## Secure development on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-01-risk-register.md %}">Risk register</a></h3>
    <dl>
      <dt>Register</dt><dd>seriousness × probability, every risk has an owner</dd>
      <dt>ALE</dt><dd>annual loss expectancy: a tool for argument, not a measurement</dd>
      <dt>Watch for</dt><dd>correlated risks, and numbers that are guesses or politics</dd>
      <dt>Drivers</dt><dd>NIS2, DORA, NIST CSF 2.0 (adds Govern), insurance</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-02-safety-methods.md %}">Safety methods</a></h3>
    <dl>
      <dt>First</dt><dd>design the hazard out where you can</dd>
      <dt>Top-down</dt><dd>fault trees and threat trees from unacceptable outcomes</dd>
      <dt>Bottom-up</dt><dd>FMEA from each component's failure modes</dd>
      <dt>Safety case</dt><dd>records why you believe the system is safe</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-03-threat-models.md %}">Threat models & numbers</a></h3>
    <dl>
      <dt>Method</dt><dd>assets on both sides, attack paths, STRIDE at each barrier</dd>
      <dt>Hard truths</dt><dd>stress breaks people, redundancy masks faults</dd>
      <dt>Opponent</dt><dd>chooses the moment of failure</dd>
      <dt>Scoring</dt><dd>weigh CVSS by EPSS, KEV and your own assets</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-04-goals-and-methods.md %}">Goals & methods</a></h3>
    <dl>
      <dt>Goals</dt><dd>by risk and reward; too tight is a failure too</dd>
      <dt>Waterfall</dt><dd>for requirements that are known and fixed</dd>
      <dt>Iterative</dt><dd>spiral and agile, backed by regression tests</dd>
      <dt>Always</dt><dd>solve the worst problem you face first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-05-sdl-gates-saas.md %}">SDL, gates & SaaS</a></h3>
    <dl>
      <dt>SDL</dt><dd>a security task and a gate at every stage</dd>
      <dt>Fix</dt><dd>the class, not just the bug</dd>
      <dt>SaaS</dt><dd>canary releases, staged rollout, fast rollback</dd>
      <dt>Lesson</dt><dd>CrowdStrike 2024: an update sent to everyone at once</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-06-devsecops.md %}">DevSecOps</a></h3>
    <dl>
      <dt>Shift left</dt><dd>security checks run in the pipeline</dd>
      <dt>Supply chain</dt><dd>SBOMs, SLSA provenance, Sigstore signing</dd>
      <dt>Wake-up call</dt><dd>SolarWinds 2020: a rigged build</dd>
      <dt>Learning</dt><dd>blameless postmortems; beware managing to the metrics</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %}">Vulnerability cycle</a></h3>
    <dl>
      <dt>Chain</dt><dd>finder, coordinator, vendor, downstream maker, customer</dd>
      <dt>CVE</dt><dd>IDs from CNAs, scored by CVSS, listed in NVD and EUVD</dd>
      <dt>Disclosure</dt><dd>coordinated, with an embargo</dd>
      <dt>Response</dt><dd>monitor, repair, distribute, reassure</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-08-organisational-risk.md %}">Mismanaged risk</a></h3>
    <dl>
      <dt>Root cause</dt><dd>organisational, more often than technical</dd>
      <dt>Size</dt><dd>communication cost grows much faster than headcount</dd>
      <dt>Traps</dt><dd>box-ticking, unaccountable decisions, risk dumped on others</dd>
      <dt>Ask</dt><dd>who gets blamed, who learns, does the board care</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/27-09-the-team.md %}">The team</a></h3>
    <dl>
      <dt>Layers</dt><dd>basics for all, a champion per team, deep specialists</dd>
      <dt>Tools</dt><dd>memory-safe languages, maintained crypto libraries</dd>
      <dt>Culture</dt><dd>never fix bugs quietly; engineers can admit mistakes</dd>
      <dt>People</dt><dd>diverse teams, a career structure for strong coders</dd>
    </dl>
  </section>
</div>
