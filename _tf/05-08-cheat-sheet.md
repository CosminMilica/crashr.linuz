---
title: "Cheat sheet"
order: 8
level: values
summary: "Section 5 on one page: references, variable options, precedence, validation, locals, data sources and outputs."
topics: ["cheat sheet"]
---

## Data, variables & outputs on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/05-01-value-flow.md %}">Value flow</a></h3>
    <dl>
      <dt><code>var.name</code></dt><dd>input variable</dd>
      <dt><code>local.name</code></dt><dd>local value (singular, block is <code>locals</code>)</dd>
      <dt><code>data.type.name.attr</code></dt><dd>attribute of a data source</dd>
      <dt><code>type.name.attr</code></dt><dd>attribute of a managed resource</dd>
      <dt><code>module.name.out</code></dt><dd>output of a child module</dd>
      <dt>references</dt><dd>build the dependency graph; no extra ordering needed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/05-02-input-variables.md %}">Input variables</a></h3>
    <dl>
      <dt>no <code>default</code></dt><dd>required: Terraform prompts, or fails without a terminal</dd>
      <dt><code>type</code></dt><dd>rejects wrong shapes early; omitted means <code>any</code></dd>
      <dt><code>default</code></dt><dd>literal only, no references</dd>
      <dt><code>description</code></dt><dd>written for the caller</dd>
      <dt><code>nullable = false</code></dt><dd>a <code>null</code> falls back to the default</dd>
      <dt>child module</dt><dd>inputs are arguments of the <code>module</code> block</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/05-03-setting-values.md %}">Setting values</a></h3>
    <dl>
      <dt>weakest to strongest</dt><dd>default, <code>TF_VAR_</code>, <code>terraform.tfvars</code>, <code>.tfvars.json</code>, <code>*.auto.tfvars</code>, <code>-var</code> / <code>-var-file</code></dd>
      <dt>several auto files</dt><dd>read by file name; later wins</dd>
      <dt><code>-var-file=f</code></dt><dd>needed for any other file name</dd>
      <dt>unknown name</dt><dd>env: ignored; file: warning; <code>-var</code>: error</dd>
      <dt>complex values</dt><dd>use a file, or JSON/HCL syntax with careful quoting</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/05-04-guarding-inputs.md %}">Guarding inputs</a></h3>
    <dl>
      <dt><code>validation</code></dt><dd><code>condition</code> + <code>error_message</code>, checked at plan time</dd>
      <dt><code>sensitive</code></dt><dd>hides on screen only; still in state</dd>
      <dt><code>ephemeral</code></dt><dd>never in state or plan files (1.10+)</dd>
      <dt><code>const</code></dt><dd>known at load time; usable in module <code>source</code></dd>
      <dt><code>deprecated</code></dt><dd>message for callers (1.15+)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/05-05-locals.md %}">Locals</a></h3>
    <dl>
      <dt><code>locals { x = expr }</code></dt><dd>name an expression; read as <code>local.x</code></dd>
      <dt>good uses</dt><dd>naming rule, shared tags, derived settings</dd>
      <dt>can use</dt><dd>variables, resources, data, functions, other locals</dd>
      <dt>cycle</dt><dd>error</dd>
      <dt>several blocks</dt><dd>merged; a name twice is an error</dd>
      <dt>avoid</dt><dd>locals used once, or aliases of variables</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/05-06-data-sources.md %}">Data sources</a></h3>
    <dl>
      <dt><code>data "t" "n" {}</code></dt><dd>read-only lookup</dd>
      <dt>known arguments</dt><dd>read in plan, and again on every plan</dd>
      <dt>pending dependency</dt><dd>read in apply; values <code>(known after apply)</code></dd>
      <dt><code>depends_on</code></dt><dd>only for hidden relations; defers the read</dd>
      <dt><code>count</code> / <code>for_each</code></dt><dd>work as on resources; <code>count</code> starts at 0</dd>
      <dt><code>postcondition</code></dt><dd>check the result with <code>self</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/05-07-outputs.md %}">Outputs</a></h3>
    <dl>
      <dt><code>output "n" { value = ... }</code></dt><dd>module return value</dd>
      <dt><code>terraform output -raw n</code></dt><dd>bare string for shell use</dd>
      <dt><code>terraform output -json</code></dt><dd>everything, for tools</dd>
      <dt><code>sensitive = true</code></dt><dd>required when the value derives from a sensitive one</dd>
      <dt><code>precondition</code></dt><dd>guard the value before it is exposed</dd>
      <dt><code>depends_on</code></dt><dd>rare; comment why</dd>
    </dl>
  </section>
</div>
