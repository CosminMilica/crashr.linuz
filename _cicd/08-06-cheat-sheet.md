---
title: "Cheat sheet"
order: 6
level: test-doubles
summary: "Section 8 on one page: the kinds of double, when to use each, and the rules that keep tests honest."
topics: ["cheat sheet"]
---

## Test doubles on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/08-01-seams.md %}">Seams</a></h3>
    <dl>
      <dt>test double</dt><dd>stand-in for a dependency: fast, controllable, safe</dd>
      <dt>fake</dt><dd>small working version, not for production</dd>
      <dt>stub</dt><dd>hard-coded answer or error</dd>
      <dt>interaction check</dt><dd>asserts a call and its arguments</dd>
      <dt>seam</dt><dd>place to swap a dependency; best is a constructor argument</dd>
      <dt>fidelity</dt><dd>how closely the double matches the real thing</dd>
      <dt><code>mock.patch</code></dt><dd>patch the name where it is used, not where it is defined</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/08-02-real-first.md %}">Real first</a></h3>
    <dl>
      <dt>classical</dt><dd>real collaborators by default; recommended</dd>
      <dt>mockist</dt><dd>double everything; tests copy the implementation</dd>
      <dt>value objects</dt><dd>never double them</dd>
      <dt>3 questions</dt><dd>fast enough? deterministic? easy to build?</dd>
      <dt>double the cause</dt><dd>clock, network, randomness; keep the rest real</dd>
      <dt>rule</dt><dd>use the real one until it hurts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/08-03-fakes.md %}">Fakes</a></h3>
    <dl>
      <dt>contract</dt><dd>match the API's promises, not its speed or storage</dd>
      <dt>fail fast</dt><dd>raise on features the fake lacks</dd>
      <dt>contract tests</dt><dd>one suite, run against real and fake</dd>
      <dt>owner</dt><dd>the team of the real service writes the fake</dd>
      <dt>placement</dt><dd>fake at the root; adapter class around foreign APIs</dd>
      <dt>emulators</dt><dd>LocalStack, vendor sandboxes: useful, not identical</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/08-04-stubs-and-mocks.md %}">Stubs &amp; mocks</a></h3>
    <dl>
      <dt><code>return_value</code></dt><dd>fixed answer from a stub</dd>
      <dt><code>side_effect</code></dt><dd>raise an error or return a sequence</dd>
      <dt><code>create_autospec</code></dt><dd>double with the real signatures</dd>
      <dt>state test</dt><dd>assert on result or stored data; preferred</dd>
      <dt>interaction test</dt><dd>only for side effects, call counts, no-state cases</dd>
      <dt>change-detector</dt><dd>a test that fails on any code change; avoid</dd>
      <dt>overspecify</dt><dd>check only the arguments the behaviour needs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/08-05-choosing.md %}">Choosing</a></h3>
    <dl>
      <dt>order</dt><dd>real, fake, stub, interaction check</dd>
      <dt>clock seam</dt><dd>inject a clock interface; advance it in tests</dd>
      <dt><code>httptest</code></dt><dd>Go in-process test server for HTTP clients</dd>
      <dt>CI</dt><dd>doubles make unit tests hermetic; larger tests check the wiring</dd>
      <dt>recordings</dt><dd>replayed traffic goes stale; re-record</dd>
      <dt>smell</dt><dd>setup longer than the assertion</dd>
    </dl>
  </section>
</div>
