---
title: "Call graphs"
order: 8
level: ftrace
summary: "The function_graph tracer: see which kernel functions a function calls, nested like code, with the time each one took."
topics: ["function_graph", "set_graph_function", "max_graph_depth"]
takeaways:
  - "`function_graph` hooks entry and return, printing calls nested like source code with a duration on each."
  - "Start it with `echo vfs_read > set_graph_function`, then `echo function_graph > current_tracer`."
  - "Markers flag slow calls: `+` over 10 µs, `!` over 100 µs, `#` over 1 ms, `@` over 100 ms."
  - "Tracing children adds cost to the parent's time; use `set_ftrace_filter` for an accurate time on one function."
  - "`funcgraph-retval` shows each function's return value, so you can find who returned the error."
---

## What it shows

The `function` tracer from earlier in this section prints one line per call. The **`function_graph`** tracer goes further: it hooks both the **entry** and the **return** of each function, so it can print the calls nested like source code and time each one.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 84" role="img" aria-label="A caller enters a traced function. The entry hook saves the start time, the function body runs and its child calls are traced too, the return hook computes the duration as now minus start, and one closing line with the duration goes into the ring buffer.">
    <defs><marker id="cg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 30H154" marker-end="url(#cg-head)" />
    <path class="edge" d="M293 30H310" marker-end="url(#cg-head)" />
    <path class="edge" d="M449 30H466" marker-end="url(#cg-head)" />
    <path class="edge" d="M605 30H622" marker-end="url(#cg-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="134" height="40" rx="8" /><text x="68" y="30">caller</text></g>
    <g class="node node--call"><rect x="157" y="10" width="134" height="40" rx="8" /><text x="224" y="30">entry hook</text></g>
    <g class="node node--proc"><rect x="313" y="10" width="134" height="40" rx="8" /><text x="380" y="30">body</text></g>
    <g class="node node--call"><rect x="469" y="10" width="134" height="40" rx="8" /><text x="536" y="30">return hook</text></g>
    <g class="node node--ok"><rect x="625" y="10" width="134" height="40" rx="8" /><text x="692" y="30">ring buffer</text></g>
    <text class="edge-label" x="224" y="74">save start</text>
    <text class="edge-label" x="380" y="74">children nest</text>
    <text class="edge-label" x="536" y="74">now − start</text>
    <text class="edge-label" x="692" y="74">"} 4.88 us"</text>
  </svg>
  <figcaption>Hooks on both ends of each function give you the nesting and the duration</figcaption>
</figure>

Use it to learn how a kernel code path really flows, and to find which child call holds the time when a function is slow.

## Graph one function

Pick the function to start from, switch tracers, read, then undo both:

```
# cd /sys/kernel/tracing
# echo vfs_read > set_graph_function
# echo function_graph > current_tracer
# cat trace_pipe
 2)               |  vfs_read() {
 2)               |    rw_verify_area() {
 2)   0.214 us    |      security_file_permission();
 2)   0.690 us    |    }
 2)               |    ext4_file_read_iter() {
 2)               |      filemap_read() {
 2)   0.391 us    |        filemap_get_pages();
 2)   0.877 us    |        copy_page_to_iter();
 2)   0.183 us    |        touch_atime();
 2)   2.954 us    |      }
 2)   3.412 us    |    }
 2)   4.880 us    |  }
 5) ! 812.447 us  |  } /* vfs_read */
^C
# echo nop > current_tracer
# echo > set_graph_function
```

A function with no children prints on one line with its time. A parent opens with `{` and its time appears on the closing `}`. The last line is a read that waited on disk; its opening line scrolled away, so the kernel adds the name as a comment.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> 5)</code><small>CPU</small></span>
    <span class="part part--4"><code> !</code><small>delay marker</small></span>
    <span class="part part--2"><code> 812.447 us</code><small>duration</small></span>
    <span class="part part--plain"><code>  |  </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>} /* vfs_read */</code><small>call tree</small></span>
  </div>
  <figcaption>One function_graph line: where, how slow, how long, and which call</figcaption>
</figure>

The marker flags slow calls so your eye finds them:

| Marker | Duration over |
|---|---|
| `$` | 1 s |
| `@` | 100 ms |
| `*` | 10 ms |
| `#` | 1 ms |
| `!` | 100 µs |
| `+` | 10 µs |

> **Note:** `trace_pipe` is handy for a quick look but floods the terminal. For real work, let the trace collect for a few seconds and then save the `trace` file to disk, as shown with the function tracer earlier in this section.

## Overhead and accuracy

Tracing every child call costs time, and that time lands inside the parent's duration. The numbers are still good for finding where a big latency comes from, since a 800 µs disk wait dwarfs a few µs of tracing. When you need an accurate time for one function, trace only that function:

```
# echo vfs_read > set_ftrace_filter      # trace vfs_read, none of its children
```

The parent duration drops, because it no longer includes the cost of hooking every child.

| File | What it does |
|---|---|
| `set_graph_function` | start graphs at these functions (empty = all functions) |
| `set_graph_notrace` | skip these functions and everything they call |
| `set_ftrace_filter` | trace only these functions (cheaper, more accurate) |
| `max_graph_depth` | stop after N levels; `1` shows only the first kernel function entered from user space |
| `set_ftrace_pid` | only these PIDs |

## Output options

Each option is a file under `options/`; write `1` or `0` to it:

| Option | Effect |
|---|---|
| `funcgraph-proc` | process name and PID on every line |
| `funcgraph-abstime` | timestamp on every line |
| `funcgraph-tail` | function name on every closing `}` |
| `funcgraph-irqs` | set to `0` to hide interrupt handlers that land in your graph |
| `funcgraph-overhead` | the delay markers above |
| `funcgraph-retval` | the return value of each function (Linux 6.5+) |
| `sleep-time` | set to `0` to stop counting time the task spent off-CPU |

`funcgraph-retval` is a quick way to find which function returned the error code you see in user space: graph the system call and look for the first negative value.

> **Key idea:** `function_graph` prints the kernel's call tree with a duration on each call. Start it at one function with `set_graph_function`, follow the markers to the slow child, and narrow with `set_ftrace_filter` when you need exact times.
