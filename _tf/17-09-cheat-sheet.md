---
title: "Cheat sheet"
order: 9
level: terragrunt
summary: "Why Terragrunt on one page: the terralith problem, vocabulary, install, first run, shared config and when to use it."
topics: ["cheat sheet"]
---

## Why Terragrunt on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-01-the-terralith.md %}">The terralith</a></h3>
    <dl>
      <dt>terralith</dt><dd>one root module, one huge state; blast radius is everything</dd>
      <dt>gap 1</dt><dd>boilerplate copied into every root; backend blocks take no variables in Terraform</dd>
      <dt>gap 2</dt><dd>passing outputs between roots, and knowing the order</dd>
      <dt>gap 3</dt><dd>running the same command in many directories</dd>
      <dt>cure</dt><dd>small states plus a tool that automates the three gaps</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-02-the-wrapper.md %}">The wrapper</a></h3>
    <dl>
      <dt><code>terragrunt.hcl</code></dt><dd>how to run: source, inputs, backend, order</dd>
      <dt><code>.tf</code> files</dt><dd>what to build; unchanged</dd>
      <dt><code>.terragrunt-cache</code></dt><dd>scratch copy where <code>tofu</code> runs; disposable, not in Git</dd>
      <dt><code>inputs</code></dt><dd>become <code>TF_VAR_*</code> variables</dd>
      <dt><code>TG_TF_PATH</code></dt><dd>pick <code>tofu</code> or <code>terraform</code>; default is the first found on <code>PATH</code></dd>
      <dt><code>run -- cmd</code></dt><dd>forward any command that has no shortcut</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-03-installing.md %}">Installing</a></h3>
    <dl>
      <dt>script</dt><dd>installs to <code>~/.terragrunt/bin</code>; <code>-d dir</code> to choose</dd>
      <dt>archive</dt><dd>check <code>SHA256SUMS</code> and its signature</dd>
      <dt>package</dt><dd>third-party, may lag</dd>
      <dt>1.1.0 and later</dt><dd>immutable releases, verifiable with <code>gh release verify</code></dd>
      <dt>pin</dt><dd>Terragrunt and OpenTofu in <code>.tool-versions</code> or mise</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-04-first-run.md %}">First unit</a></h3>
    <dl>
      <dt><code>touch terragrunt.hcl</code></dt><dd>makes a directory a unit</dd>
      <dt>auto-init</dt><dd>no <code>init</code> needed first</dd>
      <dt><code>--log-format bare</code></dt><dd>plain OpenTofu-style output</dd>
      <dt><code>--non-interactive</code></dt><dd>answer yes to Terragrunt prompts</dd>
      <dt><code>path.module</code></dt><dd>points into the cache, not the unit</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-05-units-and-stacks.md %}">Units &amp; stacks</a></h3>
    <dl>
      <dt>module</dt><dd>reusable pattern in <code>.tf</code></dd>
      <dt>unit</dt><dd>directory with <code>terragrunt.hcl</code>; own state</dd>
      <dt>stack</dt><dd>units managed together</dd>
      <dt><code>terraform { source }</code></dt><dd>which module a unit runs</dd>
      <dt><code>terragrunt list</code></dt><dd>show discovered units, run nothing</dd>
      <dt>blast radius</dt><dd>your working directory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-06-many-units.md %}">Many units</a></h3>
    <dl>
      <dt><code>run --all plan</code></dt><dd>plan every unit below here, in dependency order</dd>
      <dt><code>dependency</code></dt><dd>read another unit's outputs and order after it</dd>
      <dt><code>mock_outputs</code></dt><dd>stand-ins so a plan works before the first apply</dd>
      <dt>destroy</dt><dd>reverse order: dependents first</dd>
      <dt>cycles</dt><dd>not allowed; the graph must be acyclic</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-07-shared-config.md %}">Shared config</a></h3>
    <dl>
      <dt><code>root.hcl</code></dt><dd>shared file at the top; not a unit</dd>
      <dt><code>include "root"</code></dt><dd>pull it into a unit with <code>find_in_parent_folders</code></dd>
      <dt><code>remote_state</code></dt><dd>backend once; <code>generate</code> writes <code>backend.tf</code></dd>
      <dt><code>path_relative_to_include()</code></dt><dd>unique state path per unit</dd>
      <dt><code>generate</code></dt><dd>write any file into the cache copy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/17-08-do-you-need-it.md %}">Do you need it?</a></h3>
    <dl>
      <dt>use it when</dt><dd>many states, several environments, cross-unit wiring</dd>
      <dt>skip it when</dt><dd>one root module, or only a few <code>.tfvars</code> differ</dd>
      <dt>costs</dt><dd>second tool, indirection, generated files, version coupling</dd>
      <dt>old to new</dt><dd><code>run-all</code> to <code>run --all</code>, root <code>terragrunt.hcl</code> to <code>root.hcl</code></dd>
    </dl>
  </section>
</div>
