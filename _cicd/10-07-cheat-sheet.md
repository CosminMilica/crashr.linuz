---
title: "Cheat sheet"
order: 7
level: static-analysis
summary: "Section 10 on one page: the kinds of tool, the trust rules, the commands and the config keys."
topics: ["cheat sheet"]
---

## Static analysis on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/10-01-the-toolbox.md %}">The toolbox</a></h3>
    <dl>
      <dt>formatter</dt><dd>decides layout; rewrites files</dd>
      <dt>linter</dt><dd>smells and likely bugs; often auto-fixable</dd>
      <dt>type checker</dt><dd>values fit types; very few false positives</dd>
      <dt>SAST</dt><dd>untrusted data reaching a dangerous call</dd>
      <dt>secret scanner</dt><dd>keys and tokens in files and history</dd>
      <dt>where</dt><dd>editor, pre-commit, pull request (the gate), main, scheduled</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/10-02-trust.md %}">Trust</a></h3>
    <dl>
      <dt>effective false positive</dt><dd>a finding nobody acts on</dd>
      <dt>bar for a check</dt><dd>understandable, actionable, low noise, worth it</dd>
      <dt>new findings only</dt><dd>judge the change, not the old code</dd>
      <dt>auto-fix</dt><dd>a machine fixes what a machine can</dd>
      <dt>rollout</dt><dd>report only, tune, clean up, enforce</dd>
      <dt>config</dt><dd>per project, never per person</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/10-03-linters-and-types.md %}">Linters &amp; types</a></h3>
    <dl>
      <dt><code>ruff format --check .</code></dt><dd>CI check for layout</dd>
      <dt><code>ruff check --fix</code></dt><dd>lint and apply safe fixes</dd>
      <dt><code>ruff check --add-noqa</code></dt><dd>baseline old violations</dd>
      <dt><code>mypy</code> + <code>strict = true</code></dt><dd>type check; ratchet with per-module overrides</dd>
      <dt><code>-Werror</code>, <code>-D warnings</code></dt><dd>warnings as errors in CI only</dd>
      <dt>pin versions</dt><dd>a new release adds new rules</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/10-04-pre-commit.md %}">pre-commit</a></h3>
    <dl>
      <dt><code>.pre-commit-config.yaml</code></dt><dd><code>repos</code>, <code>rev</code>, <code>hooks</code>, <code>args</code></dd>
      <dt><code>pre-commit install</code></dt><dd>once per clone</dd>
      <dt><code>pre-commit run --all-files</code></dt><dd>everything; also the CI command</dd>
      <dt><code>pre-commit autoupdate</code></dt><dd>bump revs (<code>--freeze</code> for SHAs)</dd>
      <dt><code>stages: [pre-push]</code></dt><dd>slower checks off the commit path</dd>
      <dt><code>--no-verify</code></dt><dd>skips hooks: CI must repeat them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/10-05-sast-and-secrets.md %}">SAST &amp; secrets</a></h3>
    <dl>
      <dt>source, sink, sanitizer</dt><dd>the three words of taint tracking</dd>
      <dt><code>semgrep scan --config rules/ --error</code></dt><dd>fast YAML rules</dd>
      <dt>CodeQL</dt><dd>database plus queries; deep dataflow</dd>
      <dt><code>gitleaks git .</code> / <code>dir</code></dt><dd>history / plain files</dd>
      <dt><code>gitleaks:allow</code></dt><dd>suppress one finding on its line</dd>
      <dt>leaked secret</dt><dd>revoke and rotate first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/10-06-in-the-pipeline.md %}">In the pipeline</a></h3>
    <dl>
      <dt>one job per tool</dt><dd>parallel; each a required check</dd>
      <dt><code>--baseline-commit</code></dt><dd>Semgrep: only what the PR added</dd>
      <dt>SARIF</dt><dd>result format; upload with <code>upload-sarif</code></dd>
      <dt><code>security-events: write</code></dt><dd>permission for uploads, only on those jobs</dd>
      <dt>scheduled scan</dt><dd>full repo, new rules; tickets not red PRs</dd>
      <dt>suppress with a reason</dt><dd>and review the dismissal count</dd>
    </dl>
  </section>
</div>
