---
title: "First 60 seconds"
order: 10
level: introduction
summary: "Why you need a method, and the ten-command Linux checklist to run in the first minute of any investigation."
topics: ["checklist", "uptime", "vmstat", "iostat"]
takeaways:
  - "A methodology fixes the order of checks so you do not guess or skip whole areas."
  - "The 60-second checklist runs ten standard tools, from `uptime` to `top`."
  - "In `vmstat`, look for `r` above the CPU count, non-zero `si`/`so` and high `wa`."
  - "`iostat -sxz 1` shows high `await` or `%util` near 100; `sar -n TCP,ETCP 1` shows retransmits."
---

## Why a method

Without a method, an investigation turns into guesswork: try random things and hope one helps. That wastes time and leaves whole areas unchecked. A **methodology** writes down the steps in advance, so you check the important things in a sensible order. The Methods section collects many of them.

The simplest one is a checklist of tools:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 60" role="img" aria-label="The 60-second checklist points to a suspect resource. You then apply a method for that resource, and finally drill down with specific tools.">
    <defs><marker id="sixty-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 30H195" marker-end="url(#sixty-head)" />
    <path class="edge" d="M368 30H391" marker-end="url(#sixty-head)" />
    <path class="edge" d="M564 30H587" marker-end="url(#sixty-head)" />
    <g class="node node--ok"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">60-s checklist</text></g>
    <g class="node node--call"><rect x="197" y="10" width="170" height="40" rx="8" /><text x="282" y="30">suspect resource</text></g>
    <g class="node node--proc"><rect x="393" y="10" width="170" height="40" rx="8" /><text x="478" y="30">method for it</text></g>
    <g class="node node--proc"><rect x="589" y="10" width="170" height="40" rx="8" /><text x="674" y="30">drill-down tools</text></g>
  </svg>
  <figcaption>The checklist is a first pass that tells you where to dig</figcaption>
</figure>

## The 60-second checklist

Run these on the slow Linux server, in order. They are standard tools, so they are almost always there:

| # | Command | Shows | Look for |
|---|---|---|---|
| 1 | `uptime` | load averages over 1, 5 and 15 minutes | is load rising or falling? |
| 2 | <code>dmesg -T &#124; tail</code> | the latest kernel messages | OOM kills, disk or network errors |
| 3 | `vmstat -SM 1` | run queue, memory, swapping, CPU split | `r` above the CPU count, non-zero `si`/`so`, high `wa` |
| 4 | `mpstat -P ALL 1` | usage of each CPU | one hot CPU: a single thread is the limit |
| 5 | `pidstat 1` | CPU per process, user vs system | unexpected processes using CPU |
| 6 | `iostat -sxz 1` | per disk: IOPS, throughput, wait time, % busy | high `await`, `%util` near 100 |
| 7 | `free -m` | memory use, including the page cache | `available` close to zero |
| 8 | `sar -n DEV 1` | per network interface: packets and throughput | close to the link speed |
| 9 | `sar -n TCP,ETCP 1` | TCP connection rates and retransmits | retransmits (`retrans/s`) |
| 10 | `top` | everything at a glance | confirm what you found |

Stop each interval tool with `Ctrl-C` after a few lines. Most of these were introduced in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}) and [top]({{ site.baseurl }}{% link _modules/08-01-top.md %}).

> **Note:** `mpstat`, `pidstat`, `iostat` and `sar` come from the **sysstat** package (`apt install sysstat` or `dnf install sysstat`). On many distributions `dmesg` needs `sudo`; `journalctl -k` shows the same kernel messages. If your `iostat` rejects `-s`, use `iostat -xz 1`.

You can follow the same checklist on a monitoring dashboard, as long as it shows these metrics.

> **Key idea:** a method beats guessing. Start every Linux investigation with the ten checklist commands; they take a minute and tell you which resource to dig into.
