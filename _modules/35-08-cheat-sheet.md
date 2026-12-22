---
title: "Cheat sheet"
order: 8
level: debugging
summary: "Section 35 on one page: bug kinds, printk, oops, debug options, SysRq and debuggers, probing, bisecting."
topics: ["cheat sheet"]
---

## Debugging on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/35-01-kernel-bugs.md %}">Kernel bugs</a></h3>
    <dl>
      <dt>kinds</dt><dd>crash, hang, corruption, race, leak, regression</dd>
      <dt>ladder</dt><dd>printk, dyndbg, tracing, sanitizers, debugger</dd>
      <dt>step 0</dt><dd>reproduce, shrink, loop, write down version and config</dd>
      <dt><code>tainted</code></dt><dd><code>/proc/sys/kernel/tainted</code> non-zero: be careful with the report</dd>
      <dt>where</dt><dd>anything that crashes: the lab VM</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/35-02-printk.md %}">printk</a></h3>
    <dl>
      <dt>levels</dt><dd>0 <code>emerg</code> to 7 <code>debug</code>; <code>pr_*()</code>, <code>dev_*()</code></dd>
      <dt><code>sys/kernel/printk</code></dt><dd>4 numbers: console, default, minimum, boot default</dd>
      <dt><code>/dev/kmsg</code></dt><dd>ring buffer; <code>dmesg -w</code>, <code>journalctl -k</code></dd>
      <dt>noise</dt><dd><code>printk_ratelimited()</code>, <code>pr_*_once()</code></dd>
      <dt>dyndbg</dt><dd><code>echo 'file x.c +p' &gt; /proc/dynamic_debug/control</code></dd>
      <dt>boot</dt><dd><code>dyndbg="module usbcore +p"</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/35-03-oops.md %}">Oops</a></h3>
    <dl>
      <dt>read</dt><dd>first oops, <code>RIP</code>, <code>Code:</code>, call trace bottom up, <code>Tainted:</code></dd>
      <dt><code>WARN_ON_ONCE()</code></dt><dd>trace and carry on; taint <code>W</code></dd>
      <dt><code>BUG()</code></dt><dd>oopses on purpose; discouraged</dd>
      <dt>panic switches</dt><dd><code>panic_on_oops</code>, <code>panic_on_warn</code>, <code>panic=N</code></dd>
      <dt>decode</dt><dd><code>scripts/decode_stacktrace.sh</code>, <code>scripts/faddr2line</code></dd>
      <dt>kdump</dt><dd>second kernel saves memory; open with <code>crash</code> or drgn</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/35-04-debug-options.md %}">Debug options</a></h3>
    <dl>
      <dt><code>KASAN</code></dt><dd>out-of-bounds, use after free; lab</dd>
      <dt><code>KFENCE</code></dt><dd>same, sampled; fine in production</dd>
      <dt><code>UBSAN</code>, <code>KCSAN</code></dt><dd>undefined behaviour; data races</dd>
      <dt><code>DEBUG_KMEMLEAK</code></dt><dd><code>echo scan &gt; /sys/kernel/debug/kmemleak</code></dd>
      <dt><code>PROVE_LOCKING</code></dt><dd>lockdep; <code>DEBUG_ATOMIC_SLEEP</code> for sleeping in atomic</dd>
      <dt><code>DEBUG_INFO_BTF</code></dt><dd>type data for BPF tools</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/35-05-sysrq-and-debuggers.md %}">SysRq &amp; debuggers</a></h3>
    <dl>
      <dt><code>echo w &gt; /proc/sysrq-trigger</code></dt><dd>blocked tasks; <code>l</code> CPUs, <code>t</code> all tasks</dd>
      <dt>rescue</dt><dd><code>s</code>, <code>u</code>, <code>b</code>: sync, remount read-only, reboot</dd>
      <dt><code>kernel.sysrq</code></dt><dd>0, 1 or a bitmask (keyboard only)</dd>
      <dt>kgdb / kdb</dt><dd>serial gdb stub / console debugger</dd>
      <dt>QEMU + gdb</dt><dd><code>-s -S</code>, <code>vmlinux</code>, <code>nokaslr</code>, <code>lx-dmesg</code>, <code>lx-ps</code></dd>
      <dt>drgn</dt><dd>Python on live memory or a vmcore</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/35-06-probing.md %}">Probing</a></h3>
    <dl>
      <dt><code>trace_printk()</code></dt><dd>printk into the trace buffer</dd>
      <dt>tracepoints</dt><dd>fixed events; filter by field</dd>
      <dt>kprobes</dt><dd>any function; names change per version</dd>
      <dt>bpftrace</dt><dd><code>kprobe:vfs_read { @[comm] = count(); }</code></dd>
      <dt>order</dt><dd>count, narrow, follow, edit source last</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/35-07-bisecting.md %}">Bisecting</a></h3>
    <dl>
      <dt>start</dt><dd><code>git bisect start BAD GOOD</code></dd>
      <dt>answer</dt><dd><code>git bisect good</code>, <code>bad</code>, <code>skip</code></dd>
      <dt>automate</dt><dd><code>git bisect run script</code>: 0 good, 1-127 bad, 125 skip</dd>
      <dt>cost</dt><dd>about log2(commits) builds</dd>
      <dt>finish</dt><dd><code>git bisect log</code>, <code>git bisect reset</code></dd>
      <dt>report</dt><dd>maintainers + list; <code>#regzbot introduced:</code></dd>
    </dl>
  </section>
</div>
