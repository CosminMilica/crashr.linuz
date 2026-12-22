---
title: "Cheat sheet"
order: 6
level: dependencies
summary: "Section 5 on one page: the network, versions, lockfiles, update bots and cadence."
topics: ["cheat sheet"]
---

## Dependencies on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/05-01-the-network.md %}">The network</a></h3>
    <dl>
      <dt>direct / transitive</dt><dd>what you chose / what they pulled in</dd>
      <dt>diamond</dt><dd>two paths need incompatible versions of one package</dd>
      <dt>escape</dt><dd>move versions, ask upstream, override, patch, drop</dd>
      <dt>before adding</dt><dd>tests? maintainers? break history? who upgrades it?</dd>
      <dt>owner</dt><dd>every important dependency has a named person</dd>
      <dt>in-house code</dt><dd>treat as source control, not versions</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/05-02-versions.md %}">Versions</a></h3>
    <dl>
      <dt><code>MAJOR.MINOR.PATCH</code></dt><dd>breaking, feature, fix: a risk estimate</dd>
      <dt><code>^1.2.3</code></dt><dd>npm and Cargo: <code>&gt;=1.2.3 &lt;2.0.0</code></dd>
      <dt><code>~=1.2</code></dt><dd>pip: <code>&gt;=1.2</code> and same major</dd>
      <dt>Hyrum's Law</dt><dd>every observable behaviour gets relied on</dd>
      <dt>newest match</dt><dd>npm, Cargo, pip, uv: latest inside the ranges</dd>
      <dt>MVS</dt><dd>Go: highest of the stated minimums, deterministic</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/05-03-lockfiles.md %}">Lockfiles</a></h3>
    <dl>
      <dt>manifest</dt><dd>ranges you want</dd>
      <dt>lockfile</dt><dd>exact versions and hashes; commit it for apps</dd>
      <dt><code>npm ci</code></dt><dd>strict npm install</dd>
      <dt><code>uv sync --locked</code></dt><dd>fails if <code>uv.lock</code> is stale</dd>
      <dt><code>cargo build --locked</code></dt><dd>never rewrites <code>Cargo.lock</code></dd>
      <dt>drift check</dt><dd>run the update command, <code>git diff --exit-code</code></dd>
      <dt>libraries</dt><dd>also test the oldest and newest allowed versions</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/05-04-update-bots.md %}">Update bots</a></h3>
    <dl>
      <dt>Dependabot</dt><dd><code>.github/dependabot.yml</code>, built into GitHub</dd>
      <dt>Renovate</dt><dd><code>renovate.json</code>, many platforms, very flexible</dd>
      <dt>group + schedule</dt><dd>fewer, weekly pull requests</dd>
      <dt>cooldown</dt><dd>wait days before adopting a new release</dd>
      <dt>automerge</dt><dd>only low-risk classes, required checks, strong tests</dd>
      <dt>pin actions</dt><dd>bot keeps SHA pins and versions current</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/05-05-staying-current.md %}">Staying current</a></h3>
    <dl>
      <dt>spectrum</dt><dd>never, CVE only, cadence, live at head</dd>
      <dt>cost of delay</dt><dd>changes interact and warnings turn into removals</dd>
      <dt>security fix</dt><dd>days</dd>
      <dt>major update</dt><dd>planned task with an owner</dd>
      <dt>end of life</dt><dd>upgrade runtimes and images before the date</dd>
      <dt>canary</dt><dd>nightly job against upstream main, not required</dd>
      <dt>no follow</dt><dd>replace, vendor or fork</dd>
    </dl>
  </section>
</div>
