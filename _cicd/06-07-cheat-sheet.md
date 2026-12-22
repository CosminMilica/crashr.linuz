---
title: "Cheat sheet"
order: 7
level: testing
summary: "Testing basics on one page: sizes, scopes, the pyramid, coverage and the habits of a healthy suite."
topics: ["cheat sheet"]
---

## Testing basics on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/06-01-why-test.md %}">Why test</a></h3>
    <dl>
      <dt>Purpose</dt><dd>confidence to change code, not only bug catching</dd>
      <dt>Late bugs</dt><dd>cost grows with each stage they pass</dd>
      <dt>Loop</dt><dd>write, run, react: seconds locally, minutes in CI</dd>
      <dt>Trust</dt><dd>slow or flaky suites get bypassed</dd>
      <dt>Test</dt><dd>one behaviour, one input, one output, controlled environment</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/06-02-size-and-scope.md %}">Size &amp; scope</a></h3>
    <dl>
      <dt>Small</dt><dd>one process, no I/O, no sleeping</dd>
      <dt>Medium</dt><dd>one machine, localhost, local DB</dd>
      <dt>Large</dt><dd>several machines</dd>
      <dt>Narrow / broad</dt><dd>how much code the test vouches for</dd>
      <dt>Label sizes</dt><dd><code>pytest -m</code>, <code>go test -short</code>, JUnit tags</dd>
      <dt><code>needs:</code></dt><dd>run cheap jobs first, gate expensive ones</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/06-03-test-pyramid.md %}">The pyramid</a></h3>
    <dl>
      <dt>Shape</dt><dd>many small, some medium, few large</dd>
      <dt>Rule of thumb</dt><dd>about 80/15/5 by count, a start not a law</dd>
      <dt>Ice-cream cone</dt><dd>top-heavy, slow and flaky</dd>
      <dt>Hourglass</dt><dd>no tests between components</dd>
      <dt>Bug at the top</dt><dd>add the narrowest test that catches it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/06-04-healthy-suites.md %}">Healthy suites</a></h3>
    <dl>
      <dt>Beyoncé rule</dt><dd>if you care about it, test it</dd>
      <dt>Bug fix</dt><dd>failing test first, then the fix</dd>
      <dt>Failure paths</dt><dd>errors, boundaries, empty and bad input</dd>
      <dt>Brittle</dt><dd>breaks on refactoring: test behaviour</dd>
      <dt>Flaky</dt><dd>same code, two results: quarantine, find the cause</dd>
      <dt>Retries</dt><dd>hide flakiness, so report them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/06-05-coverage.md %}">Coverage</a></h3>
    <dl>
      <dt>Measures</dt><dd>lines or branches that ran</dd>
      <dt>Does not measure</dt><dd>whether results were checked</dd>
      <dt>Use</dt><dd>find untested code, review patch coverage</dd>
      <dt>Gate</dt><dd>modest floor, never a target</dd>
      <dt>Tools</dt><dd><code>pytest-cov</code>, JaCoCo, <code>c8</code>, <code>go test -cover</code></dd>
      <dt>Mutation</dt><dd>PIT, Stryker, mutmut: would a bug be caught?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/06-06-testing-culture.md %}">Testing culture</a></h3>
    <dl>
      <dt>Review</dt><dd>tests read first, missing tests need a reason</dd>
      <dt>CI</dt><dd>required check, red main fixed first</dd>
      <dt>Ownership</dt><dd>CODEOWNERS for tests, flaky tests assigned</dd>
      <dt>Hard to test</dt><dd>a design smell</dd>
      <dt>Humans</dt><dd>exploratory testing; no manual regression</dd>
    </dl>
  </section>
</div>
