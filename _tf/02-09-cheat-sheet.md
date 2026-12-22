---
title: "Cheat sheet"
order: 9
level: configuration
summary: "Configuration files on one page: HCL syntax, files and modules, layout, style, the terraform block, JSON and override files."
topics: ["HCL", "terraform block", "fmt", "override"]
---

## Configuration files on one page

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 92" role="img" aria-label="How Terraform assembles a module: it loads every .tf and .tf.json file in the directory, applies the override files in alphabetical order, and hands the merged module to init, plan and apply.">
    <defs><marker id="cheat2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 35H211" marker-end="url(#cheat2-head)" />
    <path class="edge" d="M381 35H411" marker-end="url(#cheat2-head)" />
    <path class="edge" d="M541 35H571" marker-end="url(#cheat2-head)" />
    <g class="node node--proc"><rect x="1" y="5" width="180" height="60" rx="8" /><text x="91" y="25">*.tf</text><text x="91" y="47">*.tf.json</text></g>
    <g class="node node--call"><rect x="211" y="5" width="170" height="60" rx="8" /><text x="296" y="25">override</text><text x="296" y="47">files A to Z</text></g>
    <g class="node node--ok"><rect x="411" y="5" width="130" height="60" rx="8" /><text x="476" y="25">one</text><text x="476" y="47">module</text></g>
    <g class="node node--muted"><rect x="571" y="5" width="130" height="60" rx="8" /><text x="636" y="25">init, plan,</text><text x="636" y="47">apply</text></g>
  </svg>
  <figcaption>How a directory becomes the module Terraform runs</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-01-hcl-syntax.md %}">HCL syntax</a></h3>
    <dl>
      <dt><code>name = value</code></dt><dd>an argument</dd>
      <dt><code>type "a" "b" { }</code></dt><dd>a block: type, labels, body</dd>
      <dt><code>#</code></dt><dd>the idiomatic comment</dd>
      <dt>identifier</dt><dd>letters, digits, <code>_</code>, <code>-</code>; no leading digit</dd>
      <dt>encoding</dt><dd>UTF-8, LF line endings</dd>
      <dt><code>x = {...}</code> vs <code>x {...}</code></dt><dd>object argument vs nested block</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-02-files-and-modules.md %}">Files &amp; modules</a></h3>
    <dl>
      <dt><code>.tf</code> / <code>.tf.json</code></dt><dd>HCL / JSON configuration</dd>
      <dt>directory</dt><dd>= one module = one document</dd>
      <dt>file names</dt><dd>no effect on behaviour</dd>
      <dt>subdirectories</dt><dd>separate modules, not loaded</dd>
      <dt>root module</dt><dd>the directory you run in</dd>
      <dt><code>-chdir=DIR</code></dt><dd>run in another directory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-03-file-names.md %}">File names</a></h3>
    <dl>
      <dt><code>terraform.tf</code></dt><dd>versions and providers</dd>
      <dt><code>providers.tf</code></dt><dd>provider blocks</dd>
      <dt><code>variables.tf</code> / <code>outputs.tf</code></dt><dd>inputs / results, alphabetical</dd>
      <dt><code>main.tf</code></dt><dd>resources and data; split by concern when long</dd>
      <dt>commit</dt><dd>code and <code>.terraform.lock.hcl</code></dd>
      <dt>never commit</dt><dd>state, plans, <code>.terraform/</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-04-style.md %}">Style</a></h3>
    <dl>
      <dt><code>terraform fmt</code></dt><dd>2 spaces, aligned <code>=</code></dd>
      <dt>CI check</dt><dd><code>fmt -check -recursive</code></dd>
      <dt><code>terraform validate</code></dt><dd>syntax and consistency, no state</dd>
      <dt>names</dt><dd>noun, underscores, no type in the name</dd>
      <dt>resource order</dt><dd>count/for_each, arguments, blocks, lifecycle, depends_on</dd>
      <dt>variables</dt><dd>always <code>type</code> and <code>description</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-05-terraform-block.md %}">The terraform block</a></h3>
    <dl>
      <dt>CLI version</dt><dd><code>required_version</code></dd>
      <dt>providers</dt><dd><code>required_providers</code>: <code>source</code>, <code>version</code></dd>
      <dt>state</dt><dd><code>backend</code> or <code>cloud</code>, only one</dd>
      <dt>values</dt><dd>constants only, no variables</dd>
      <dt>several blocks</dt><dd>allowed and merged; one backend</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-06-json-syntax.md %}">JSON syntax</a></h3>
    <dl>
      <dt>labels</dt><dd>one nesting level each</dd>
      <dt><code>"${x}"</code> alone</dt><dd>keeps the type of <code>x</code></dd>
      <dt><code>"a ${x}"</code></dt><dd>always a string</dd>
      <dt><code>"//"</code></dt><dd>the comment property</dd>
      <dt><code>depends_on</code></dt><dd>array of strings</dd>
      <dt>ordered blocks</dt><dd>array of one-key objects</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-07-override-files.md %}">Override files</a></h3>
    <dl>
      <dt>names</dt><dd><code>override.tf</code>, <code>*_override.tf</code></dd>
      <dt>order</dt><dd>normal files, then overrides A to Z; last wins</dd>
      <dt>argument</dt><dd>replaces the same argument</dd>
      <dt>nested block</dt><dd>replaces all of that type</dd>
      <dt>needs a base</dt><dd>no object, no override</dd>
      <dt>use for</dt><dd>generated or local-only changes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/02-08-attributes-as-blocks.md %}">Attributes as blocks</a></h3>
    <dl>
      <dt>blocks</dt><dd>exactly these objects</dd>
      <dt><code>name = []</code></dt><dd>zero objects: remove all</dd>
      <dt>nothing written</dt><dd>existing objects are left alone</dd>
      <dt>mixing</dt><dd>blocks and an argument: not allowed</dd>
      <dt>built list</dt><dd>every field set, <code>null</code> if empty; <code>merge</code> for defaults</dd>
      <dt>JSON</dt><dd>always the argument form</dd>
    </dl>
  </section>
</div>
