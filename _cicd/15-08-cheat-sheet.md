---
title: "Cheat sheet"
order: 8
level: pipeline-threats
summary: "Section 15 on one page: the ten OWASP risks, and for risks 1 to 5 the attack, the check and the fix."
topics: ["cheat sheet"]
---

## Pipeline threats on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/15-01-attack-surface.md %}">Attack surface</a></h3>
    <dl>
      <dt>the question</dt><dd>who can change what the job runs, and what can it reach?</dd>
      <dt>SEC-1 to 5</dt><dd>flow control, identity, dependencies, poisoned pipeline, pipeline access</dd>
      <dt>SEC-6 to 10</dt><dd>credentials, system config, third parties, artifact integrity, logging</dd>
      <dt>Codecov 2021</dt><dd>a tool in the job read all its secrets</dd>
      <dt>tj-actions 2025</dt><dd>moved tags ran malicious code; pin by SHA</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/15-02-flow-control.md %}">Flow control</a></h3>
    <dl>
      <dt>branch rules</dt><dd>protected branches, no bypass list, no force push</dd>
      <dt>review</dt><dd>approvals the author and bots cannot give, stale approvals dismissed</dd>
      <dt><code>CODEOWNERS</code></dt><dd>owners on workflows, deploy config, infrastructure</dd>
      <dt>environments</dt><dd>deploy behind required reviewers and a branch restriction</dd>
      <dt>auto-merge</dt><dd>narrowest case only, checks still required</dd>
      <dt>audit</dt><dd>Legitify or OpenSSF Scorecard across repositories</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/15-03-identities.md %}">Identities</a></h3>
    <dl>
      <dt>kinds</dt><dd>over-permissive, stale, local, external, self-registered, shared</dd>
      <dt>SSO</dt><dd>one identity provider, automatic deprovisioning</dd>
      <dt>tokens</dt><dd>short-lived, scoped, owned; app or access token, not an admin PAT</dd>
      <dt>one per purpose</dt><dd>no shared <code>ci-bot</code> login</dd>
      <dt>routine</dt><dd>inventory, remove, shrink, federate, alert</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/15-04-dependency-chain.md %}">Dependency chain</a></h3>
    <dl>
      <dt>attacks</dt><dd>confusion, hijacking, typosquatting, brandjacking</dd>
      <dt>one source</dt><dd>internal proxy registry, scoped private names</dd>
      <dt>lockfile</dt><dd><code>npm ci</code>, <code>--require-hashes</code>, commit the lock</dd>
      <dt>delay</dt><dd>wait days before new versions (Renovate <code>minimumReleaseAge</code>)</dd>
      <dt>install scripts</dt><dd><code>--ignore-scripts</code>; build job without secrets</dd>
      <dt>config in repo</dt><dd>commit <code>.npmrc</code> and friends</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/15-05-poisoned-pipelines.md %}">Poisoned pipelines</a></h3>
    <dl>
      <dt>D-PPE</dt><dd>attacker edits the workflow file; secrets only on protected branches and environments</dd>
      <dt>I-PPE</dt><dd>attacker edits Makefile, script or tests; secret-free test job, owners on those files</dd>
      <dt>3PE</dt><dd>fork pull request on a public repository</dd>
      <dt><code>pull_request_target</code></dt><dd>never check out or run the PR head</dd>
      <dt>two workflows</dt><dd>unprivileged run, privileged job reads the result as data</dd>
      <dt>fork approval</dt><dd>require approval for outside collaborators</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/15-06-script-injection.md %}">Script injection</a></h3>
    <dl>
      <dt>cause</dt><dd>an expression is pasted into the script before the shell runs it</dd>
      <dt>risky fields</dt><dd>PR and issue titles and bodies, branch names, commit messages, comments</dd>
      <dt>fix</dt><dd><code>env:</code> variable plus a quoted <code>"$VAR"</code></dd>
      <dt>also</dt><dd><code>$GITHUB_ENV</code> and <code>github-script</code> with untrusted text</dd>
      <dt>linters</dt><dd><code>actionlint</code>, <code>zizmor</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/15-07-pipeline-access.md %}">Pipeline access</a></h3>
    <dl>
      <dt>four layers</dt><dd>data, token, host, network</dd>
      <dt>secrets</dt><dd>per job or step, from an environment</dd>
      <dt>token</dt><dd><code>permissions: {}</code> then per job</dd>
      <dt>runners</dt><dd>ephemeral, split by trust level, none self-hosted on public repos</dd>
      <dt>host</dt><dd>no privileged containers, no Docker socket</dd>
      <dt>network</dt><dd>egress allow-list, block the metadata endpoint</dd>
    </dl>
  </section>
</div>
