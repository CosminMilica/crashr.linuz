---
title: "Cheat sheet"
order: 10
level: tg-stacks
summary: "Section 20 on one page: dependencies, mocks, the run queue, reports, explicit stacks and filters."
topics: ["cheat sheet"]
---

## Dependencies & stacks on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-01-implicit-stacks.md %}">Implicit stacks</a></h3>
    <dl>
      <dt>stack</dt><dd>any directory of units; every tree level is one</dd>
      <dt><code>run --all cmd</code></dt><dd>run in every unit below the working directory</dd>
      <dt><code>run --graph cmd</code></dt><dd>this unit and the units that depend on it</dd>
      <dt><code>list -l</code> / <code>find</code></dt><dd>show discovered units, run nothing</dd>
      <dt><code>dag graph</code></dt><dd>dependency graph as DOT</dd>
      <dt>blast radius</dt><dd>the directory you run in: go to the narrowest one</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-02-dependency-block.md %}">dependency</a></h3>
    <dl>
      <dt><code>dependency "x"</code></dt><dd>reads outputs of another unit and orders the run</dd>
      <dt><code>config_path</code></dt><dd>the other unit's directory, relative to this one</dd>
      <dt><code>dependency.x.outputs.y</code></dt><dd>output <code>y</code>, usually fed to <code>inputs</code></dd>
      <dt><code>dependencies { paths }</code></dt><dd>order only, no outputs</dd>
      <dt><code>enabled = false</code></dt><dd>ignore the block completely</dd>
      <dt><code>skip_outputs = true</code></dt><dd>wait, but do not read outputs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-03-mock-outputs.md %}">Mock outputs</a></h3>
    <dl>
      <dt><code>mock_outputs</code></dt><dd>stand-in outputs when the real ones do not exist</dd>
      <dt><code>mock_outputs_allowed_terraform_commands</code></dt><dd>set to <code>["validate", "plan"]</code>, never apply</dd>
      <dt><code>merge_strategy_with_state</code></dt><dd><code>no_merge</code>, <code>shallow</code>, <code>deep_map_only</code></dd>
      <dt>unapplied dependency</dt><dd>without mocks the plan fails at <code>inputs</code></dd>
      <dt>saved plan</dt><dd>may contain mock values: re-plan after the dependencies exist</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-04-run-queue.md %}">Run queue</a></h3>
    <dl>
      <dt>order</dt><dd>dependencies first; destroy reversed; independent units in parallel</dd>
      <dt><code>list --as destroy</code></dt><dd>preview the order of a command</dd>
      <dt><code>--parallelism N</code></dt><dd>cap concurrent units</dd>
      <dt><code>--fail-fast</code></dt><dd>stop at the first failure</dd>
      <dt><code>--queue-ignore-errors</code></dt><dd>keep going; plan and validate only</dd>
      <dt><code>--queue-ignore-dag-order</code></dt><dd>ignore edges; plan and validate only</dd>
      <dt><code>--non-interactive</code></dt><dd>answer yes to the queue prompt</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-05-run-output.md %}">Summary &amp; reports</a></h3>
    <dl>
      <dt>results</dt><dd><code>succeeded</code>, <code>failed</code>, <code>excluded</code>, <code>early exit</code></dd>
      <dt><code>--summary-per-unit</code></dt><dd>duration of each unit</dd>
      <dt><code>--report-file f.json</code></dt><dd>report with result, reason, cause</dd>
      <dt><code>--report-schema-file</code></dt><dd>write the report's JSON Schema</dd>
      <dt><code>--out-dir d</code></dt><dd>one saved plan per unit; apply with the same flag</dd>
      <dt><code>--json-out-dir d</code></dt><dd>the same plans as JSON</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-06-explicit-stacks.md %}">Explicit stacks</a></h3>
    <dl>
      <dt><code>terragrunt.stack.hcl</code></dt><dd>blueprint of <code>unit</code> and <code>stack</code> blocks</dd>
      <dt><code>source</code>, <code>path</code>, <code>values</code></dt><dd>where from, where to, what to pass</dd>
      <dt><code>stack generate</code></dt><dd>write units into <code>.terragrunt-stack</code></dd>
      <dt><code>stack run cmd</code></dt><dd>generate, then run in all units</dd>
      <dt><code>stack clean</code></dt><dd>delete generated units; git-ignore the directory</dd>
      <dt>unit or stack</dt><dd>a directory is one, never both</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-07-wiring-stacks.md %}">Wiring stacks</a></h3>
    <dl>
      <dt><code>autoinclude</code></dt><dd>stack file adds a dependency to a catalog unit</dd>
      <dt><code>unit.NAME.path</code></dt><dd>generated path of a sibling unit</dd>
      <dt><code>values.x_path</code></dt><dd>the catalog unit owns the dependency</dd>
      <dt><code>stack output</code></dt><dd>all unit outputs as one object</dd>
      <dt>dependency on a stack</dt><dd><code>outputs.UNIT.key</code>; waits for every unit</dd>
      <dt>limit</dt><dd>a stack cannot declare dependencies itself</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-08-filters.md %}">Filters</a></h3>
    <dl>
      <dt><code>--filter 'db'</code> / <code>'./prod/**'</code></dt><dd>by name / by path</dd>
      <dt><code>type=</code>, <code>reading=</code>, <code>source=</code></dt><dd>by attribute</dd>
      <dt><code>!x</code></dt><dd>negation, applied last</dd>
      <dt><code>A | B</code></dt><dd>both; repeated flags = either</dd>
      <dt>positive filter</dt><dd>nothing is included by default any more</dd>
      <dt><code>.terragrunt-filters</code></dt><dd>always-on filters, one per line</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/20-09-graph-and-git.md %}">Graph &amp; Git filters</a></h3>
    <dl>
      <dt><code>db...</code></dt><dd>db and what it depends on</dd>
      <dt><code>...db</code></dt><dd>db and what depends on it</dd>
      <dt><code>^</code> / <code>...1</code></dt><dd>leave the target out / limit depth</dd>
      <dt><code>[main...HEAD]</code></dt><dd>units changed between two references</dd>
      <dt><code>...[main...HEAD]</code></dt><dd>changed units plus their dependents</dd>
      <dt><code>--filter-allow-destroy</code></dt><dd>needed to destroy units removed in the diff</dd>
    </dl>
  </section>
</div>
