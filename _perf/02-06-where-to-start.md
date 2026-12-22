---
title: "Where to start"
order: 6
level: methods
summary: "Methods to avoid, checklists, the problem statement, the scientific method, the diagnosis cycle and the tools method."
topics: ["anti-methods", "problem statement", "scientific method", "checklists"]
takeaways:
  - "Always start a new issue with the problem statement: what, since when, what changed, who is affected."
  - "Avoid streetlight (only the tools you know), random change and blaming someone else."
  - "A checklist gives the most value in the least time but goes stale, so review it."
  - "Scientific method: question, hypothesis, prediction, test, analysis; change one thing at a time and undo failed experiments."
  - "A negative test hurts performance on purpose to see how the system reacts."
---

## A map of the methods

A method tells you where to begin and what to do next, so you don't wander through tools hoping something jumps out. The methods in this section, by type:

| Method | Type |
|---|---|
| streetlight, random change, blame someone else | anti-methods: what **not** to do |
| ad hoc checklist | observation and experiment |
| problem statement | gathering information |
| scientific method, diagnosis cycle | testing hypotheses |
| tools method, USE, RED | observation |
| workload characterization, drill-down, latency analysis, event tracing, baselines | observation |
| static tuning, cache tuning | observation and tuning |
| micro-benchmarking | experiment |
| performance mantras | tuning |

For a new problem, **always start with the problem statement**.

## Anti-methods

Three habits that feel like work but aren't a method:

| Anti-method | What it looks like | Why it fails |
|---|---|---|
| **streetlight** | run the tools you happen to know (often just `top`) and hope something shows up | you only look where the light is. You may find *an* issue, not *the* issue |
| **random change** | guess a tunable, change it up and down, keep whatever measures better | slow, and leaves behind changes nobody understands. A tweak that dodged a bug that is later fixed stays forever, and can backfire at peak load |
| **blame someone else** | "maybe it's the network, ask that team" | wastes other teams' time. You can spot it by the lack of data behind the claim |

> **Note:** when someone blames your component, ask for the data: which tools they ran, the output, and how they read it. Then get a second opinion on it.

## Ad hoc checklists

Support teams often run a short checklist on a new server once it carries real load. Each entry says what to run, what to look for and what it means:

| Check | Bad sign | Meaning |
|---|---|---|
| `iostat -x 1`, column `r_await` | consistently above a few ms on an SSD (10 ms on a hard disk) | reads are slow, or the disk is overloaded |
| `vmstat 1`, columns `si` and `so` | non-zero most of the time | the system is swapping: memory is short |
| `dmesg -T` | `Out of memory`, I/O errors | the kernel killed processes or hit device errors |

Checklists give the most value in the least time, and help a team check the same things the same way. But they are point-in-time advice that goes stale, and they only cover problems with a known, easy fix. Review them often.

## Problem statement

Before you log in anywhere, ask:

1. What makes you think there is a performance problem?
2. Has this system ever performed well?
3. What changed recently? Software, hardware, load?
4. Can you express the problem as latency or run time?
5. Does it affect other people or applications, or only you?
6. What is the environment? Software, hardware, versions, configuration?

The answers alone often point straight to the cause. This is the first method to use on any new issue.

## Scientific method

Investigate the unknown by forming hypotheses and testing them:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="Five steps in a row: question, hypothesis, prediction, test, analysis. If the analysis does not confirm the hypothesis, go back and form a new hypothesis.">
    <defs><marker id="start-sci-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M128 42H158" marker-end="url(#start-sci-head)" />
    <path class="edge" d="M286 42H316" marker-end="url(#start-sci-head)" />
    <path class="edge" d="M444 42H474" marker-end="url(#start-sci-head)" />
    <path class="edge" d="M602 42H632" marker-end="url(#start-sci-head)" />
    <path class="edge" d="M696 64V96H222V66" marker-end="url(#start-sci-head)" />
    <text class="edge-label" x="459" y="116">not confirmed: new hypothesis</text>
    <g class="node node--muted"><rect x="2" y="20" width="124" height="44" rx="8" /><text x="64" y="42">question</text></g>
    <g class="node node--proc"><rect x="160" y="20" width="124" height="44" rx="8" /><text x="222" y="42">hypothesis</text></g>
    <g class="node node--proc"><rect x="318" y="20" width="124" height="44" rx="8" /><text x="380" y="42">prediction</text></g>
    <g class="node node--call"><rect x="476" y="20" width="124" height="44" rx="8" /><text x="538" y="42">test</text></g>
    <g class="node node--ok"><rect x="634" y="20" width="124" height="44" rx="8" /><text x="696" y="42">analysis</text></g>
  </svg>
  <figcaption>The question is your problem statement; each failed test still rules something out</figcaption>
</figure>

A test can be **observational** (measure something) or **experimental** (change something and measure). An example:

| Step | |
|---|---|
| question | why did the app get slower after moving to a host with less RAM? |
| hypothesis | the page cache is smaller, so more reads go to disk |
| prediction | cache misses are higher on the new host |
| test | observe: compare cache miss rates on both hosts (for example with `cachestat`). Or experiment: shrink the cache on the old host and see if it slows down the same way |
| analysis | misses are 8x higher on the new host: consistent with the hypothesis |

- If an experiment doesn't help, **undo it** before trying the next one. Change one thing at a time.
- A **negative test** hurts performance on purpose (a smaller cache, a smaller record size) to learn how the system reacts. It is often easier than making it faster.

## Diagnosis cycle

A shorter loop with the same idea, like a doctor ordering one small test after another:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 160" role="img" aria-label="A cycle: a hypothesis leads to instrumentation, instrumentation produces data, and the data leads to a refined hypothesis.">
    <defs><marker id="start-cycle-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M442 32L540 106" marker-end="url(#start-cycle-head)" />
    <path class="edge" d="M466 130H246" marker-end="url(#start-cycle-head)" />
    <path class="edge" d="M170 106L276 32" marker-end="url(#start-cycle-head)" />
    <text class="edge-label" x="530" y="60">measure</text>
    <text class="edge-label" x="356" y="152">collect</text>
    <text class="edge-label" x="180" y="60">refine</text>
    <g class="node node--proc"><rect x="280" y="10" width="160" height="44" rx="8" /><text x="360" y="32">hypothesis</text></g>
    <g class="node node--call"><rect x="470" y="108" width="210" height="44" rx="8" /><text x="575" y="130">instrumentation</text></g>
    <g class="node node--ok"><rect x="80" y="108" width="164" height="44" rx="8" /><text x="162" y="130">data</text></g>
  </svg>
  <figcaption>Go from idea to data fast, so bad ideas die early</figcaption>
</figure>

## Tools method

1. List the performance tools you have (install more if you need them).
2. For each tool, list the useful metrics it shows.
3. For each metric, list how to read it.

You end up with a checklist of which tool to run and how to read it. It does find some bottlenecks and errors, but it can't see what your tools don't measure, and you won't know what you are missing. With dozens of overlapping tools, it is also slow. The [USE method]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}), next, turns this around: it starts from the questions, not the tools.

> **Key idea:** avoid guessing and blaming. Start with the problem statement, then test one hypothesis at a time with data.
