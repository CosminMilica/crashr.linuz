---
title: "Cheat sheet"
order: 4
level: chrome-security
summary: "A one-page recap of the Chrome security team case study: team growth, shared ownership, speed, defense in depth and openness."
topics: ["cheat sheet", "security team", "defense in depth"]
---

## Chrome security team on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/19-01-growing-a-team.md %}">Growing a team</a></h3>
    <dl>
      <dt>v0.1</dt><dd>no team at launch, bugs at launch are expected</dd>
      <dt>v1.0</dt><dd>dedicated team when real usage grows</dd>
      <dt>v2.0</dt><dd>reward program floods you with reports: fix bugs yourself</dd>
      <dt>v3.0</dt><dd>write down a mission, principles and focus areas</dd>
      <dt>hybrid team</dt><dd>security engineers write code, not only reports</dd>
      <dt>hiring</dt><dd>mixed backgrounds, everyone interviews, work in the open</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/19-02-shared-ownership.md %}">Shared ownership</a></h3>
    <dl>
      <dt>own vs enable</dt><dd>you cannot own all security: build habits and defaults</dd>
      <dt>paved path</dt><dd>safe libraries make the safe way the easy way</dd>
      <dt>fuzzing</dt><dd>give every engineer a fuzzer; run contests and tutorials</dd>
      <dt>recognition</dt><dd>thank visible security work, tie it to careers</dd>
      <dt>usable security</dt><dd>silent updates, safe defaults, easy safe choice</dd>
      <dt>blind spot</dt><dd>experts forget what users find hard: hire UX research</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/19-03-speed-depth-openness.md %}">Speed, depth, openness</a></h3>
    <dl>
      <dt>speed</dt><dd>automatic updates, staged rollouts, release owners</dd>
      <dt>depth</dt><dd>assume bugs: sandbox, then site isolation</dd>
      <dt>look ahead</dt><dd>invest before attackers shift targets</dd>
      <dt>long projects</dt><dd>they overrun: report progress, show side benefits</dd>
      <dt>memory safety</dt><dd>Rule of 2, safer languages for new code</dd>
      <dt>transparency</dt><dd>disclose fixes, no silent patches, credit researchers</dd>
    </dl>
  </section>
</div>
