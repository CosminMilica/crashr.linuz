---
title: "Cheat sheet"
order: 8
level: expressions
summary: "Expressions on one page: types, strings, references, operators, for and splat, dynamic blocks and type constraints."
topics: ["cheat sheet"]
---

## Expressions on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/06-01-values-and-types.md %}">Values &amp; types</a></h3>
    <dl>
      <dt><code>terraform console</code></dt><dd>try any expression, changes nothing</dd>
      <dt><code>string number bool</code></dt><dd>primitive types</dd>
      <dt><code>list set map</code></dt><dd>same-typed elements; sets have no index</dd>
      <dt><code>tuple object</code></dt><dd>mixed types; what <code>[ ]</code> and <code>{ }</code> literals really are</dd>
      <dt><code>null</code></dt><dd>argument omitted: default applies</dd>
      <dt><code>==</code></dt><dd>never converts: <code>1 == "1"</code> is false</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/06-02-strings.md %}">Strings</a></h3>
    <dl>
      <dt><code>${ expr }</code></dt><dd>insert a value</dd>
      <dt><code>%{ if } %{ for }</code></dt><dd>conditional or repeated text</dd>
      <dt><code>&lt;&lt;-EOT</code></dt><dd>heredoc, common indent removed</dd>
      <dt><code>~</code></dt><dd>strip marker: eats whitespace and newlines</dd>
      <dt><code>$${</code> <code>%%{</code></dt><dd>literal <code>${</code> and <code>%{</code></dd>
      <dt><code>jsonencode</code></dt><dd>never hand-write JSON</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/06-03-references.md %}">References</a></h3>
    <dl>
      <dt><code>var. local. data. module.</code></dt><dd>the fixed list of names</dd>
      <dt><code>count.index</code></dt><dd>instance number</dd>
      <dt><code>each.key / each.value</code></dt><dd>current <code>for_each</code> element</dd>
      <dt><code>count</code></dt><dd>list: <code>x[0]</code>, <code>x[*].id</code></dd>
      <dt><code>for_each</code></dt><dd>map: <code>x["k"]</code>, <code>values(x)[*]</code></dd>
      <dt><code>known after apply</code></dt><dd><code>count</code> and <code>for_each</code> keys cannot be unknown</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/06-04-operators-and-conditions.md %}">Operators &amp; ?:</a></h3>
    <dl>
      <dt><code>! - * / % + -</code></dt><dd>tightest first, then comparisons</dd>
      <dt><code>== !=</code></dt><dd>same type and value</dd>
      <dt><code>&amp;&amp;</code> <code>&#124;&#124;</code></dt><dd>bools only</dd>
      <dt><code>c ? a : b</code></dt><dd>pick one of two values</dd>
      <dt><code>count = c ? 1 : 0</code></dt><dd>optional resource</dd>
      <dt><code>one(x[*])</code></dt><dd>read it back, null when empty</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/06-05-for-and-splat.md %}">for &amp; splat</a></h3>
    <dl>
      <dt><code>[for v in c : e]</code></dt><dd>list result</dd>
      <dt><code>{for k, v in c : k =&gt; e}</code></dt><dd>map result</dd>
      <dt><code>if cond</code></dt><dd>filter elements</dd>
      <dt><code>k =&gt; v...</code></dt><dd>group duplicate keys into lists</dd>
      <dt><code>x[*].attr</code></dt><dd>attribute of each element</dd>
      <dt><code>null[*]</code></dt><dd>empty list: optional single value</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/06-06-dynamic-blocks.md %}">dynamic blocks</a></h3>
    <dl>
      <dt><code>dynamic "b" { }</code></dt><dd>generates nested blocks named <code>b</code></dd>
      <dt><code>for_each</code></dt><dd>one block per element</dd>
      <dt><code>content { }</code></dt><dd>body of one block</dd>
      <dt><code>b.key / b.value</code></dt><dd>iterator, named after the block</dd>
      <dt><code>iterator = name</code></dt><dd>rename it</dd>
      <dt><code>not allowed</code></dt><dd><code>lifecycle</code> and other meta-arguments</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/06-07-type-constraints.md %}">Type constraints</a></h3>
    <dl>
      <dt><code>list(T) set(T) map(T)</code></dt><dd>uniform elements</dd>
      <dt><code>object({ a = T })</code></dt><dd>named attributes, extras dropped</dd>
      <dt><code>optional(T, d)</code></dt><dd>may be omitted, default <code>d</code></dd>
      <dt><code>tuple([T, T])</code></dt><dd>fixed length, per-position types</dd>
      <dt><code>conversion</code></dt><dd>number to string, tuple to list, or an error</dd>
      <dt><code>any</code></dt><dd>only for values passed on untouched</dd>
    </dl>
  </section>
</div>
