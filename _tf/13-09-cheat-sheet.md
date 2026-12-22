---
title: "Cheat sheet"
order: 9
level: testing
summary: "Testing & validation on one page: validate, conditions, checks, test files, expected failures, mocks and CI."
topics: ["cheat sheet"]
---

## Testing & validation on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-01-safety-layers.md %}">Safety layers</a></h3>
    <dl>
      <dt><code>fmt -check -recursive</code></dt><dd>style gate, exit 1 on diff</dd>
      <dt><code>init -backend=false</code></dt><dd>providers only, no state, no credentials</dd>
      <dt><code>validate [-json]</code></dt><dd>syntax, references, types; ignores variable values</dd>
      <dt>order</dt><dd>variables, preconditions, postconditions, checks</dd>
      <dt>TFLint, Trivy, Checkov</dt><dd>lint and misconfiguration scans of <code>.tf</code></dd>
      <dt>Conftest (OPA)</dt><dd>your own rules on the plan JSON</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-02-conditions.md %}">Conditions</a></h3>
    <dl>
      <dt><code>precondition</code></dt><dd>assumption before the object is built; no <code>self</code></dd>
      <dt><code>postcondition</code></dt><dd>guarantee after; use <code>self</code></dd>
      <dt>where</dt><dd><code>lifecycle</code> of resource, data, ephemeral; precondition also in <code>output</code></dd>
      <dt>on failure</dt><dd>run stops; what was created stays</dd>
      <dt><code>error_message</code></dt><dd>a sentence with the value and the fix</dd>
      <dt>timing</dt><dd>plan if the value is known, else apply</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-03-checks.md %}">Checks</a></h3>
    <dl>
      <dt><code>check "name" { assert {} }</code></dt><dd>runs last in plan and apply</dd>
      <dt>on failure</dt><dd>warning, exit code 0</dd>
      <dt>nested <code>data</code></dt><dd>read at the end; its errors become warnings</dd>
      <dt>use for</dt><dd>health, expiry, budgets, live facts</dd>
      <dt>not for</dt><dd>anything that must block: use a condition</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-04-first-test.md %}">First test</a></h3>
    <dl>
      <dt><code>*.tftest.hcl</code></dt><dd>in the module root or in <code>tests/</code></dd>
      <dt><code>run "name" {}</code></dt><dd>one plan or apply, in file order</dd>
      <dt><code>command = plan</code></dt><dd>fast logic test; <code>apply</code> is the default</dd>
      <dt><code>assert {}</code></dt><dd>condition plus message; many per run</dd>
      <dt><code>variables {}</code></dt><dd>file level or per run; beats <code>-var</code></dd>
      <dt>state</dt><dd>in memory per file; destroyed at the end</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-05-expecting-failure.md %}">Expecting failure</a></h3>
    <dl>
      <dt><code>expect_failures = [var.x]</code></dt><dd>pass only if that rule fails</dd>
      <dt>targets</dt><dd>variable, resource, data, output, <code>check.name</code></dd>
      <dt>keep to plan</dt><dd>an apply run that fails early still fails</dd>
      <dt>false assert</dt><dd>run fails, next run goes on</dd>
      <dt>unexpected error</dt><dd>run fails, rest of the file skipped</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-06-setup-and-state.md %}">Setup &amp; state</a></h3>
    <dl>
      <dt><code>module { source }</code></dt><dd>run a helper module (local or registry)</dd>
      <dt><code>run.name.output</code></dt><dd>pass values to later runs</dd>
      <dt>states</dt><dd>one per module; destroyed in reverse order of last use</dd>
      <dt><code>state_key</code></dt><dd>force runs to share a state</dd>
      <dt><code>parallel = true</code></dt><dd>independent runs only (Terraform)</dd>
      <dt><code>providers = {}</code></dt><dd>pick a provider configuration per run</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-07-mocks.md %}">Mocks</a></h3>
    <dl>
      <dt><code>mock_provider "x" {}</code></dt><dd>fake provider, no credentials</dd>
      <dt>generated</dt><dd>numbers 0, bools false, strings random, collections empty</dd>
      <dt><code>mock_resource</code> / <code>mock_data</code></dt><dd><code>defaults = {}</code> for a type</dd>
      <dt><code>override_resource</code> / <code>override_data</code></dt><dd><code>target</code> + <code>values</code></dd>
      <dt><code>override_module</code></dt><dd><code>target</code> + <code>outputs</code></dd>
      <dt>limit</dt><dd>a mock never proves the real API accepts it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/13-08-running-tests.md %}">Running tests</a></h3>
    <dl>
      <dt><code>terraform test</code></dt><dd>from the module root; exit 1 on failure</dd>
      <dt><code>-filter=file</code></dt><dd>one file; <code>-verbose</code> shows plans</dd>
      <dt><code>-json</code>, <code>-junit-xml=f</code></dt><dd>machine output</dd>
      <dt>every commit</dt><dd>fmt, validate, plan and mock tests</dd>
      <dt>rarely</dt><dd>cloud apply tests, in a throwaway account</dd>
    </dl>
  </section>
</div>
