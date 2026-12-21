---
title: "Cheat sheet"
order: 21
level: shell-basics
summary: "Section 2 on one page: every command and shortcut, grouped by task."
topics: ["cheat sheet"]
---

## Shell basics on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-04-moving-around.md %}">Moving around</a></h3>
    <dl>
      <dt><code>pwd</code></dt><dd>where am I</dd>
      <dt><code>cd dir</code></dt><dd>go to <code>dir</code>; <code>cd</code> alone goes home</dd>
      <dt><code>ls -la</code></dt><dd>long listing, dot files included</dd>
      <dt><code>mkdir</code> / <code>rmdir</code></dt><dd>create / remove an empty directory</dd>
      <dt><code>* ?</code></dt><dd>globs: any characters / one character</dd>
      <dt><code>. .. ~</code></dt><dd>here, parent, home</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-03-file-commands.md %}">Files</a></h3>
    <dl>
      <dt><code>cp a b</code></dt><dd>copy</dd>
      <dt><code>mv a b</code></dt><dd>rename or move</dd>
      <dt><code>rm f</code></dt><dd>delete, no undo; <code>rm -r</code> for directories</dd>
      <dt><code>touch f</code></dt><dd>create, or update the timestamp</dd>
      <dt><code>cat f</code></dt><dd>print a file</dd>
      <dt><code>less f</code></dt><dd>page through it; <code>/</code> search, <code>q</code> quit</dd>
      <dt><code>head</code> / <code>tail</code></dt><dd>first / last 10 lines</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-05-everyday-tools.md %}">Searching</a></h3>
    <dl>
      <dt><code>grep p f</code></dt><dd>lines matching <code>p</code>; <code>-i</code> any case, <code>-v</code> invert</dd>
      <dt><code>find d -name f</code></dt><dd>search a tree live</dd>
      <dt><code>locate f</code></dt><dd>search the index, fast</dd>
      <dt><code>sort</code></dt><dd><code>-n</code> numeric, <code>-r</code> reverse</dd>
      <dt><code>diff -u a b</code></dt><dd>differences between files</dd>
      <dt><code>file f</code></dt><dd>what kind of file is this</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-14-redirection-and-pipes.md %}">Redirection</a></h3>
    <dl>
      <dt><code>&gt; f</code></dt><dd>stdout to <code>f</code>, overwrite</dd>
      <dt><code>&gt;&gt; f</code></dt><dd>stdout appended to <code>f</code></dd>
      <dt><code>a | b</code></dt><dd>stdout of <code>a</code> into <code>b</code></dd>
      <dt><code>2&gt; f</code></dt><dd>stderr to <code>f</code></dd>
      <dt><code>&gt; f 2&gt;&amp;1</code></dt><dd>both streams to <code>f</code></dd>
      <dt><code>&lt; f</code></dt><dd><code>f</code> as stdin</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-16-processes.md %}">Processes</a></h3>
    <dl>
      <dt><code>ps aux</code></dt><dd>every process, with details</dd>
      <dt><code>kill pid</code></dt><dd>ask it to end (TERM)</dd>
      <dt><code>kill -KILL pid</code></dt><dd>force it, last resort</dd>
      <dt><code>Ctrl-C</code></dt><dd>interrupt the current program</dd>
      <dt><code>Ctrl-Z</code></dt><dd>suspend it; <code>fg</code> / <code>bg</code> to resume</dd>
      <dt><code>cmd &amp;</code></dt><dd>run in the background</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-17-permissions.md %}">Permissions</a></h3>
    <dl>
      <dt><code>-rw-r--r--</code></dt><dd>type, user, group, other</dd>
      <dt><code>chmod go+r f</code></dt><dd>group and other may read</dd>
      <dt><code>644</code> / <code>755</code></dt><dd>normal file / program or directory</dd>
      <dt><code>600</code> / <code>700</code></dt><dd>private file / private directory</dd>
      <dt><code>umask 022</code></dt><dd>new files readable by all; <code>077</code> private</dd>
      <dt><code>ln -s t l</code></dt><dd>link <code>l</code> pointing to <code>t</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-18-archives.md %}">Archives</a></h3>
    <dl>
      <dt><code>tar cvf a.tar d</code></dt><dd>create</dd>
      <dt><code>tar tvf a.tar</code></dt><dd>list, always before extracting</dd>
      <dt><code>tar xvf a.tar</code></dt><dd>extract</dd>
      <dt><code>tar zxvf a.tgz</code></dt><dd>extract a <code>.tar.gz</code></dd>
      <dt><code>gzip</code> / <code>gunzip</code></dt><dd>compress / decompress</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-08-variables.md %}">Shell</a></h3>
    <dl>
      <dt><code>X=1</code></dt><dd>shell variable, no spaces</dd>
      <dt><code>export X</code></dt><dd>pass it to programs</dd>
      <dt><code>$PATH</code></dt><dd>where commands are found, in order</dd>
      <dt><code>Ctrl-A</code> / <code>E</code></dt><dd>start / end of line</dd>
      <dt><code>Ctrl-W</code> / <code>U</code></dt><dd>erase word / line start</dd>
      <dt><code>ls -a</code></dt><dd>show dot files</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/02-13-getting-help.md %}">Help and admin</a></h3>
    <dl>
      <dt><code>man cmd</code></dt><dd>the manual page</dd>
      <dt><code>man -k word</code></dt><dd>find the command</dd>
      <dt><code>cmd --help</code></dt><dd>quick option list</dd>
      <dt><code>sudo cmd</code></dt><dd>run one command as root</dd>
      <dt><code>visudo</code></dt><dd>edit <code>/etc/sudoers</code> safely</dd>
      <dt><code>/etc /usr /var</code></dt><dd>config, software, changing data</dd>
    </dl>
  </section>
</div>
