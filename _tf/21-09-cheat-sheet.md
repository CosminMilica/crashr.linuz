---
title: "Cheat sheet"
order: 9
level: tg-scale
summary: "Terragrunt at scale on one page: catalog, scaffold, provider cache, content store, logging, debugging, performance and safe upgrades."
topics: ["cheat sheet"]
---

## Catalog, caching & operations on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-01-catalog.md %}">Catalog</a></h3>
    <dl>
      <dt>sources</dt><dd><code>catalog { urls = [...] }</code> in the root config, or <code>terragrunt catalog &lt;url&gt;</code></dd>
      <dt>kinds</dt><dd>module, template, unit, stack</dd>
      <dt>skip paths</dt><dd><code>.terragrunt-catalog-ignore</code>, <code>--ignore-file</code></dd>
      <dt>scripts</dt><dd><code>--format=jsonl</code> or <code>md</code>; logs stay on stderr</dd>
      <dt>trust</dt><dd><code>no_shell</code> and <code>no_hooks</code> for templates you did not write</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-02-scaffold.md %}">Scaffold</a></h3>
    <dl>
      <dt>command</dt><dd><code>terragrunt scaffold &lt;module-url&gt; [template-url]</code></dd>
      <dt>result</dt><dd>pinned <code>source</code> (latest tag), root include, inputs with <code>TODO</code></dd>
      <dt>template order</dt><dd>argument, then <code>.boilerplate/</code>, then <code>default_template</code></dd>
      <dt>units, stacks</dt><dd>copied, plus <code>terragrunt.values.hcl</code>; never overwrites</dd>
      <dt>CI</dt><dd><code>--non-interactive</code> writes placeholders, no form</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-03-provider-cache.md %}">Provider cache</a></h3>
    <dl>
      <dt>default</dt><dd>OpenTofu 1.10+: shared <code>TF_PLUGIN_CACHE_DIR</code>, automatic</dd>
      <dt>server</dt><dd><code>--provider-cache</code> for Terraform, old OpenTofu, huge trees</dd>
      <dt>off</dt><dd><code>--no-auto-provider-cache-dir</code></dd>
      <dt>location</dt><dd><code>--provider-cache-dir</code>; units get symlinks</dd>
      <dt>single run</dt><dd>the server may cost more than it saves: measure</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-04-content-store.md %}">Content store</a></h3>
    <dl>
      <dt>idea</dt><dd>probe, then hard link files from one store; each file kept once</dd>
      <dt>pinned</dt><dd>version tags and digests are trusted 24 hours; branches probe every run</dd>
      <dt>read-only</dt><dd>shared files; <code>mutable = true</code> for a writable copy</dd>
      <dt>escape</dt><dd><code>--no-cas</code>; deleting the whole store is safe</dd>
      <dt>offline</dt><dd><code>--experiment offline-cas --cas-offline</code> after one online run</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-05-logging.md %}">Logging</a></h3>
    <dl>
      <dt>levels</dt><dd>error, warn, info, debug, trace; stdout and stderr for the tool</dd>
      <dt>formats</dt><dd><code>pretty</code>, <code>bare</code>, <code>key-value</code>, <code>json</code></dd>
      <dt>custom</dt><dd><code>--log-custom-format '%time %level %prefix %msg'</code></dd>
      <dt>per unit</dt><dd>grep the <code>[unit]</code> prefix</dd>
      <dt>CI</dt><dd><code>--no-color --non-interactive</code>; <code>--log-disable</code> for raw tool output</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-06-debugging.md %}">Debugging</a></h3>
    <dl>
      <dt>1</dt><dd><code>--log-level debug</code>: the real <code>tofu</code> command</dd>
      <dt>2</dt><dd><code>--inputs-debug</code>: <code>terragrunt-debug.tfvars.json</code> and a replay command</dd>
      <dt>3</dt><dd><code>TF_LOG=debug</code>: the tool itself</dd>
      <dt>4</dt><dd><code>TG_TELEMETRY_TRACE_EXPORTER=console</code> or a collector</dd>
      <dt>careful</dt><dd>debug files and traces can hold secrets</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-07-performance.md %}">Performance</a></h3>
    <dl>
      <dt>run less</dt><dd><code>--filter</code>, <code>--filter-affected</code> in CI</dd>
      <dt>parse less</dt><dd><code>--terragrunt-global-cache</code> in <code>run_cmd</code>; static data as YAML</dd>
      <dt>discovery</dt><dd><code>--no-discovery-auth-provider-cmd</code> when parsing needs no credentials</dd>
      <dt>cap</dt><dd><code>--parallelism</code>: start at the core count, measure memory</dd>
      <dt>profile</dt><dd><code>--profile-dir</code> then <code>go tool pprof</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/21-08-upgrades.md %}">Upgrades</a></h3>
    <dl>
      <dt>strict</dt><dd><code>--strict-mode</code> or <code>--strict-control</code>; list with <code>info strict list</code></dd>
      <dt>experiments</dt><dd><code>--experiment name</code>; completed ones need no flag</dd>
      <dt>CLI</dt><dd><code>run --all</code>, <code>run -- cmd</code>, no <code>terragrunt-</code> prefix, <code>TG_</code> variables</dd>
      <dt>removed</dt><dd><code>skip</code> to <code>exclude</code>, <code>retryable_errors</code> to <code>errors</code></dd>
      <dt>order</dt><dd>strict in lower envs, then one version everywhere</dd>
    </dl>
  </section>
</div>
