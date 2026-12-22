---
title: "Cheat sheet"
order: 9
level: units
summary: "Units and configuration on one page: unit anatomy, sources, inputs, includes, functions, generate, hooks and runtime control."
topics: ["cheat sheet"]
---

## Units & configuration on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-01-the-unit.md %}">The unit</a></h3>
    <dl>
      <dt>unit</dt><dd>a directory with a <code>terragrunt.hcl</code>; one state, one plan</dd>
      <dt>live vs modules</dt><dd>live repo: <code>source</code> and values only; modules repo: the <code>.tf</code> code</dd>
      <dt>run steps</dt><dd>read, fetch source, copy and generate, set <code>TF_VAR_*</code>, run tofu in the cache</dd>
      <dt><code>terragrunt apply</code></dt><dd>shortcut for <code>terragrunt run -- apply</code></dd>
      <dt><code>root.hcl</code></dt><dd>name for shared files; only <code>terragrunt.hcl</code> and <code>terragrunt.stack.hcl</code> are special</dd>
      <dt><code>hcl fmt --check</code></dt><dd>format check for every .hcl file</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-02-sources-and-cache.md %}">Sources &amp; cache</a></h3>
    <dl>
      <dt><code>repo//dir?ref=tag</code></dt><dd>download the repo, run the folder after the <code>//</code></dd>
      <dt>pin it</dt><dd>tag or commit, registry version, OCI digest; never a branch</dd>
      <dt><code>--source</code></dt><dd>use a local module for one run</dd>
      <dt><code>--source-update</code></dt><dd>force a fresh download</dd>
      <dt><code>.terragrunt-cache</code></dt><dd>scratch space, in <code>.gitignore</code>; not a place for state</dd>
      <dt>lock file</dt><dd>copied in and back out; commit it next to the unit</dd>
      <dt><code>--no-auto-init</code></dt><dd>stop Terragrunt from running init itself</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-03-inputs-and-locals.md %}">Inputs &amp; locals</a></h3>
    <dl>
      <dt><code>inputs = {}</code></dt><dd>one JSON-encoded <code>TF_VAR_</code> per key; type your variables</dd>
      <dt>precedence</dt><dd><code>-var</code>, auto tfvars, tfvars, your <code>TF_VAR_</code>, then inputs (weakest)</dd>
      <dt><code>local.x</code></dt><dd>names a value for one file; never merged or shared</dd>
      <dt>order</dt><dd>include, locals, iam, dependencies, dependency, rest, merge</dd>
      <dt><code>get_env("X", "d")</code></dt><dd>environment value; no default means error if unset</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-04-includes.md %}">Includes</a></h3>
    <dl>
      <dt><code>include "root"</code></dt><dd>always labelled; the bare form is deprecated</dd>
      <dt><code>find_in_parent_folders("root.hcl")</code></dt><dd>walks up from the unit to the file</dd>
      <dt><code>expose = true</code></dt><dd>read the file as <code>include.&lt;label&gt;.locals</code></dd>
      <dt><code>merge_strategy</code></dt><dd><code>shallow</code> (default), <code>deep</code>, <code>no_merge</code></dd>
      <dt>later wins</dt><dd>later include over earlier, the unit over all</dd>
      <dt><code>read_terragrunt_config</code></dt><dd>read values from a file without merging it</dd>
      <dt><code>terragrunt render</code></dt><dd>print the resolved configuration</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-05-functions.md %}">Functions</a></h3>
    <dl>
      <dt><code>get_terragrunt_dir()</code></dt><dd>the unit's folder</dd>
      <dt><code>get_parent_terragrunt_dir()</code></dt><dd>the included file's folder</dd>
      <dt><code>path_relative_to_include()</code></dt><dd>path from root folder to unit, for state keys</dd>
      <dt><code>run_cmd(...)</code></dt><dd>stdout of a program; no shell, cached, <code>--terragrunt-quiet</code> for secrets</dd>
      <dt><code>get_terraform_commands_that_need_locking()</code></dt><dd>command lists for args and hooks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-06-generate.md %}">Generate</a></h3>
    <dl>
      <dt><code>generate "name"</code></dt><dd>writes <code>path</code> with <code>contents</code> before every run</dd>
      <dt><code>overwrite_terragrunt</code></dt><dd>replace only files Terragrunt wrote; fail otherwise</dd>
      <dt><code>overwrite</code> / <code>skip</code> / <code>error</code></dt><dd>always replace / keep / fail</dd>
      <dt>signature</dt><dd>first line with a Sig; <code>comment_prefix</code> or <code>disable_signature</code> for other formats</dd>
      <dt><code>mutable = true</code></dt><dd>writable file instead of a shared read-only link</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-07-args-and-hooks.md %}">Args &amp; hooks</a></h3>
    <dl>
      <dt><code>extra_arguments</code></dt><dd><code>commands</code> plus <code>arguments</code>, var-files or <code>env_vars</code></dd>
      <dt><code>optional_var_files</code></dt><dd>skipped when missing; required ones fail</dd>
      <dt><code>before_hook</code> / <code>after_hook</code></dt><dd>before stops a run on failure; after needs <code>run_on_error</code></dd>
      <dt><code>error_hook</code></dt><dd>runs when an error matches <code>on_errors</code></dd>
      <dt>stages</dt><dd><code>init-from-module</code>, <code>init</code>, <code>terragrunt-read-config</code> (after only)</dd>
      <dt><code>TG_CTX_*</code></dt><dd>command, tofu path and hook name inside a hook</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/18-08-runtime-control.md %}">Runtime control</a></h3>
    <dl>
      <dt><code>feature "x"</code></dt><dd>default value; <code>--feature x=v</code> or <code>TG_FEATURE</code> overrides</dd>
      <dt><code>errors { retry }</code></dt><dd>regex, <code>max_attempts</code>, <code>sleep_interval_sec</code></dd>
      <dt><code>errors { ignore }</code></dt><dd>run succeeds; <code>signals</code> go to <code>error-signals.json</code></dd>
      <dt><code>exclude { if, actions }</code></dt><dd>drop a unit from <code>run --all</code> only</dd>
      <dt>hard stop</dt><dd>pair exclude with a failing before hook</dd>
    </dl>
  </section>
</div>
