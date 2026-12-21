---
title: "Cheat sheet"
order: 14
level: shell-scripts
summary: "Section 11 on one page: script syntax, tests, loops and helper tools, grouped by task."
topics: ["cheat sheet"]
---

## Shell scripts on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-01-first-script.md %}">Starting a script</a></h3>
    <dl>
      <dt><code>#!/bin/sh</code></dt><dd>first line: run me with sh</dd>
      <dt><code>#!/bin/bash</code></dt><dd>when you need bash extras</dd>
      <dt><code># text</code></dt><dd>comment</dd>
      <dt><code>chmod +rx s</code></dt><dd>make it readable and runnable</dd>
      <dt><code>./s</code></dt><dd>run it from the current directory</dd>
      <dt><code>sh s</code></dt><dd>run it without the <code>x</code> bit</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-02-quotes.md %}">Quotes</a></h3>
    <dl>
      <dt><code>'...'</code></dt><dd>fully literal</dd>
      <dt><code>"..."</code></dt><dd>literal, but <code>$</code> and <code>$( )</code> expand</dd>
      <dt><code>\x</code></dt><dd>one literal character</dd>
      <dt><code>'\''</code></dt><dd>a single quote inside single quotes</dd>
      <dt><code>"$var"</code></dt><dd>keep a value in one piece</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-03-arguments.md %}">Arguments</a></h3>
    <dl>
      <dt><code>$1 $2 ...</code></dt><dd>the arguments</dd>
      <dt><code>$#</code></dt><dd>how many</dd>
      <dt><code>"$@"</code></dt><dd>all of them, each intact</dd>
      <dt><code>$0</code></dt><dd>script name, for error messages</dd>
      <dt><code>shift</code></dt><dd>drop <code>$1</code>, move the rest down</dd>
      <dt><code>&gt;&amp;2</code></dt><dd>send a message to stderr</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-04-exit-status.md %}">Exit status</a></h3>
    <dl>
      <dt><code>$?</code></dt><dd>code of the last command</dd>
      <dt><code>0</code></dt><dd>success; anything else, usually failure</dd>
      <dt><code>exit 1</code></dt><dd>stop the script with a code</dd>
      <dt><code>127</code> / <code>130</code></dt><dd>not found / killed by Ctrl-C</dd>
      <dt><code>set -eu</code></dt><dd>stop on errors and unset variables</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-05-if-and-case.md %}">if and tests</a></h3>
    <dl>
      <dt><code>if cmd; then</code></dt><dd>branch on <code>cmd</code>'s exit code; end with <code>fi</code></dd>
      <dt><code>[ "$a" = b ]</code></dt><dd>strings equal; <code>!=</code> differ</dd>
      <dt><code>-eq -lt -gt</code></dt><dd>compare numbers</dd>
      <dt><code>-f -d -e</code></dt><dd>file, directory, exists</dd>
      <dt><code>-z -n</code></dt><dd>string empty / not empty</dd>
      <dt><code>a &amp;&amp; b</code></dt><dd><code>b</code> if <code>a</code> worked; <code>||</code> if it failed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-05-if-and-case.md %}">case</a></h3>
    <dl>
      <dt><code>case "$x" in</code></dt><dd>match one value; end with <code>esac</code></dd>
      <dt><code>hi|hello)</code></dt><dd>either pattern</dd>
      <dt><code>what*)</code></dt><dd>globs work</dd>
      <dt><code>;;</code></dt><dd>end of a branch</dd>
      <dt><code>*)</code></dt><dd>default, put it last</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-06-loops.md %}">Loops</a></h3>
    <dl>
      <dt><code>for f in *.txt</code></dt><dd>once per file; body in <code>do ... done</code></dd>
      <dt><code>for a in "$@"</code></dt><dd>once per argument</dd>
      <dt><code>while cmd</code></dt><dd>repeat while <code>cmd</code> succeeds</dd>
      <dt><code>until cmd</code></dt><dd>repeat while it fails</dd>
      <dt><code>break</code></dt><dd>leave the loop</dd>
      <dt><code>continue</code></dt><dd>next pass</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-07-command-substitution.md %}">Command substitution</a></h3>
    <dl>
      <dt><code>x=$(cmd)</code></dt><dd>store a command's output</dd>
      <dt><code>"$(cmd)"</code></dt><dd>use it as one argument</dd>
      <dt><code>`cmd`</code></dt><dd>old form of <code>$(cmd)</code></dd>
      <dt><code>for f in *</code></dt><dd>not <code>$(ls)</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-08-temp-files.md %}">Temp files</a></h3>
    <dl>
      <dt><code>t=$(mktemp)</code></dt><dd>new private file in <code>/tmp</code></dd>
      <dt><code>mktemp -d</code></dt><dd>a directory instead</dd>
      <dt><code>trap '...' EXIT</code></dt><dd>clean up whenever the script ends</dd>
      <dt><code>trap 'exit 1' INT</code></dt><dd>turn Ctrl-C into a normal exit</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-09-heredocs.md %}">Here documents</a></h3>
    <dl>
      <dt><code>cat &lt;&lt;EOF</code></dt><dd>lines up to <code>EOF</code> become stdin</dd>
      <dt><code>EOF</code></dt><dd>alone on its line, no spaces</dd>
      <dt><code>&lt;&lt;'EOF'</code></dt><dd>nothing expands inside</dd>
      <dt><code>&lt;&lt;-EOF</code></dt><dd>strip leading tabs</dd>
      <dt><code>cat &gt; f &lt;&lt;EOF</code></dt><dd>write a file from a script</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-10-helper-tools.md %}">Helper tools</a></h3>
    <dl>
      <dt><code>basename p .x</code></dt><dd>file name, suffix removed</dd>
      <dt><code>awk '{print $2}'</code></dt><dd>print the second field</dd>
      <dt><code>sed 's/a/b/g'</code></dt><dd>replace every <code>a</code> with <code>b</code></dd>
      <dt><code>sed 3,6d</code></dt><dd>delete lines 3 to 6</dd>
      <dt><code>xargs -0</code></dt><dd>names from <code>find -print0</code> to arguments</dd>
      <dt><code>exec cmd</code></dt><dd>replace the shell with <code>cmd</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-11-subshells.md %}">Subshells</a></h3>
    <dl>
      <dt><code>(cd d; cmd)</code></dt><dd>run in a copy; changes vanish after</dd>
      <dt><code>VAR=x cmd</code></dt><dd>variable for one command only</dd>
      <dt><code>a | (cd t &amp;&amp; b)</code></dt><dd>subshell in a pipeline</dd>
      <dt><code>x | while ...</code></dt><dd>variables set in the loop are lost</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-12-sourcing.md %}">Sourcing</a></h3>
    <dl>
      <dt><code>. ./file</code></dt><dd>run <code>file</code> in this shell</dd>
      <dt><code>source file</code></dt><dd>bash's name for <code>.</code></dd>
      <dt><code>./file</code></dt><dd>new shell: only output and exit code return</dd>
      <dt><code>"$(dirname "$0")"</code></dt><dd>the script's own directory</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/11-13-read.md %}">Reading input</a></h3>
    <dl>
      <dt><code>read -r v</code></dt><dd>one line of input into <code>$v</code></dd>
      <dt><code>read -r a rest</code></dt><dd>first word, then the rest</dd>
      <dt><code>printf 'Sure? '</code></dt><dd>prompt before <code>read</code></dd>
      <dt><code>while IFS= read -r l</code></dt><dd>loop over lines; feed with <code>&lt; file</code></dd>
    </dl>
  </section>
</div>
