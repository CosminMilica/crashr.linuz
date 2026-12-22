---
title: "Cheat sheet"
order: 7
level: ci-basics
summary: "Section 1 on one page: CI and CD, feedback loops, daily habits, presubmit vs post-submit, CI as alerting and pipeline design rules."
topics: ["cheat sheet"]
---

## What CI is on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/01-01-path-of-a-change.md %}">Path of a change</a></h3>
    <dl>
      <dt>CI</dt><dd>merge small and often; a machine builds and tests every merge</dd>
      <dt>Continuous delivery</dt><dd>always releasable; a human presses the button</dd>
      <dt>Continuous deployment</dt><dd>every green change ships on its own</dd>
      <dt>The path</dt><dd>code, branch, pull request, main, build, staging, production, watch</dd>
      <dt>Build once</dt><dd>promote the tested artifact, never rebuild</dd>
      <dt>CI is not</dt><dd>a tool or a server; it is a habit plus a machine</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/01-02-fast-feedback.md %}">Fast feedback</a></h3>
    <dl>
      <dt>Cost of a bug</dt><dd>grows with every step it survives</dd>
      <dt>Feedback ladder</dt><dd>local, pull request, main, staging, canary, everyone</dd>
      <dt>Canary</dt><dd>new version for a small share of traffic first</dd>
      <dt>Feature flag</dt><dd>ship off, turn on gradually, undo with a switch</dd>
      <dt>Good feedback</dt><dd>visible, actionable, findable, trusted</dd>
      <dt>DORA four keys</dt><dd>deploy frequency, lead time, change failure rate, time to restore</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/01-03-daily-habits.md %}">Daily habits</a></h3>
    <dl>
      <dt>Merge daily</dt><dd>to one main line, from short-lived branches</dd>
      <dt>Self-testing build</dt><dd>one command builds and tests from a clean checkout</dd>
      <dt>Red main</dt><dd>stop and fix, or revert, within minutes</dd>
      <dt>Speed target</dt><dd>result in under about 10 minutes</dd>
      <dt>Honest test</dt><dd>daily merges, automatic builds, quick recovery, trust</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/01-04-presubmit-and-post-submit.md %}">Presubmit &amp; post-submit</a></h3>
    <dl>
      <dt>Presubmit</dt><dd>before merge: only fast, reliable checks</dd>
      <dt>Post-submit</dt><dd>after merge: full and slower checks</dd>
      <dt>Mid-air collision</dt><dd>two green changes that fail together</dd>
      <dt>Merge queue</dt><dd>test on top of main plus the queue; GitHub <code>merge_group</code>, GitLab merge trains</dd>
      <dt>Green head</dt><dd>newest commit that passed everything; cut releases here</dd>
      <dt>Release candidate</dt><dd>green code plus its config, tested as one unit</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/01-05-ci-is-alerting.md %}">CI is alerting</a></h3>
    <dl>
      <dt>Same job</dt><dd>CI alerts before release, monitoring after</dd>
      <dt>Flaky test</dt><dd>a false alarm; measure, quarantine, fix or delete</dd>
      <dt>Fidelity</dt><dd>realistic signals cost more and flake more</dd>
      <dt>100% green</dt><dd>not the goal; triage fast, keep security checks blocking</dd>
      <dt>Actionable</dt><dd>every red has an owner and a way to reproduce</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/01-06-a-good-pipeline.md %}">A good pipeline</a></h3>
    <dl>
      <dt>Qualities</dt><dd>fast, reliable, complete</dd>
      <dt>Order</dt><dd>cheap and fundamental first, expensive later</dd>
      <dt>Parallelism</dt><dd>lint, unit and service tests side by side</dd>
      <dt>Caching</dt><dd>dependencies and layers, keyed by the lockfile</dd>
      <dt>Pipeline as code</dt><dd>workflow file in the repo, reviewed like code</dd>
      <dt>Safe defaults</dt><dd><code>timeout-minutes</code>, <code>concurrency</code>, read-only <code>permissions</code></dd>
    </dl>
  </section>
</div>
