---
title: "Cheat sheet"
order: 7
level: version-control
summary: "Section 2 on one page: source of truth, trunk-based rules, branch protection, flags, release branches and repo layout."
topics: ["cheat sheet"]
---

## Version control on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/02-01-source-of-truth.md %}">Source of truth</a></h3>
    <dl>
      <dt>one repo, one branch</dt><dd>declare it; pipelines read only from it</dd>
      <dt>done</dt><dd>means merged into the default branch</dd>
      <dt>forks, mirrors</dt><dd>copies, never inputs to a release</dd>
      <dt>in the repo</dt><dd>source, tests, pipeline files, Dockerfile, infrastructure code</dd>
      <dt>not in the repo</dt><dd>secrets, build output, big binaries</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/02-02-trunk-based.md %}">Trunk-based</a></h3>
    <dl>
      <dt>WIP is a branch</dt><dd>the longer it lives, the worse the merge</dd>
      <dt>short branches</dt><dd>hours to a day or two, then delete</dd>
      <dt>small changes</dt><dd>one idea per pull request</dd>
      <dt><code>--force-with-lease</code></dt><dd>safe force-push for your own branch</dd>
      <dt>squash and merge</dt><dd>one change = one commit, easy revert</dd>
      <dt>Git Flow</dt><dd>fits versioned releases, drags on continuous delivery</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/02-03-green-trunk.md %}">Green trunk</a></h3>
    <dl>
      <dt>require a PR</dt><dd>no direct pushes to the default branch</dd>
      <dt>required checks</dt><dd>red or missing blocks the merge</dd>
      <dt>approvals, CODEOWNERS</dt><dd>someone else read it</dd>
      <dt>no force push</dt><dd>and apply the rules to admins</dd>
      <dt>merge queue</dt><dd>tests main plus queued PRs; add <code>merge_group</code> to the workflow</dd>
      <dt>signing</dt><dd>proves who, not whether it is good</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/02-04-feature-flags.md %}">Feature flags</a></h3>
    <dl>
      <dt>deploy != release</dt><dd>merge off, turn on later</dd>
      <dt>rollout</dt><dd>1%, then 10%, then 100%</dd>
      <dt>kill switch</dt><dd>turn off instead of rebuilding</dd>
      <dt>test both states</dt><dd>on and off in CI</dd>
      <dt>remove them</dt><dd>owner and date on every flag</dd>
      <dt>fail safe</dt><dd>default to the old behaviour</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/02-05-release-branches.md %}">Release branches</a></h3>
    <dl>
      <dt>when</dt><dd>several versions live at once</dd>
      <dt>cut late</dt><dd>only fixes after the cut</dd>
      <dt>fix on trunk first</dt><dd>then <code>git cherry-pick -x</code></dd>
      <dt>never merge back</dt><dd>release branches end abandoned</dd>
      <dt>tags</dt><dd>annotated, protected, built once: <code>v1.4.1</code></dd>
      <dt><code>git describe --tags</code></dt><dd>nearest tag, commits since, commit id</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/02-06-monorepos.md %}">Monorepos</a></h3>
    <dl>
      <dt>one version</dt><dd>nobody chooses which version of a component to use</dd>
      <dt>affected builds</dt><dd>test only what the diff touches</dd>
      <dt>ownership</dt><dd><code>CODEOWNERS</code> by directory</dd>
      <dt>checkout</dt><dd><code>--filter=blob:none</code>, <code>sparse-checkout</code></dd>
      <dt>many repos</dt><dd>manage upgrades on purpose</dd>
    </dl>
  </section>
</div>
