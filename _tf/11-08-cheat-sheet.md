---
title: "Cheat sheet"
order: 8
level: refactoring
summary: "Section 11 on one page: moved, removed and import blocks, replacing, generated config and queries."
topics: ["cheat sheet"]
---

## Refactoring & import on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/11-01-addresses-and-plans.md %}">Addresses &amp; plans</a></h3>
    <dl>
      <dt>link</dt><dd>block and state entry match by address only</dd>
      <dt>rename</dt><dd>new address = create, old entry = destroy</dd>
      <dt>blocks</dt><dd>reviewed in the plan, kept in Git</dd>
      <dt>commands</dt><dd>edit state at once: no plan, no review</dd>
      <dt>goal</dt><dd>plan shows moves, imports, forgets and nothing else</dd>
      <dt>first</dt><dd><code>terraform state pull &gt; backup.tfstate</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/11-02-moved-blocks.md %}">Moved blocks</a></h3>
    <dl>
      <dt><code>moved { from, to }</code></dt><dd>renames the state entry before the plan (1.1)</dd>
      <dt>whole resource</dt><dd>no key: covers every instance</dd>
      <dt>with a key</dt><dd>one instance: <code>queue[0]</code> to <code>queue["orders"]</code></dd>
      <dt>into a module</dt><dd><code>to = module.app.type.name</code>; add a key if the call has count</dd>
      <dt>moved twice</dt><dd>chain the blocks, keep both</dd>
      <dt>keep them</dt><dd>deleting one destroys objects at the old address</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/11-03-removed-blocks.md %}">Removed blocks</a></h3>
    <dl>
      <dt><code>removed { from }</code></dt><dd>whole resource only, no instance key (1.7)</dd>
      <dt><code>destroy = false</code></dt><dd>forget the entry, keep the object</dd>
      <dt><code>destroy = true</code></dt><dd>destroy it; a destroy-time provisioner is allowed</dd>
      <dt><code>state rm</code></dt><dd>same forgetting, no preview</dd>
      <dt>other config</dt><dd>removed in the old, import in the new</dd>
      <dt><code>state mv -state-out</code></dt><dd>legacy; pull and push remote states</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/11-04-replacing.md %}">Replacing</a></h3>
    <dl>
      <dt><code>apply -replace=ADDR</code></dt><dd>destroy and create one object, in the plan</dd>
      <dt>repeat the flag</dt><dd>several objects</dd>
      <dt>keys</dt><dd>quote them: <code>'a.b["k"]'</code></dd>
      <dt><code>taint</code></dt><dd>deprecated: marks the shared state at once</dd>
      <dt><code>untaint</code></dt><dd>clear a mark left by a failed create</dd>
      <dt>check</dt><dd>data, IPs and dependents before replacing</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/11-05-import-blocks.md %}">Import blocks</a></h3>
    <dl>
      <dt><code>import { to, id }</code></dt><dd>pair an address with the real object's ID (1.5)</dd>
      <dt><code>identity = {...}</code></dt><dd>several keys instead of one ID</dd>
      <dt><code>for_each</code></dt><dd>many objects, one block (1.7)</dd>
      <dt>target</dt><dd>needs a <code>resource</code> block at <code>to</code></dd>
      <dt>clean plan</dt><dd>edit the block until only <code>to import</code> remains</dd>
      <dt><code>terraform import ADDR ID</code></dt><dd>one object, immediate, no plan</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/11-06-generated-config.md %}">Generated config</a></h3>
    <dl>
      <dt><code>plan -generate-config-out=f.tf</code></dt><dd>draft resource blocks for imports</dd>
      <dt>new file</dt><dd>the path must not exist</dd>
      <dt>review</dt><dd>drop nulls and defaults, add variables</dd>
      <dt>conflicts</dt><dd>delete one of two exclusive arguments</dd>
      <dt>status</dt><dd>experimental: the format can change</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/11-07-searching.md %}">Searching</a></h3>
    <dl>
      <dt><code>*.tfquery.hcl</code></dt><dd>holds <code>list</code> blocks, plus provider, variable, locals</dd>
      <dt><code>terraform query</code></dt><dd>prints the type and identity of each hit</dd>
      <dt><code>limit</code></dt><dd>100 results unless you change it</dd>
      <dt>full objects</dt><dd><code>include_resource = true</code>: slower, needed for policies</dd>
      <dt><code>-generate-config-out</code></dt><dd>import and resource blocks for the hits</dd>
      <dt>OpenTofu</dt><dd>has no query command</dd>
    </dl>
  </section>
</div>
