---
title: "Cheat sheet"
order: 7
level: meet-the-kernel
summary: "Section 18 on one page: Unix ideas, the license, contexts, Linux's own designs, versions and the patch path."
topics: ["cheat sheet"]
---

## Meet the kernel on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/18-01-unix-roots.md %}">Unix roots</a></h3>
    <dl>
      <dt>five ideas</dt><dd>few syscalls, files, C, cheap <code>fork()</code>, simple IPC</dd>
      <dt>fds</dt><dd>pipes, sockets, <code>eventfd</code>, <code>timerfd</code>, <code>signalfd</code>, <code>pidfd</code>, <code>memfd</code></dd>
      <dt><code>clone()</code></dt><dd>what glibc's <code>fork()</code> really calls</dd>
      <dt>mechanism</dt><dd>the kernel provides it; user space sets policy</dd>
      <dt><code>/proc/self/fd</code></dt><dd>your open descriptors</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/18-02-enter-linux.md %}">Enter Linux</a></h3>
    <dl>
      <dt>1991</dt><dd>Linus Torvalds, a 386, Unix-like but no Unix code</dd>
      <dt><code>arch/</code></dt><dd>one directory per CPU family; <code>um</code> runs as a process</dd>
      <dt>GPLv2 only</dt><dd><code>SPDX-License-Identifier</code> in every file</dd>
      <dt>syscall note</dt><dd>user programs may use any license</dd>
      <dt><code>EXPORT_SYMBOL_GPL</code></dt><dd>only for GPL-compatible modules</dd>
      <dt><code>tainted</code></dt><dd><code>/proc/sys/kernel/tainted</code>, bit 0 = proprietary</dd>
      <dt>size</dt><dd>~38 M lines of C, 70% drivers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/18-03-kernel-at-work.md %}">Kernel at work</a></h3>
    <dl>
      <dt>doors in</dt><dd>syscall, fault, interrupt</dd>
      <dt>process context</dt><dd>for <code>current</code>; may sleep</dd>
      <dt>interrupt context</dt><dd>no task; must not sleep, use <code>GFP_ATOMIC</code></dd>
      <dt><code>in_task()</code></dt><dd>reads <code>preempt_count</code> bits</dd>
      <dt><code>SYSCALL_DEFINEn</code></dt><dd>defines a syscall handler</dd>
      <dt><code>__user</code></dt><dd>user pointer; use <code>copy_from_user()</code></dd>
      <dt>kernel threads</dt><dd>children of <code>kthreadd</code>, <code>mm == NULL</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/18-04-linux-vs-unix.md %}">Linux vs Unix</a></h3>
    <dl>
      <dt>modules</dt><dd>load code at runtime, <code>kernel/module/</code></dd>
      <dt>threads</dt><dd>tasks sharing <code>mm</code>, <code>files</code>: <code>CLONE_VM</code>, <code>CLONE_FILES</code></dd>
      <dt>preemption</dt><dd><code>PREEMPT_LAZY</code> default; <code>PREEMPT_RT</code> in mainline</dd>
      <dt>device model</dt><dd><code>kobject</code> → sysfs → uevent → udev</dd>
      <dt>left out</dt><dd>STREAMS, pageable kernel memory, stable internal API</dd>
      <dt>since 2010</dt><dd>namespaces, cgroup v2, eBPF, io_uring, Rust</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/18-05-versions.md %}">Versions</a></h3>
    <dl>
      <dt><code>7.0.12-xyz</code></dt><dd>major, release, stable update, local tag</dd>
      <dt>merge window</dt><dd>2 weeks of new features, ends with -rc1</dd>
      <dt>-rc2 … -rc8</dt><dd>weekly, fixes only</dd>
      <dt>stable</dt><dd>fixes already in mainline, ≤ 100 lines</dd>
      <dt>longterm</dt><dd>about one release a year, kept for years</dd>
      <dt>linux-next</dt><dd>daily merge of all subsystem trees</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/18-06-community.md %}">Community</a></h3>
    <dl>
      <dt>LKML</dt><dd><code>linux-kernel@vger.kernel.org</code></dd>
      <dt>lore</dt><dd><code>lore.kernel.org</code>: every list, searchable</dd>
      <dt><code>MAINTAINERS</code></dt><dd><code>M:</code> <code>L:</code> <code>S:</code> <code>T:</code> <code>F:</code> per subsystem</dd>
      <dt><code>get_maintainer.pl</code></dt><dd>whom to send a patch to</dd>
      <dt>path</dt><dd>list → subsystem tree → linux-next → Linus</dd>
      <dt><code>Signed-off-by</code></dt><dd>a human certifies the origin</dd>
    </dl>
  </section>
</div>
