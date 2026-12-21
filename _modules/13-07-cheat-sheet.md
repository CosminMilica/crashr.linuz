---
title: "Cheat sheet"
order: 7
level: user-environment
summary: "Section 13 on one page: startup files, their load order and what goes in them."
topics: ["cheat sheet"]
---

## User environment on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/13-01-ground-rules.md %}">Ground rules</a></h3>
    <dl>
      <dt><code>~/.bashrc</code></dt><dd>your shell's main startup file</dd>
      <dt><code>/etc/skel</code></dt><dd>defaults copied into new homes</dd>
      <dt><code>useradd -m</code></dt><dd>creates the home from <code>/etc/skel</code></dd>
      <dt>simple</dt><dd>few files, short ones</dd>
      <dt>readable</dt><dd>a comment above every part</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/13-02-when-to-change.md %}">When to change</a></h3>
    <dl>
      <dt>prompt</dt><dd>a good reason</dd>
      <dt>local software</dt><dd>a good reason, but try a wrapper first</dd>
      <dt>broken files</dt><dd>a good reason</dd>
      <dt><code>/etc/profile</code></dt><dd>runs before yours; read it first</dd>
      <dt><code>exec prog "$@"</code></dt><dd>last line of a wrapper script</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/13-03-building-blocks.md %}">Building blocks</a></h3>
    <dl>
      <dt><code>PATH</code></dt><dd><code>~/.local/bin</code>, <code>/usr/local/bin</code>, <code>/usr/bin</code></dd>
      <dt><code>.</code> in PATH</dt><dd>never; type <code>./prog</code></dd>
      <dt><code>MANPATH</code></dt><dd>don't set; check with <code>manpath</code></dd>
      <dt><code>PS1</code></dt><dd>the prompt: <code>'\u@\h:\w\$ '</code></dd>
      <dt><code>type name</code></dt><dd>is it an alias, function or program</dd>
      <dt><code>umask 022</code></dt><dd>others read; <code>077</code> others see nothing</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/13-04-load-order.md %}">Load order</a></h3>
    <dl>
      <dt>login</dt><dd><code>/etc/profile</code>, then first of <code>.bash_profile</code>, <code>.bash_login</code>, <code>.profile</code></dd>
      <dt>non-login</dt><dd><code>/etc/bash.bashrc</code>, then <code>.bashrc</code></dd>
      <dt>script</dt><dd>only <code>$BASH_ENV</code></dd>
      <dt><code>. ~/.bashrc</code></dt><dd>the one line for <code>.bash_profile</code></dd>
      <dt><code>shopt login_shell</code></dt><dd>is this a login shell</dd>
      <dt><code>$-</code></dt><dd>contains <code>i</code> if the shell is interactive</dd>
      <dt><code>.zshrc</code> / <code>.cshrc</code></dt><dd>zsh / tcsh equivalents</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/13-05-new-user-defaults.md %}">New user defaults</a></h3>
    <dl>
      <dt>test users</dt><dd>write from scratch, log in every way, copy, retest</dd>
      <dt>shell</dt><dd>bash; users switch with <code>chsh</code></dd>
      <dt><code>VISUAL</code> / <code>EDITOR</code></dt><dd>editor programs open; set both</dd>
      <dt><code>PAGER=less</code></dt><dd>the default text viewer</dd>
      <dt><code>LESS=-R</code></dt><dd>options for <code>less</code>: colors</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/13-06-pitfalls.md %}">Pitfalls</a></h3>
    <dl>
      <dt><code>DISPLAY</code>, <code>TERM</code></dt><dd>never set them</dd>
      <dt>library path</dt><dd>never set <code>LD_LIBRARY_PATH</code>; use a wrapper</dd>
      <dt><code>echo</code></dt><dd>breaks <code>scp</code>, <code>sftp</code>, <code>rsync</code></dd>
      <dt>GUI programs</dt><dd>never start them from a startup file</dd>
      <dt><code>environment.d</code></dt><dd>variables for the graphical session</dd>
    </dl>
  </section>
</div>
