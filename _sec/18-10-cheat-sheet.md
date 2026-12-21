---
title: "Cheat sheet"
order: 10
level: tamper-resistance
summary: "Section 18 on one page: HSMs and their grading, smartcards and the chip arms race, randomness and PUFs, TPMs and enclaves, and what a chip can't fix."
topics: ["cheat sheet"]
---

## Tamper resistance on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-01-guarding-keys.md %}">Guarding keys</a></h3>
    <dl>
      <dt>Goal</dt><dd>keep secrets and enforce rules in hostile hands</dd>
      <dt>Resistant vs evident</dt><dd>key can't be extracted, or extraction is noticed</dd>
      <dt>Users</dt><dd>bank cards, SIMs, pay-TV, TPMs, HSMs, meters, cartridges</dd>
      <dt>Alternatives</dt><dd>physical guards, replication and voting, threshold keys</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %}">Inside an HSM</a></h3>
    <dl>
      <dt>Physical rounds</dt><dd>steal, cut, scrape, remanence, freeze, emissions</dd>
      <dt>Defences</dt><dd>shared control, potting, tamper membranes, sensors</dd>
      <dt>What breaks now</dt><dd>firmware bugs and API attacks with valid commands</dd>
      <dt>Cloud HSM</dt><dd>trust moves to the provider and account permissions</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-03-grading-hsms.md %}">Grading HSMs</a></h3>
    <dl>
      <dt>Attackers</dt><dd>clever outsiders, knowledgeable insiders, funded organisations</dd>
      <dt>FIPS levels</dt><dd>1 none, 2 evident, 3 detect and wipe, 4 full envelope</dd>
      <dt>Level 3.5</dt><dd>the big gap where better products aim</dd>
      <dt>Today</dt><dd>FIPS 140-3; smartcards use Common Criteria, EUCC in the EU</dd>
      <dt>Limit</dt><dd>a certificate covers only its stated boundary</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-04-smartcards.md %}">Smartcards</a></h3>
    <dl>
      <dt>What it is</dt><dd>a whole computer on one chip, run by a possibly hostile reader</dd>
      <dt>Key design</dt><dd>per-card keys; a universal key makes a break a business</dd>
      <dt>Pattern</dt><dd>cheap card carries identity, expensive device stays generic</dd>
      <dt>Interface</dt><dd>ISO 7816 contacts, APDU commands, Java Card apps</dd>
      <dt>Now</dt><dd>eSIM and iSIM, phone secure elements</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-05-chip-arms-race.md %}">The chip arms race</a></h3>
    <dl>
      <dt>Classes</dt><dd>invasive, semi-invasive, non-invasive (local or remote)</dd>
      <dt>Attacks</dt><dd>glitching, probing, FIB, power analysis, lasers, memory readout</dd>
      <dt>Defences</dt><dd>sensors, active meshes, masking, verify before output</dd>
      <dt>Rule</dt><dd>make a break slow, costly and worth only one card</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-06-randomness-and-pufs.md %}">Randomness & PUFs</a></h3>
    <dl>
      <dt>Bad randomness</dt><dd>replays, leaked ECDSA keys, repeated keys</dd>
      <dt>Generators</dt><dd>SP 800-90A/B/C, continuous health tests</dd>
      <dt>Factory keys</dt><dd>generate keys on the chip, not at personalisation</dd>
      <dt>PUF</dt><dd>key from manufacturing variation, so no key at rest</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-07-big-chips.md %}">Big chips</a></h3>
    <dl>
      <dt>Weak edges</dt><dd>protocol, upgrade path, bus, trusted memory, glitches</dd>
      <dt>Strongest</dt><dd>secure elements; then TPMs, phone security chips</dd>
      <dt>Enclaves</dt><dd>SGX and confidential VMs: broken by faults, side channels, bus attacks</dd>
      <dt>TPM bus</dt><dd>a discrete TPM without a PIN can leak the disk key</dd>
      <dt>Rule</dt><dd>one chip's secrets should unlock one device, not the fleet</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-08-beyond-the-chip.md %}">Beyond the chip</a></h3>
    <dl>
      <dt>Trusted interface</dt><dd>the chip signs what malware shows it</dd>
      <dt>Fixes</dt><dd>chip-driven display, second device, origin-bound passkeys</dd>
      <dt>Lemons market</dt><dd>vendors shop for the easiest evaluation</dd>
      <dt>Obscurity</dt><dd>secrecy hides weakness from buyers; attackers start from a retail card</dd>
      <dt>Environment</dt><dd>chips outlive their threat model: updates, PQC, CRA</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/18-09-worth-protecting.md %}">Worth protecting</a></h3>
    <dl>
      <dt>Good jobs</dt><dd>bind to one token, value counters, roots of trust</dd>
      <dt>Also</dt><dd>reduce trust in people, control the factory, spot fakes</dd>
      <dt>Not</dt><dd>magic pixie dust: decide what to stop first</dd>
    </dl>
  </section>
</div>
