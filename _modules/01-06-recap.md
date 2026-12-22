---
title: "Recap: the big picture"
order: 6
level: introduction
summary: "Modules 01–05 as a cheat sheet: the stack and every key term on one page."
topics: ["cheat sheet", "stack"]
takeaways:
  - "The stack from bottom to top is hardware, kernel, then user space."
  - "Kernel mode has full access; user mode is boxed in, so a crash stays local."
  - "A process asks the kernel for things through system calls, and `fork()` plus `exec()` start every program except `init`."
  - "User space splits loosely into applications, utility services and basic services."
  - "A UID decides what a process may touch; root may touch everything but is still a user process."
---

## The stack

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">User space</span><span class="stack-mode">user mode</span></div>
    <ul><li>Applications</li><li>Utility services</li><li>Basic services</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Kernel</span><span class="stack-mode">kernel mode</span></div>
    <ul><li>Processes</li><li>Memory</li><li>Device drivers</li><li>System calls</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Hardware</span></div>
    <ul><li>CPU</li><li>Main memory</li><li>Devices</li></ul>
  </div>
</figure>

## Key terms

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/01-01-levels-and-layers.md %}">Levels and layers</a></h3>
    <dl>
      <dt>abstraction</dt><dd>ignore the details, focus on what a part does</dd>
      <dt>levels</dt><dd>hardware → kernel → user space, bottom to top</dd>
      <dt>kernel mode</dt><dd>full access to CPU and memory; a bug can crash everything</dd>
      <dt>user mode</dt><dd>limited, safe access; a crash stays local</dd>
      <dt>kernel space</dt><dd>memory only the kernel can reach</dd>
      <dt>user space</dt><dd>memory user processes can reach</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/01-02-hardware.md %}">Hardware</a></h3>
    <dl>
      <dt>bit</dt><dd>one 0 or 1 in memory</dd>
      <dt>RAM</dt><dd>holds the kernel, every process and all I/O</dd>
      <dt>CPU</dt><dd>reads instructions and data from memory, writes results back</dd>
      <dt>state</dt><dd>an arrangement of bits, or what a process is doing now</dd>
      <dt>image</dt><dd>one actual arrangement of bits (<code>vmlinuz</code> = kernel image)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}">The kernel</a></h3>
    <dl>
      <dt>time slice</dt><dd>a process's short turn on the CPU</dd>
      <dt>context switch</dt><dd>the kernel hands the CPU to another process</dd>
      <dt>virtual memory</dt><dd>each process sees its own memory, as if alone</dd>
      <dt>MMU</dt><dd>CPU part that translates virtual to physical addresses</dd>
      <dt>page table</dt><dd>the map the MMU uses, kept by the kernel</dd>
      <dt>device driver</dt><dd>kernel code that runs hardware behind one interface</dd>
      <dt>system call</dt><dd>a process asking the kernel to do something</dd>
      <dt>pseudodevice</dt><dd>looks like a device, pure software (<code>/dev/random</code>)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}#5-system-calls">Starting a program</a></h3>
    <dl>
      <dt><code>fork()</code></dt><dd>the kernel copies the calling process</dd>
      <dt><code>exec(prog)</code></dt><dd>replaces the process with <code>prog</code></dd>
      <dt><code>ls</code></dt><dd>shell → <code>fork()</code> → copy → <code>exec(ls)</code> → <code>ls</code></dd>
      <dt><code>init</code></dt><dd>the only process not started by <code>fork()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/01-04-user-space.md %}">User space</a></h3>
    <dl>
      <dt>userland</dt><dd>informal name for user space, or its programs</dd>
      <dt>applications</dt><dd>top: UI, web browser</dd>
      <dt>utility services</dt><dd>middle: mail, printing, databases, DNS cache</dd>
      <dt>basic services</dt><dd>bottom: network config, communication bus, logging</dd>
      <dt>syslog</dt><dd>the standard service programs send logs to</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/01-05-users.md %}">Users</a></h3>
    <dl>
      <dt>user</dt><dd>runs processes and owns files</dd>
      <dt>UID</dt><dd>the number the kernel uses instead of a username</dd>
      <dt>runs as</dt><dd>the user that owns a process</dd>
      <dt>root</dt><dd>superuser: any process, any file, but still user mode</dd>
      <dt>group</dt><dd>a set of users that share file access</dd>
    </dl>
  </section>
</div>

Next, [Shell basics]({{ site.baseurl }}{% link _modules/02-01-the-shell.md %}) starts at the top of the stack: the shell.
