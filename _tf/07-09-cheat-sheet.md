---
title: "Cheat sheet"
order: 9
level: functions
summary: "Section 7 on one page: the functions you use daily, by task, with the rules that trip people up."
topics: ["cheat sheet"]
---

## Functions on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-01-using-functions.md %}">Using functions</a></h3>
    <dl>
      <dt><code>terraform console</code></dt><dd>try any expression; <code>type(x)</code> shows the type</dd>
      <dt><code>f(list...)</code></dt><dd>expand a list into arguments</dd>
      <dt>pure</dt><dd>same arguments, same result; no custom functions</dd>
      <dt><code>file</code>, <code>templatefile</code></dt><dd>run at validation: the file must exist first</dd>
      <dt><code>timestamp</code>, <code>uuid</code></dt><dd>unknown in the plan, new each run</dd>
      <dt><code>provider::name::fn()</code></dt><dd>provider-defined function (1.8+)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-02-strings.md %}">String functions</a></h3>
    <dl>
      <dt><code>format</code>, <code>formatlist</code></dt><dd><code>%s %d %03d %t %v %q</code></dd>
      <dt><code>join</code> / <code>split</code></dt><dd>list to string and back</dd>
      <dt><code>trimprefix</code>, <code>trimsuffix</code></dt><dd>one exact affix; <code>trim</code> takes a set of characters</dd>
      <dt><code>replace</code></dt><dd><code>/regex/</code> as the search text switches to regex mode</dd>
      <dt><code>regex</code></dt><dd>fails on no match; <code>regexall</code> returns a list</dd>
      <dt><code>startswith</code>, <code>strcontains</code></dt><dd>bool tests for validation</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-03-numbers-and-types.md %}">Numbers &amp; types</a></h3>
    <dl>
      <dt><code>min</code>, <code>max</code></dt><dd>clamp with <code>min(max(x, lo), hi)</code></dd>
      <dt><code>ceil</code>, <code>floor</code></dt><dd>no <code>round</code>: <code>floor(x + 0.5)</code></dd>
      <dt><code>tostring</code>, <code>tonumber</code>, <code>tobool</code></dt><dd>explicit scalar conversion</dd>
      <dt><code>toset</code></dt><dd>makes a list valid for <code>for_each</code>; drops duplicates and order</dd>
      <dt><code>tolist</code></dt><dd>needed to index a set; result is sorted</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-04-collections.md %}">Collections</a></h3>
    <dl>
      <dt><code>merge</code></dt><dd>maps combined, later arguments win</dd>
      <dt><code>flatten</code> + nested <code>for</code></dt><dd>nested data to a flat list, then to a keyed map</dd>
      <dt><code>setproduct</code></dt><dd>every combination of sets</dd>
      <dt><code>zipmap</code></dt><dd>two lists to a map</dd>
      <dt><code>setsubtract</code></dt><dd>exclude items; <code>compact</code> drops empty strings</dd>
      <dt><code>element</code></dt><dd>wraps around; <code>list[i]</code> errors</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-05-encoding-and-hashes.md %}">Encoding &amp; hashes</a></h3>
    <dl>
      <dt><code>jsonencode</code>, <code>yamlencode</code></dt><dd>build text from values, never by hand</dd>
      <dt><code>jsondecode</code>, <code>yamldecode</code></dt><dd>read data files; results are objects and tuples</dd>
      <dt><code>csvdecode</code></dt><dd>list of maps, all values strings</dd>
      <dt><code>base64encode</code></dt><dd>encoding only, not secrecy</dd>
      <dt><code>filesha256</code></dt><dd>make a resource react to file content</dd>
      <dt><code>uuid</code>, <code>bcrypt</code></dt><dd>new value every call: avoid in resources</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-06-files-and-templates.md %}">Files &amp; templates</a></h3>
    <dl>
      <dt><code>path.module</code></dt><dd>start every file path with it</dd>
      <dt><code>fileset(dir, "*.json")</code></dt><dd>set of names, ready for <code>for_each</code></dd>
      <dt><code>templatefile(path, vars)</code></dt><dd><code>.tftpl</code> file, <code>${x}</code> and <code>%{ for }</code></dd>
      <dt><code>~</code> in a directive</dt><dd>strips the blank line it would leave</dd>
      <dt>JSON or YAML output</dt><dd>one <code>jsonencode</code> call, no loops</dd>
      <dt><code>templatestring</code></dt><dd>render a template held in a value</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-07-safe-access.md %}">Safe access</a></h3>
    <dl>
      <dt><code>try(a, b)</code></dt><dd>first that works; use in one normalising local</dd>
      <dt><code>can(expr)</code></dt><dd>bool; for <code>validation</code> conditions</dd>
      <dt><code>coalesce</code></dt><dd>first non-null, non-empty; same type</dd>
      <dt><code>lookup(map, k, d)</code></dt><dd>default for a missing key</dd>
      <dt><code>one(list)</code></dt><dd>zero or one items to a value or null</dd>
      <dt><code>sensitive</code>, <code>nonsensitive</code></dt><dd>add or remove the mark</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/07-08-network-and-time.md %}">Network &amp; time</a></h3>
    <dl>
      <dt><code>cidrsubnets(p, 4, 8)</code></dt><dd>ordered plan; only append arguments</dd>
      <dt><code>cidrsubnet(p, bits, n)</code></dt><dd>one subnet by number</dd>
      <dt><code>cidrhost(p, n)</code></dt><dd>an address; negative counts from the end</dd>
      <dt><code>formatdate</code></dt><dd><code>YYYY MM DD hh mm ss</code>, English names</dd>
      <dt><code>timeadd</code>, <code>timecmp</code></dt><dd>units up to <code>h</code>: two days is <code>48h</code></dd>
      <dt><code>plantimestamp</code></dt><dd>stable per plan; not <code>timestamp</code></dd>
    </dl>
  </section>
</div>
