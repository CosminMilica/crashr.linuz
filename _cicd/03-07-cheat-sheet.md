---
title: "Cheat sheet"
order: 7
level: code-review
summary: "Section 3 on one page: why review, the loop, small changes, kinds of change, owners and gates, checks and bots."
topics: ["cheat sheet"]
---

## Code review on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/03-01-why-review.md %}">Why review</a></h3>
    <dl>
      <dt>benefits</dt><dd>correctness, comprehension, consistency, shared ownership, knowledge, record</dd>
      <dt>main payoff</dt><dd>readable code and an aligned team, more than bug finding</dd>
      <dt>shift left</dt><dd>a bug costs a comment now, an incident later</dd>
      <dt>machines vs people</dt><dd>style and tests to tools; design, intent, risk to people</dd>
      <dt>code is a liability</dt><dd>ask "do we need it?" first</dd>
      <dt>design</dt><dd>agree it before the PR, not in it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/03-02-review-loop.md %}">The review loop</a></h3>
    <dl>
      <dt>loop</dt><dd>open PR, CI, review, fix, push, approve, merge</dd>
      <dt>self-review</dt><dd>read your own diff before asking anyone</dd>
      <dt>comment</dt><dd>one pass, labelled: question, suggestion, issue, nitpick</dd>
      <dt>every comment</dt><dd>fix it or say why not; PTAL after changes</dd>
      <dt>speed</dt><dd>first response within about a working day</dd>
      <dt>metrics</dt><dd>time to first review, time to merge</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/03-03-small-changes.md %}">Small changes</a></h3>
    <dl>
      <dt>size rule</dt><dd>one purpose, a few hundred lines at most</dd>
      <dt>why</dt><dd>faster, one reviewer, easy to bisect and revert</dd>
      <dt>split</dt><dd>refactor first, vertical slices, expand then contract</dd>
      <dt>feature flag</dt><dd>merge unfinished work switched off</dd>
      <dt>stacked PRs</dt><dd>each on the one below; merge bottom up</dd>
      <dt>description</dt><dd>title (what), why, what not, testing, risk</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/03-04-kinds-of-change.md %}">Kinds of change</a></h3>
    <dl>
      <dt>new code</dt><dd>needed? matches design? small API? tested?</dd>
      <dt>behaviour</dt><dd>tests updated; benchmarks for optimisations</dd>
      <dt>bug fix</dt><dd>fix one thing, add the failing test</dd>
      <dt><code>git revert &lt;sha&gt;</code></dt><dd>undo by a new commit; <code>-m 1</code> for a merge</dd>
      <dt>generated change</dt><dd>check it for your code only</dd>
      <dt>refactor</dt><dd>never mixed with logic changes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/03-05-owners-and-rules.md %}">Owners &amp; rules</a></h3>
    <dl>
      <dt>CODEOWNERS</dt><dd>path pattern, then teams; last match wins</dd>
      <dt>branch protection</dt><dd>PR required, N approvals, owner approval</dd>
      <dt>stale approvals</dt><dd>dismiss them when new commits arrive</dd>
      <dt>required checks</dt><dd>named CI jobs that must pass</dd>
      <dt>merge queue</dt><dd>test the PR as it will be merged; add <code>merge_group</code></dd>
      <dt>sensitive paths</dt><dd>own workflows, deploy and infra code</dd>
      <dt>break-glass</dt><dd>logged bypass for incidents</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/03-06-checks-and-bots.md %}">Checks &amp; bots</a></h3>
    <dl>
      <dt>presubmit</dt><dd>checks run before a human looks</dd>
      <dt>good checks</dt><dd>fast, trusted, required, shown on the line</dd>
      <dt>Renovate / Dependabot</dt><dd>bot PRs under the same gates</dd>
      <dt>auto-merge</dt><dd>patch updates only, with strong tests</dd>
      <dt>AI review</dt><dd>first pass, never the approval</dd>
      <dt>AI-written code</dt><dd>small PRs, tests, author accountable</dd>
    </dl>
  </section>
</div>
