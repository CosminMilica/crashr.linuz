---
title: "Cheat sheet"
order: 7
level: unit-tests
summary: "Section 7 on one page: the rules for unit tests that stay useful."
topics: ["cheat sheet"]
---

## Unit tests on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/07-01-unchanging-tests.md %}">Unchanging tests</a></h3>
    <dl>
      <dt>brittle</dt><dd>fails on a harmless change</dd>
      <dt>unclear</dt><dd>fails and nobody knows why</dd>
      <dt>refactoring</dt><dd>no existing test may change</dd>
      <dt>feature, bug fix</dt><dd>only add tests</dd>
      <dt>behaviour change</dt><dd>the only reason to edit old tests</dd>
      <dt>sentence</dt><dd>"this test fails only if a user would notice"</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/07-02-public-api.md %}">The front door</a></h3>
    <dl>
      <dt>public API</dt><dd>call the code as its users do</dd>
      <dt>private helper</dt><dd>test it through its caller</dd>
      <dt>unit</dt><dd>what others use without asking the owners</dd>
      <dt>Go</dt><dd>external <code>_test</code> package</dd>
      <dt>hard to call</dt><dd>split the unit or improve the API</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/07-03-state-not-interactions.md %}">State, not calls</a></h3>
    <dl>
      <dt>state test</dt><dd>check the result afterwards</dd>
      <dt>interaction test</dt><dd>check calls on collaborators</dd>
      <dt>default</dt><dd>state first, real objects first</dd>
      <dt>mock call check</dt><dd>passes on bugs, fails on refactors</dd>
      <dt>exception</dt><dd>the call is the requirement (one email sent)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/07-04-behaviours.md %}">Behaviours</a></h3>
    <dl>
      <dt>one test</dt><dd>one behaviour, not one method</dd>
      <dt>given, when, then</dt><dd>arrange, act, assert, in that order</dd>
      <dt>one when</dt><dd>a second action means a second test</dd>
      <dt>name</dt><dd>subject, outcome, condition</dd>
      <dt>the word "and"</dt><dd>in a name means two tests</dd>
      <dt><code>--junitxml</code></dt><dd>send names to the CI report</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/07-05-clear-tests.md %}">Clear tests</a></h3>
    <dl>
      <dt>complete</dt><dd>all the facts are in the test body</dd>
      <dt>concise</dt><dd>nothing irrelevant is</dd>
      <dt>logic</dt><dd>no <code>if</code>, loops or computed answers</dd>
      <dt>expected value</dt><dd>write it out as a literal</dd>
      <dt>message</dt><dd>expected, actual, input</dd>
      <dt>compare values</dt><dd><code>assert a == b</code>, not <code>assert ok(a)</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/07-06-damp-not-dry.md %}">DAMP, not DRY</a></h3>
    <dl>
      <dt>DAMP</dt><dd>descriptive and meaningful phrases</dd>
      <dt>builder</dt><dd>defaults for noise, explicit values that matter</dd>
      <dt>fixture</dt><dd>build objects, never hide asserted data</dd>
      <dt>parametrize</dt><dd>table of literal rows, ids per row</dd>
      <dt>helper</dt><dd>assert one conceptual fact</dd>
      <dt>audit</dt><dd>mutation tests, random order, parallel runs</dd>
    </dl>
  </section>
</div>
