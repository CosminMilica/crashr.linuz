---
title: "Cheat sheet"
order: 7
level: monitoring
summary: "Section 8 on one page: top, lsof, strace, threads, resource tools and cgroups."
topics: ["cheat sheet"]
---

## Monitoring on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-01-top.md %}">top</a></h3>
    <dl>
      <dt><code>top</code></dt><dd>live process list, busiest first</dd>
      <dt><code>P</code> / <code>M</code></dt><dd>sort by CPU / by memory</dd>
      <dt><code>T</code></dt><dd>sort by total CPU time</dd>
      <dt><code>u</code> / <code>f</code></dt><dd>one user only / choose columns</dd>
      <dt><code>top -p pid</code></dt><dd>watch only these processes</dd>
      <dt><code>RES</code></dt><dd>memory really in RAM</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-02-open-files.md %}">Open files</a></h3>
    <dl>
      <dt><code>lsof /path</code></dt><dd>who has this file open</dd>
      <dt><code>lsof +D dir</code></dt><dd>open files under <code>dir</code></dd>
      <dt><code>lsof -p pid</code></dt><dd>everything a process holds</dd>
      <dt><code>lsof +L1</code></dt><dd>deleted files still open</dd>
      <dt><code>cwd txt mem</code></dt><dd>FD roles: directory, program, library</dd>
      <dt><code>3u</code></dt><dd>descriptor 3, read and write</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-03-tracing.md %}">Tracing calls</a></h3>
    <dl>
      <dt><code>strace cmd</code></dt><dd>every system call, to stderr</dd>
      <dt><code>-o file</code></dt><dd>save the trace</dd>
      <dt><code>-f</code> / <code>-ff</code></dt><dd>follow children / one file each</dd>
      <dt><code>-e openat</code></dt><dd>only some calls</dd>
      <dt><code>-p pid</code></dt><dd>attach to a running process</dd>
      <dt><code>= -1 ENOENT</code></dt><dd>failed: no such file</dd>
      <dt><code>ltrace cmd</code></dt><dd>shared library calls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-04-threads.md %}">Threads</a></h3>
    <dl>
      <dt>TID</dt><dd>thread ID; the main thread's equals the PID</dd>
      <dt><code>ps m</code></dt><dd>processes with their threads</dd>
      <dt><code>ps -eLf</code></dt><dd>one line per thread</dd>
      <dt><code>top</code> + <code>H</code></dt><dd>toggle thread view</dd>
      <dt><code>/proc/PID/task</code></dt><dd>one directory per thread</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}">CPU</a></h3>
    <dl>
      <dt><code>time cmd</code></dt><dd>real, user and sys time</dd>
      <dt><code>uptime</code></dt><dd>load average: 1, 5, 15 minutes</dd>
      <dt><code>nproc</code></dt><dd>core count, to compare with the load</dd>
      <dt><code>nice -n 10 cmd</code></dt><dd>start with lower priority</dd>
      <dt><code>renice 19 pid</code></dt><dd>be as nice as possible</dd>
      <dt><code>-20</code> .. <code>19</code></dt><dd>nice range; below 0 needs root</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}">Memory</a></h3>
    <dl>
      <dt><code>free -h</code></dt><dd>watch the available column</dd>
      <dt>minor fault</dt><dd>page in RAM, just mapped: cheap</dd>
      <dt>major fault</dt><dd>page read from disk: slow</dd>
      <dt><code>/usr/bin/time</code></dt><dd>page faults of one command</dd>
      <dt><code>ps -o maj_flt</code></dt><dd>major faults of a process</dd>
      <dt><code>vmstat 2</code></dt><dd>steady <code>so</code> means memory is short</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}">Disk I/O</a></h3>
    <dl>
      <dt><code>iostat -d 2</code></dt><dd>per-device rates</dd>
      <dt><code>iostat -x</code></dt><dd><code>%util</code>: how busy each disk is</dd>
      <dt><code>iotop</code></dt><dd>threads using the disk most (root)</dd>
      <dt><code>be/4</code></dt><dd>I/O class and level; lower first</dd>
      <dt><code>ionice -c3 cmd</code></dt><dd>disk only when idle</dd>
      <dt><code>pidstat -p pid</code></dt><dd>one process; add <code>1</code> to repeat every second</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/08-06-cgroups.md %}">cgroups</a></h3>
    <dl>
      <dt><code>/sys/fs/cgroup</code></dt><dd>the cgroup tree, as files; <code>/proc/PID/cgroup</code> says where a process is</dd>
      <dt><code>cgroup.procs</code></dt><dd>members; write a PID to move it in</dd>
      <dt><code>memory.max</code></dt><dd>limit; <code>max</code> = none here</dd>
      <dt><code>cpu.stat</code></dt><dd>CPU used over the cgroup's life</dd>
      <dt><code>systemd-cgtop</code></dt><dd>top, per cgroup</dd>
    </dl>
  </section>
</div>
