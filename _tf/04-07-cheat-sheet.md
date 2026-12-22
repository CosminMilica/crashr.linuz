---
title: "Cheat sheet"
order: 7
level: resources
summary: "Section 4 on one page: the resource block, dependencies, count, for_each, lifecycle rules, providers and ways to destroy."
topics: ["cheat sheet"]
---

## Resources on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/04-01-resource-block.md %}">Resource block</a></h3>
    <dl>
      <dt><code>resource "type" "label"</code></dt><dd>the type picks the kind of object, the label is yours</dd>
      <dt>address</dt><dd><code>type.label</code>, plus <code>[0]</code> or <code>["key"]</code> for instances</dd>
      <dt><code>+</code> <code>~</code> <code>-/+</code> <code>-</code></dt><dd>create, update in place, replace, destroy</dd>
      <dt><code># forces replacement</code></dt><dd>the argument that cannot change in place</dd>
      <dt>rename a label</dt><dd>looks like a destroy plus a create</dd>
      <dt><code>timeouts { }</code></dt><dd>provider-defined, only on some types</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/04-02-dependencies.md %}">Dependencies</a></h3>
    <dl>
      <dt>reference</dt><dd>passes a value and fixes the order: the default</dd>
      <dt><code>depends_on = [a.b]</code></dt><dd>order only, for a hidden dependency</dd>
      <dt>accepts</dt><dd>plain resource or module references, no calculations</dd>
      <dt>cost</dt><dd>cautious plans, data sources read at apply, more "known after apply"</dd>
      <dt>on a module</dt><dd>everything inside waits: avoid</dd>
      <dt>comment it</dt><dd>say why, or nobody dares remove it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/04-03-count.md %}">count</a></h3>
    <dl>
      <dt><code>count = N</code></dt><dd>N instances, <code>count.index</code> from 0</dd>
      <dt><code>count = var.on ? 1 : 0</code></dt><dd>the optional-resource switch</dd>
      <dt><code>res[*].attr</code></dt><dd>splat: one attribute from every instance</dd>
      <dt><code>one(res[*].attr)</code></dt><dd>the single value, or null when off</dd>
      <dt>index shift</dt><dd>removing from the middle renumbers the rest</dd>
      <dt>value</dt><dd>a whole number known at plan time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/04-04-for-each.md %}">for_each</a></h3>
    <dl>
      <dt><code>for_each = map or set</code></dt><dd>one instance per key; a list is an error</dd>
      <dt><code>each.key</code> / <code>each.value</code></dt><dd>equal for a set</dd>
      <dt><code>toset(list)</code></dt><dd>the conversion you write yourself</dd>
      <dt>chain</dt><dd><code>for_each = other_resource</code> keeps keys in step</dd>
      <dt>keys</dt><dd>known at plan time; no impure functions, no sensitive values</dd>
      <dt>choose</dt><dd>names or per-item settings: <code>for_each</code>; identical or on/off: <code>count</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/04-05-lifecycle.md %}">Lifecycle rules</a></h3>
    <dl>
      <dt><code>create_before_destroy</code></dt><dd>new first, old after; needs coexistence; spreads to dependencies</dd>
      <dt><code>prevent_destroy</code></dt><dd>errors on any destroying plan; gone if you delete the block</dd>
      <dt><code>ignore_changes</code></dt><dd>attributes, <code>tags["k"]</code> or <code>all</code>; used on create only</dd>
      <dt><code>replace_triggered_by</code></dt><dd>resource references only; wrap plain values in <code>terraform_data</code></dd>
      <dt>values</dt><dd>literals only in Terraform</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/04-06-destroying.md %}">Destroying</a></h3>
    <dl>
      <dt><code>provider = aws.virginia</code></dt><dd>one configuration for one resource; bare reference</dd>
      <dt><code>providers = { aws = aws.virginia }</code></dt><dd>the map a module receives</dd>
      <dt>delete the block</dt><dd>destroys that object on apply</dd>
      <dt><code>terraform destroy</code></dt><dd>destroys everything in the state</dd>
      <dt><code>removed { lifecycle { destroy = false } }</code></dt><dd>forget the object, keep it running</dd>
    </dl>
  </section>
</div>
