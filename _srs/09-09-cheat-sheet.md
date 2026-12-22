---
title: "Cheat sheet"
order: 9
level: recovery
summary: "Section 9 on one page: failure causes, fast but gated pushes, clocks, rollback rules, revocation, intended state, restores and emergency access."
topics: ["cheat sheet"]
---

## Recovery on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-01-four-causes.md %}">Four causes</a></h3>
    <dl>
      <dt>random</dt><dd>hardware, power, bit flips; common at scale, silent ones are worst</dd>
      <dt>accidental</dt><dd>good intent, wrong action; more errors as tasks get complex</dd>
      <dt>software</dt><dd>bugs and unchecked automation; look like an attack</dd>
      <dt>malicious</dt><dd>insider or outsider with stolen access, same defences</dd>
      <dt>rule</dt><dd>do not classify in the moment; build one path that works for all</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-02-fast-with-a-brake.md %}">Fast, with a brake</a></h3>
    <dl>
      <dt>build</dt><dd>the push path as fast as an emergency could need</dd>
      <dt>limit</dt><dd>speed with a separate policy, not with tool design</dd>
      <dt>emergency</dt><dd>= normal push, limit raised</dd>
      <dt>rate limiter</dt><dd>small separate service, issues signed short-lived tokens, logs changes</dd>
      <dt>release unit</dt><dd>as small as the change (package, key, flag)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-03-clocks.md %}">Clocks</a></h3>
    <dl>
      <dt>wall-clock time</dt><dd>hidden outside state that breaks recoveries</dd>
      <dt>instead</dt><dd>rates, epochs or version numbers, validity lists</dd>
      <dt>epoch</dt><dd>forward-only integer; you can freeze it</dd>
      <dt>backstop</dt><dd>hard-coded cap, e.g. 1 step per second on a 64-bit value</dd>
      <dt>never</dt><dd>skip certificate validation to get a recovery through</dd>
      <dt>time sync</dt><dd>use authenticated NTP (NTS)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-04-rollback-limits.md %}">Rollback limits</a></h3>
    <dl>
      <dt>dilemma</dt><dd>any rollback reopens holes; no rollback strands you</dd>
      <dt>deny list</dt><dd>fast, for accidents; unzipping and growth are the cost</dd>
      <dt>SVN / MASVN</dt><dd>version floor in component state; raise it one release after the patch proved stable</dd>
      <dt>key rotation</dt><dd>overlap old and new keys, rotate on a schedule</dd>
      <dt>fuses</dt><dd>forward-only; add a small flexible bootloader above</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-05-revocation.md %}">Revocation</a></h3>
    <dl>
      <dt>design</dt><dd>cached list pushed to nodes beats an online check</dd>
      <dt>fail open</dt><dd>never; an attacker can trigger it</dd>
      <dt>hand edits</dt><dd>no; one source of truth, normal rollout</dd>
      <dt>self-check</dt><dd>a host refuses a list that revokes itself</dd>
      <dt>safe replace</dt><dd>write temp file, rename into place</dd>
      <dt>no</dt><dd>special emergency list, no exempt accounts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-06-intended-state.md %}">Intended state</a></h3>
    <dl>
      <dt>state</dt><dd>code version, config, ports, services, firmware, settings</dd>
      <dt>loop</dt><dd>compare, log the deviation, repair</dd>
      <dt>tools</dt><dd>config management, file integrity, GitOps, IaC, immutable images</dd>
      <dt>in memory</dt><dd>restart the service after repairing its files</dd>
      <dt>global services</dt><dd>can build a second instance; test cold start</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-07-restores-and-drills.md %}">Restores &amp; drills</a></h3>
    <dl>
      <dt>backups</dt><dd>separate account, immutable, signature checked at restore</dd>
      <dt>compartments</dt><dd>restore only the broken chunk, with its own checksum</dd>
      <dt>deletions</dt><dd>restores must not bring back destroyed data; key per unit for crypto-shredding</dd>
      <dt>drills</dt><dd>item, tenant, service, whole account; growing scope</dd>
      <dt>runbooks</dt><dd>test them with someone who did not write them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/09-08-emergency-access.md %}">Emergency access</a></h3>
    <dl>
      <dt>minimum</dt><dd>few technologies, as strong as the normal path</dd>
      <dt>credentials</dt><dd>not from SSO; on demand or sealed offline</dd>
      <dt>lifetimes</dt><dd>short ones expire mid-outage; issue when needed</dd>
      <dt>comms</dt><dd>channel with few dependencies, plus an out-of-band fallback</dd>
      <dt>habits</dt><dd>same tools as daily work, practise on a schedule</dd>
    </dl>
  </section>
</div>
