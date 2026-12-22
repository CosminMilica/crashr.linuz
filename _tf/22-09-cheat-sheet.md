---
title: "Cheat sheet"
order: 9
level: tg-in-practice
summary: "Terragrunt in practice on one page: the path from a terralith to stacks, the commands and flags of each step, the repository layout and the CI pipeline, plus the whole course in one card."
topics: ["cheat sheet"]
---

## Terragrunt in practice on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-01-starting-point.md %}">Starting point</a></h3>
    <dl>
      <dt>what</dt><dd>one root, one state, everything in it</dd>
      <dt>cost</dt><dd>slow plans, one lock, a mistake reaches everything</dd>
      <dt>cure</dt><dd>smaller states, and refactors that never recreate</dd>
      <dt>path</dt><dd>root, modules, two envs, root per env, Terragrunt, unit per component, stacks, final layout</dd>
      <dt>stop</dt><dd>at the step whose costs your team can carry</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-02-refactor-with-moved.md %}">Refactor with moved</a></h3>
    <dl>
      <dt>symptom</dt><dd>a refactor plan that says "destroy" and "create"</dd>
      <dt>fix</dt><dd><code>moved { from, to }</code>: the state entry is renamed, the object stays</dd>
      <dt>whole module</dt><dd><code>from = module.assets</code> moves everything below it</dd>
      <dt>habit</dt><dd>plan after every refactor and look for "destroyed"</dd>
      <dt>keep</dt><dd>the blocks until every state has applied them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-03-root-per-environment.md %}">Root per environment</a></h3>
    <dl>
      <dt>copy</dt><dd><code>state pull</code> the old state, <code>state push</code> it into each new root</dd>
      <dt>forget</dt><dd><code>removed</code> with <code>destroy = false</code> drops the other env</dd>
      <dt>read</dt><dd>"to forget" in the plan, never "to destroy"</dd>
      <dt>retry</dt><dd><code>state push -force</code> when the serial is older</dd>
      <dt>cost</dt><dd>identical files in every directory, no run of all</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-04-adding-terragrunt.md %}">Adding Terragrunt</a></h3>
    <dl>
      <dt>unit</dt><dd><code>terragrunt.hcl</code>: <code>include</code>, <code>terraform.source</code>, <code>inputs</code></dd>
      <dt>shared</dt><dd><code>root.hcl</code> with <code>remote_state</code> and <code>path_relative_to_include()</code></dd>
      <dt>source</dt><dd><code>modules//site</code>: double slash copies the siblings too</dd>
      <dt>run</dt><dd><code>terragrunt run --all plan</code>, or one unit from its directory</dd>
      <dt>addresses</dt><dd>the module is the root now: one level less, <code>moved</code> again</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-05-state-per-component.md %}">State per component</a></h3>
    <dl>
      <dt>why</dt><dd>stateful and stateless parts must not share a state</dd>
      <dt>wire</dt><dd><code>dependency</code> gives outputs and order</dd>
      <dt>mock</dt><dd><code>mock_outputs</code> only for <code>validate</code> and <code>plan</code>, valid-looking values</dd>
      <dt>migrate</dt><dd><code>state pull</code>, absolute-path <code>state push</code>, one <code>moved</code>, <code>removed</code> for the rest</dd>
      <dt>during</dt><dd>add <code>state</code> to the mock commands and merge <code>shallow</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-06-stacks-and-final-layout.md %}">Stacks, final layout</a></h3>
    <dl>
      <dt>template</dt><dd><code>catalog/units/x/terragrunt.hcl</code> reads <code>values</code></dd>
      <dt>manifest</dt><dd><code>terragrunt.stack.hcl</code>: <code>unit</code> blocks with <code>source</code>, <code>path</code>, <code>values</code></dd>
      <dt>first</dt><dd><code>no_dot_terragrunt_stack = true</code>: same paths, same state</dd>
      <dt>then</dt><dd>default <code>.terragrunt-stack</code>: pull, push, delete the old units</dd>
      <dt>lock files</dt><dd>commit them next to the templates</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-07-repository-layout.md %}">Repository layout</a></h3>
    <dl>
      <dt>split</dt><dd><code>catalog</code> (can be deployed) and <code>live</code> (is deployed)</dd>
      <dt>levels</dt><dd>account, region, environment, each with a small <code>.hcl</code> read from above</dd>
      <dt>identity</dt><dd>the path is the state key and the permission boundary</dd>
      <dt>files</dt><dd><code>.terragrunt-filters</code> with <code>!./catalog/**</code>, <code>.gitignore</code>, pinned tools</dd>
      <dt>promote</dt><dd>change a <code>?ref=</code> version in the live code</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/22-08-terragrunt-in-ci.md %}">Terragrunt in CI</a></h3>
    <dl>
      <dt>PR</dt><dd><code>run --all --filter-affected --filter-allow-destroy -- plan</code>, full Git history</dd>
      <dt>merge</dt><dd><code>run --all --filter '[HEAD^...HEAD]' -- apply</code>, in dependency order</dd>
      <dt>plans</dt><dd><code>--out-dir</code>, <code>--json-out-dir</code>, <code>--report-file</code></dd>
      <dt>roles</dt><dd>plan role for any PR, apply role only for <code>main</code></dd>
      <dt>drift</dt><dd>nightly <code>plan -refresh-only -detailed-exitcode</code>, exit 2 means drift</dd>
      <dt>state</dt><dd>keys must not depend on the checkout path</dd>
    </dl>
  </section>
  <section>
    <h3>The whole course</h3>
    <dl>
      <dt>language</dt><dd>files, providers, resources, variables, expressions, functions: describe what you want, never the steps</dd>
      <dt>workflow</dt><dd>init, plan, apply; the state is the memory, so protect it, lock it and keep it remote</dd>
      <dt>change</dt><dd>refactor with <code>moved</code>, <code>removed</code> and <code>import</code>: addresses change, objects do not</dd>
      <dt>production</dt><dd>modules, tests, secrets kept out of state, and a pipeline with a plan role and an apply role</dd>
      <dt>Terragrunt</dt><dd>units and stacks give every part its own state, written once and run in order</dd>
      <dt>habit</dt><dd>small states, reviewed plans, no destroy you did not read</dd>
    </dl>
  </section>
</div>
