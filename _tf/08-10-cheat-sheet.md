---
title: "Cheat sheet"
order: 10
level: cli-workflow
summary: "Section 8 on one page: init, plan, apply, destroy, modes, inspection, the graph, helper commands and debugging."
topics: ["cheat sheet"]
---

## The CLI workflow on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-01-init.md %}">Init</a></h3>
    <dl>
      <dt><code>terraform init</code></dt><dd>backend, modules, providers, lock file; safe to repeat</dd>
      <dt><code>-upgrade</code></dt><dd>re-pick newest allowed versions and rewrite the lock file</dd>
      <dt><code>-backend=false</code></dt><dd>enough for <code>validate</code> in CI</dd>
      <dt><code>-migrate-state</code> / <code>-reconfigure</code></dt><dd>copy state to the new backend / adopt it without copying</dd>
      <dt><code>.terraform.lock.hcl</code></dt><dd>commit it; <code>.terraform/</code> never</dd>
      <dt><code>-lockfile=readonly</code></dt><dd>CI must not change the pins</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-02-reading-plans.md %}">Reading plans</a></h3>
    <dl>
      <dt><code>+ - ~</code></dt><dd>create, destroy, update in place</dd>
      <dt><code>-/+</code></dt><dd>replace; look for <code>forces replacement</code></dd>
      <dt><code>&lt;=</code></dt><dd>data source read during apply</dd>
      <dt><code>(known after apply)</code></dt><dd>value exists only once the object is built</dd>
      <dt>summary line</dt><dd>a replacement counts as one add and one destroy</dd>
      <dt><code>-detailed-exitcode</code></dt><dd>0 clean, 1 error, 2 changes; the drift check</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-03-saved-plans.md %}">Saved plans</a></h3>
    <dl>
      <dt><code>plan -out=tfplan</code></dt><dd>write the plan to a file</dd>
      <dt><code>apply tfplan</code></dt><dd>apply exactly that; no prompt, no planning flags</dd>
      <dt><code>show tfplan</code> / <code>-json</code></dt><dd>review by person / by tool</dd>
      <dt>stale plan</dt><dd>state changed since the plan: plan again</dd>
      <dt>plan file</dt><dd>sensitive artifact: secrets are in clear text</dd>
      <dt><code>-auto-approve</code></dt><dd>skips the prompt; only after a reviewed plan</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-04-apply-and-destroy.md %}">Apply &amp; destroy</a></h3>
    <dl>
      <dt>failed apply</dt><dd>keeps what succeeded, no rollback: fix and apply again</dd>
      <dt>after an error</dt><dd><code>state list</code>, then <code>plan</code>; do not hand-edit state</dd>
      <dt><code>destroy</code></dt><dd>same as <code>apply -destroy</code>; reverse dependency order</dd>
      <dt><code>plan -destroy</code></dt><dd>preview of a destroy</dd>
      <dt><code>-input=false</code></dt><dd>never prompt; approval becomes an error</dd>
      <dt><code>-lock-timeout=5m</code></dt><dd>wait for another run's lock</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-05-modes-and-targeting.md %}">Modes &amp; targeting</a></h3>
    <dl>
      <dt>normal</dt><dd>code changes reality (default)</dd>
      <dt><code>-refresh-only</code></dt><dd>reality changes state; the safe way to accept drift</dd>
      <dt><code>terraform refresh</code></dt><dd>deprecated: writes state without asking</dd>
      <dt><code>-replace=ADDR</code></dt><dd>rebuild one object in a reviewed plan; prefer to <code>taint</code></dd>
      <dt><code>-target=ADDR</code></dt><dd>repair tool only; leaves partial state</dd>
      <dt><code>-refresh=false</code></dt><dd>faster plan, blind to drift</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-06-inspecting.md %}">Inspecting</a></h3>
    <dl>
      <dt><code>output -raw NAME</code></dt><dd>bare value for a shell variable</dd>
      <dt><code>output -json</code></dt><dd>stable JSON for tools</dd>
      <dt><code>show</code></dt><dd>the state in readable form</dd>
      <dt><code>state list</code></dt><dd>addresses for <code>-replace</code> and <code>-target</code></dd>
      <dt><code>state show ADDR</code></dt><dd>all attributes of one object</dd>
      <dt>sensitive output</dt><dd>hidden on screen only; still in state</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-07-graph-and-parallelism.md %}">The graph</a></h3>
    <dl>
      <dt>edges</dt><dd>from references, <code>depends_on</code>, providers</dd>
      <dt>parallelism</dt><dd>independent nodes run together, 10 at a time</dd>
      <dt><code>-parallelism=1</code></dt><dd>ordered log for debugging</dd>
      <dt><code>graph | dot -Tsvg</code></dt><dd>draw it with Graphviz</dd>
      <dt><code>-type=plan-destroy</code></dt><dd>shows destroy order</dd>
      <dt>Cycle error</dt><dd>remove one reference; <code>-draw-cycles</code> to see it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-08-fmt-validate-console.md %}">fmt, validate, console</a></h3>
    <dl>
      <dt><code>fmt -check -recursive</code></dt><dd>CI formatting gate</dd>
      <dt><code>fmt -diff</code></dt><dd>show what would change</dd>
      <dt><code>init -backend=false && validate</code></dt><dd>offline syntax and reference check</dd>
      <dt><code>validate -json</code></dt><dd>diagnostics for editors and CI</dd>
      <dt><code>console</code></dt><dd>try expressions against state</dd>
      <dt><code>echo 'expr' | console</code></dt><dd>one-shot, for scripts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/08-09-environment-and-debugging.md %}">Environment &amp; logs</a></h3>
    <dl>
      <dt><code>TF_CLI_ARGS_plan</code></dt><dd>extra flags for one command; typed flags win</dd>
      <dt><code>TF_IN_AUTOMATION</code>, <code>TF_INPUT=0</code></dt><dd>quiet, non-interactive runs</dd>
      <dt><code>-chdir=DIR</code></dt><dd>run in another directory, before the subcommand</dd>
      <dt><code>TF_DATA_DIR</code></dt><dd>same value for every command of a job</dd>
      <dt><code>TF_LOG</code>, <code>TF_LOG_PATH</code></dt><dd>trace to debug; one command at a time</dd>
      <dt><code>TF_LOG_PROVIDER</code></dt><dd>the provider's API exchange</dd>
    </dl>
  </section>
</div>
