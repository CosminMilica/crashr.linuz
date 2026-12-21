---
title: "Cheat sheet"
order: 8
level: boundaries
summary: "Section 10 on one page: lateral walls, lattices, wildlife data, medical privacy, health IT failures, consent and the Chinese Wall."
topics: ["cheat sheet"]
---

## Boundaries on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/10-01-sideways-walls.md %}">Sideways walls</a></h3>
    <dl>
      <dt>Multilevel</dt><dd>stop information flowing down</dd>
      <dt>Multilateral</dt><dd>stop it flowing across, between peers</dd>
      <dt>Scaling harm</dt><dd>centralising raises value and number of people with access at once</dd>
      <dt>Boundary kinds</dt><dd>organisational, relationship-based, mixed, volumetric</dd>
      <dt>Side channels</dt><dd>billing and metadata leak across walls</dd>
      <dt>Hard part</dt><dd>MLS: mechanism; lateral: policy and incentives</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/10-02-compartments.md %}">Compartments</a></h3>
    <dl>
      <dt>Label</dt><dd>level + set of codewords, e.g. (TOP SECRET, {CRYPTO})</dd>
      <dt>Dominates</dt><dd>level at least as high and codewords a superset</dd>
      <dt>Lattice</dt><dd>any two labels have a least upper and greatest lower bound</dd>
      <dt>BLP on a lattice</dt><dd>read what you dominate; no flow between incomparable labels</dd>
      <dt>MAC's limit</dt><dd>separates well; can't combine or sanitise</dd>
      <dt>Insiders</dt><dd>Ames, Snowden, Vault 7, Discord leaks: admins see across walls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/10-03-wildlife-data.md %}">Wildlife data</a></h3>
    <dl>
      <dt>Opponents</dt><dd>poachers, organised crime, corrupt officials, ex-rangers</dd>
      <dt>Goal</dt><dd>no actionable intelligence: species A at place X at time T</dd>
      <dt>Aggregates</dt><dd>models and collections are more sensitive than single sightings</dd>
      <dt>Controls</dt><dd>per species, place and volume; blur public coordinates</dd>
      <dt>Access levels</dt><dd>core team, admins, staff, citizens (assume poachers)</dd>
      <dt>Peer audit</dt><dd>species and place groups see who read their data</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/10-04-medical-privacy.md %}">Medical privacy</a></h3>
    <dl>
      <dt>Law</dt><dd>HIPAA in the US; GDPR special category in the EU; UK GDPR + DPA 2018</dd>
      <dt>I v Finland</dt><dd>staff outside a patient's care must be unable to open the record</dd>
      <dt>Privacy = safety</dt><dd>fear of disclosure keeps people from treatment</dd>
      <dt>Threats</dt><dd>targeted, bulk, accidental, ransomware</dd>
      <dt>Record</dt><dd>largest set of facts the same people may see</dd>
      <dt>BMA rule 7</dt><dd>copy A to B only if B's ACL is within A's</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/10-05-health-it-failures.md %}">Health IT failures</a></h3>
    <dl>
      <dt>Hastings</dt><dd>roles by ward and department; break-the-glass with notification</dd>
      <dt>Small TCB</dt><dd>failed: vendor code and a flaky admin system</dd>
      <dt>NPfIT</dt><dd>about £10bn; RBAC + relationship + one record leaks everything</dd>
      <dt>Emergency records</dt><dd>widely visible, little used, abused by browsers</dd>
      <dt>Central systems</dt><dd>fail rarer but bigger: WannaCry, Synnovis</dd>
      <dt>care.data</dt><dd>HES sold, re-identifiable; scrapped 2016</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/10-06-consent-and-ethics.md %}">Consent &amp; ethics</a></h3>
    <dl>
      <dt>FHIR apps</dt><dd>data leaves HIPAA once it reaches an app; all or nothing</dd>
      <dt>TRE</dt><dd>code goes in, only statistics come out</dd>
      <dt>Opt-out</dt><dd>one, stable, honoured; UK national data opt-out</dd>
      <dt>EHDS</dt><dd>EU access bodies, secure environments, opt-out of secondary use</dd>
      <dt>Transparency</dt><dd>let patients see who looked at their record</dd>
      <dt>Ethics</dt><dd>respect, rights, participation, accountability; beware ethics washing</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/10-07-care-and-chinese-walls.md %}">Care &amp; Chinese walls</a></h3>
    <dl>
      <dt>Metadata</dt><dd>"known to social services" stigmatises by itself</dd>
      <dt>Integrity</dt><dd>a note in one profession's system is a diagnosis in another's</dd>
      <dt>Conflict class</dt><dd>companies that compete: banks, oil firms</dd>
      <dt>Read rule</dt><dd>first read in a class walls off the rest of it</dd>
      <dt>Write rule</dt><dd>no writing while you can read another firm's data</dd>
      <dt>Cooling-off</dt><dd>walls expire; too short a period is the classic failure</dd>
    </dl>
  </section>
</div>
