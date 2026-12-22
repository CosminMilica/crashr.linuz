---
title: "Cheat sheet"
order: 6
level: community
summary: "Section 37 on one page: getting involved, style, bug reports, patches and sending them."
topics: ["cheat sheet"]
---

## Community on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/37-01-getting-involved.md %}">Getting involved</a></h3>
    <dl>
      <dt>read first</dt><dd><code>Documentation/process/howto.rst</code>, <code>development-process.rst</code></dd>
      <dt>lore.kernel.org</dt><dd>every list, searchable, no account</dd>
      <dt>first contribution</dt><dd>test or review a posted patch</dd>
      <dt><code>Tested-by:</code></dt><dd>reply with what you ran</dd>
      <dt>chain</dt><dd>you → sub-maintainer → maintainer → Linus</dd>
      <dt>KernelNewbies</dt><dd>beginner wiki and list, from <code>howto.rst</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/37-02-coding-style.md %}">Coding style</a></h3>
    <dl>
      <dt>indent</dt><dd>tabs, 8 columns</dd>
      <dt>line length</dt><dd>80 preferred; <code>checkpatch.pl</code> warns above 100</dd>
      <dt>braces</dt><dd>same line, except functions</dd>
      <dt>typedefs</dt><dd>avoid; use <code>struct foo</code></dd>
      <dt>config</dt><dd><code>IS_ENABLED()</code>, not <code>#ifdef</code> in <code>.c</code></dd>
      <dt>tools</dt><dd><code>scripts/checkpatch.pl</code>, <code>.clang-format</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/37-03-reporting-bugs.md %}">Reporting bugs</a></h3>
    <dl>
      <dt>guide</dt><dd><code>Documentation/admin-guide/reporting-issues.rst</code></dd>
      <dt>test first</dt><dd>the latest mainline kernel</dd>
      <dt>include</dt><dd>version, steps, <code>dmesg</code>, config, hardware</dd>
      <dt>bisect</dt><dd><code>git bisect</code>, see <code>bug-bisect.rst</code></dd>
      <dt>regressions</dt><dd><code>reporting-regressions.rst</code>, regzbot</dd>
      <dt>security</dt><dd>privately to <code>security@kernel.org</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/37-04-writing-a-patch.md %}">Writing a patch</a></h3>
    <dl>
      <dt>one change</dt><dd>one logical change per patch; each builds</dd>
      <dt>subject</dt><dd><code>subsystem: summary</code>, imperative, 70-75 characters</dd>
      <dt>body</dt><dd>why before how, wrapped at 75</dd>
      <dt>tags</dt><dd><code>Signed-off-by</code>, <code>Fixes: sha12 ("...")</code>, <code>Reported-by</code>, <code>Closes</code>, <code>Cc: stable</code></dd>
      <dt>AI tools</dt><dd>never add <code>Signed-off-by</code>; human reviews, signs, sends</dd>
      <dt><code>git format-patch</code></dt><dd>makes the files; <code>--cover-letter</code> for series</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/37-05-sending-it.md %}">Sending it</a></h3>
    <dl>
      <dt>check</dt><dd><code>checkpatch.pl --strict</code>, build, test</dd>
      <dt>recipients</dt><dd><code>scripts/get_maintainer.pl</code></dd>
      <dt>send</dt><dd>plain text: <code>git send-email</code> or <code>b4 send</code></dd>
      <dt>b4</dt><dd><code>prep</code>, <code>send</code>, <code>trailers -u</code>, <code>am</code></dd>
      <dt>review loop</dt><dd><code>v2</code>, <code>v3</code>; changelog below <code>---</code></dd>
      <dt>timing</dt><dd>two-week merge window, then <code>-rc1</code> to <code>-rc7</code></dd>
    </dl>
  </section>
</div>
