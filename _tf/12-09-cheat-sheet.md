---
title: "Cheat sheet"
order: 9
level: modules
summary: "Section 12 on one page: calling, sourcing, pinning, writing, composing and publishing modules."
topics: ["cheat sheet"]
---

## Modules on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-01-what-a-module-is.md %}">Why modules</a></h3>
    <dl>
      <dt>root</dt><dd>the directory you run Terraform in</dd>
      <dt>child</dt><dd>any directory called by a <code>module</code> block</dd>
      <dt>in</dt><dd>inputs: arguments of the block</dd>
      <dt>out</dt><dd><code>module.&lt;label&gt;.&lt;output&gt;</code></dd>
      <dt>address</dt><dd>resources get a <code>module.&lt;label&gt;.</code> prefix</dd>
      <dt>worth it</dt><dd>names a concept; never a one-resource wrapper</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-02-calling-modules.md %}">Calling modules</a></h3>
    <dl>
      <dt>copies</dt><dd><code>for_each</code> over a map, <code>count</code> for a switch</dd>
      <dt>order</dt><dd>references first, <code>depends_on</code> last</dd>
      <dt>redo one</dt><dd><code>apply -replace='module.x["k"].type.name'</code></dd>
      <dt>forget</dt><dd><code>removed { from = module.x }</code> with <code>destroy = false</code></dd>
      <dt>delete block</dt><dd>destroys everything inside</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-03-module-sources.md %}">Sources</a></h3>
    <dl>
      <dt>local</dt><dd><code>./</code> or <code>../</code>, used in place</dd>
      <dt>registry</dt><dd><code>[host/]namespace/name/system</code></dd>
      <dt>Git</dt><dd><code>git::url//subdir?ref=tag</code></dd>
      <dt>archive</dt><dd><code>https://.../x.zip//subdir</code>, <code>s3::</code>, <code>gcs::</code></dd>
      <dt>change it</dt><dd>run <code>init</code> again</dd>
      <dt>variables</dt><dd>only <code>const = true</code> ones</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-04-module-versions.md %}">Versions</a></h3>
    <dl>
      <dt>registry</dt><dd><code>version = "~&gt; 5.1"</code></dd>
      <dt>Git</dt><dd>tag, or full hash for third-party code</dd>
      <dt>branch</dt><dd>moves on <code>init -upgrade</code>: avoid</dd>
      <dt>lock file</dt><dd>providers only, never modules</dd>
      <dt>upgrade</dt><dd>edit, <code>init -upgrade</code>, plan, review, apply</dd>
      <dt>audit</dt><dd><code>terraform modules [-json]</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-05-writing-a-module.md %}">Writing a module</a></h3>
    <dl>
      <dt>files</dt><dd><code>main.tf</code>, <code>variables.tf</code>, <code>outputs.tf</code>, README, LICENSE</dd>
      <dt>nested</dt><dd><code>modules/</code>, relative paths</dd>
      <dt>examples</dt><dd><code>examples/&lt;name&gt;</code>, runnable</dd>
      <dt>inputs</dt><dd>type, description, <code>validation</code></dd>
      <dt>outputs</dt><dd>ids and names, not whole resources</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-06-composition.md %}">Composition</a></h3>
    <dl>
      <dt>shape</dt><dd>flat: root wires modules together</dd>
      <dt>invert</dt><dd>take the object you need as an input</dd>
      <dt>optional</dt><dd>caller creates or looks up, module does not switch</dd>
      <dt>checks</dt><dd><code>validation</code> in, <code>precondition</code> on outputs</dd>
      <dt>data-only</dt><dd>hides how shared facts are found</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-07-providers-in-modules.md %}">Providers inside</a></h3>
    <dl>
      <dt>require</dt><dd>every module, minimum version <code>&gt;=</code></dd>
      <dt>configure</dt><dd>root only</dd>
      <dt>default</dt><dd>inherited automatically</dd>
      <dt>alias</dt><dd><code>providers = { aws = aws.east }</code></dd>
      <dt>legacy</dt><dd><code>provider</code> in a module blocks <code>count</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/12-08-publishing-and-evolving.md %}">Publish &amp; evolve</a></h3>
    <dl>
      <dt>registry</dt><dd><code>terraform-&lt;provider&gt;-&lt;name&gt;</code>, tag <code>vX.Y.Z</code></dd>
      <dt>protocol</dt><dd>discovery, versions, download, <code>X-Terraform-Get</code></dd>
      <dt>major</dt><dd>removed input or output, new required input</dd>
      <dt>rename</dt><dd><code>moved</code> block, kept forever</dd>
      <dt>retire</dt><dd><code>deprecated</code> first, remove in a major</dd>
    </dl>
  </section>
</div>
