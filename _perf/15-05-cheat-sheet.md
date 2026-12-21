---
title: "Cheat sheet"
order: 5
level: bpf
summary: "Section 15 on one page: BCC tools and packages, multi-tools, bpftrace one-liners, the language, probe types and functions."
topics: ["cheat sheet"]
---

## BPF on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-01-bcc-tools.md %}">BCC: install</a></h3>
    <dl>
      <dt><code>bpfcc-tools</code></dt><dd>Debian, Ubuntu: <code>biolatency-bpfcc</code>...</dd>
      <dt><code>bcc-tools</code></dt><dd>Fedora, RHEL: <code>/usr/share/bcc/tools/</code></dd>
      <dt><code>libbpf-tools</code></dt><dd>CO-RE builds: no compiler, no headers, instant start</dd>
      <dt>BTF</dt><dd><code>/sys/kernel/btf/vmlinux</code> must exist for CO-RE and <code>fentry</code></dd>
      <dt>Headers</dt><dd>Python tools need <code>linux-headers-$(uname -r)</code></dd>
      <dt><code>tool -h</code></dt><dd>usage, with examples at the end</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-01-bcc-tools.md %}">BCC: single-purpose</a></h3>
    <dl>
      <dt><code>execsnoop</code></dt><dd>new processes</dd>
      <dt><code>opensnoop</code></dt><dd>file opens</dd>
      <dt><code>biolatency -mF</code></dt><dd>disk latency histogram, by I/O flags</dd>
      <dt><code>ext4slower 1</code></dt><dd>ext4 operations over 1 ms</dd>
      <dt><code>runqlat</code></dt><dd>CPU run queue wait</dd>
      <dt><code>tcplife</code></dt><dd>TCP sessions with duration and bytes</dd>
      <dt><code>offcputime</code></dt><dd>blocked time by stack</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-01-bcc-tools.md %}">BCC: multi-tools</a></h3>
    <dl>
      <dt><code>funccount 'vfs_*'</code></dt><dd>count function calls</dd>
      <dt><code>stackcount f</code></dt><dd>count stacks leading to <code>f</code></dd>
      <dt><code>trace 'f "%d", arg1'</code></dt><dd>print each call, printf-style</dd>
      <dt><code>argdist -H 'r::f()'</code></dt><dd>histogram of return values</dd>
      <dt><code>funclatency f</code></dt><dd>latency histogram of <code>f</code></dd>
      <dt><code>p: r: t: u:</code></dt><dd>entry, return, tracepoint, USDT; <code>c</code> = libc</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-02-bpftrace-one-liners.md %}">bpftrace: basics</a></h3>
    <dl>
      <dt><code>bpftrace -e '...'</code></dt><dd>run a one-liner</dd>
      <dt><code>bpftrace -l 'k:vfs_*'</code></dt><dd>list matching probes</dd>
      <dt><code>bpftrace -lv probe</code></dt><dd>its arguments</dd>
      <dt><code>bpftrace --info</code></dt><dd>what the kernel supports</dd>
      <dt><code>*.bt</code></dt><dd>shipped tools: <code>/usr/sbin</code> or <code>/usr/share/bpftrace/tools</code></dd>
      <dt><code>Ctrl-C</code></dt><dd>stop and print all maps</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-02-bpftrace-one-liners.md %}">bpftrace: one-liners</a></h3>
    <dl>
      <dt>Processes</dt><dd><code>t:syscalls:<wbr>sys_enter_execve { join(args.argv); }</code></dd>
      <dt>Syscalls</dt><dd><code>t:raw_syscalls:<wbr>sys_enter { @[comm] = count(); }</code></dd>
      <dt>On CPU</dt><dd><code>profile:hz:99 /pid/ { @[kstack] = count(); }</code></dd>
      <dt>Opens</dt><dd><code>t:syscalls:<wbr>sys_enter_openat { printf("%s %s\n", comm, str(args.filename)); }</code></dd>
      <dt>Disk I/O</dt><dd><code>t:block:<wbr>block_rq_issue { @ = hist(args.bytes); }</code></dd>
      <dt>TCP recv</dt><dd><code>fexit:<wbr>tcp_recvmsg /retval &gt;= 0/ { @ = hist(retval); }</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-03-writing-bpftrace.md %}">bpftrace: language</a></h3>
    <dl>
      <dt><code>probe /filter/ { }</code></dt><dd>when, only if, do</dd>
      <dt><code>BEGIN</code> / <code>END</code></dt><dd>program start / end</dd>
      <dt><code>pid comm nsecs</code></dt><dd>built-ins: facts about the event</dd>
      <dt><code>$x</code></dt><dd>scratch: one action block only</dd>
      <dt><code>@m[tid]</code></dt><dd>map: global, keyed, printed at exit</dd>
      <dt>Timing</dt><dd>entry: <code>@s[tid] = nsecs</code>; return: <code>hist(nsecs - @s[tid])</code>, then <code>delete</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-04-bpftrace-reference.md %}">bpftrace: probes</a></h3>
    <dl>
      <dt><code>t</code> / <code>rt</code></dt><dd>tracepoint / raw tracepoint: stable</dd>
      <dt><code>f</code> / <code>fr</code></dt><dd>fentry / fexit: kernel functions with BTF types</dd>
      <dt><code>k</code> / <code>kr</code></dt><dd>kprobe / kretprobe: any kernel function</dd>
      <dt><code>u</code> / <code>ur</code> / <code>U</code></dt><dd>uprobe / uretprobe / USDT</dd>
      <dt><code>p</code> / <code>i</code></dt><dd><code>profile:hz:99</code> sampling / <code>interval:s:1</code> output</dd>
      <dt><code>s</code> / <code>h</code></dt><dd>software events / hardware counters</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/15-04-bpftrace-reference.md %}">bpftrace: functions</a></h3>
    <dl>
      <dt><code>count() sum() avg()</code></dt><dd>summaries kept in the kernel</dd>
      <dt><code>hist() lhist()</code></dt><dd>power-of-two / linear histograms</dd>
      <dt><code>printf() str()</code></dt><dd>print; read a string from a pointer</dd>
      <dt><code>kstack ustack</code></dt><dd>stack traces, optional depth</dd>
      <dt><code>delete() clear()</code></dt><dd>remove one key / all keys</dd>
      <dt><code>--unsafe</code></dt><dd>needed for <code>system()</code>, <code>signal()</code>, <code>override()</code></dd>
    </dl>
  </section>
</div>
