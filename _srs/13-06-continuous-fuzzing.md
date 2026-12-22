---
title: "Continuous fuzzing"
order: 6
level: testing-code
summary: "Run fuzzers all the time, not once: a short fuzz job on every pull request, long runs on a schedule or a fuzzing service, crash triage and regression files, and OSS-Fuzz for open source."
topics: ["OSS-Fuzz", "ClusterFuzz", "CI fuzzing", "crash triage"]
takeaways:
  - "A fuzzer run once is a snapshot; build fuzzers on every change and run them continuously."
  - "Use two tracks: minutes per pull request from the saved corpus, and long scheduled runs on a shared corpus."
  - "A fuzzing service shares corpora, deduplicates crashes by stack trace, files bugs and closes them when fixed."
  - "OSS-Fuzz does this free for open-source projects, with findings public after 90 days by default."
  - "Commit every crashing input as a regression file, add a fuzzer with each new parser, and route findings to an owner."
---

## A fuzzer run once is a snapshot

Fuzzing pays off with time. New code arrives daily and brings new bugs; a corpus keeps improving the longer it runs. So treat fuzzers like any other test suite: build them on every change, run them continuously, and send findings to the people who own the code.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="Fuzzing in two tracks. On a pull request, a short fuzz job runs for a few minutes against the changed code and blocks the merge on a crash. On a schedule, a long fuzzing service runs the same fuzzers for hours on a shared corpus, deduplicates crashes, files a ticket, and later closes it when the crash no longer reproduces. Both tracks feed their crashes into a regression folder that ordinary tests replay.">
    <defs><marker id="cf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="100" y="18">every pull request</text>
    <path class="edge" d="M200 58H236" marker-end="url(#cf-head)" />
    <path class="edge" d="M436 58H472" marker-end="url(#cf-head)" />
    <g class="node node--proc"><rect x="2" y="38" width="196" height="40" rx="8" /><text x="100" y="58">build fuzzers</text></g>
    <g class="node node--call"><rect x="238" y="38" width="196" height="40" rx="8" /><text x="336" y="58">fuzz 5-10 min</text></g>
    <g class="node node--ok"><rect x="474" y="38" width="264" height="40" rx="8" /><text x="606" y="58">crash blocks merge</text></g>
    <text class="edge-label" x="100" y="118">nightly or continuous</text>
    <path class="edge" d="M200 158H236" marker-end="url(#cf-head)" />
    <path class="edge" d="M436 158H472" marker-end="url(#cf-head)" />
    <path class="edge" d="M606 180V208" marker-end="url(#cf-head)" />
    <g class="node node--proc"><rect x="2" y="138" width="196" height="40" rx="8" /><text x="100" y="158">build fuzzers</text></g>
    <g class="node node--call"><rect x="238" y="138" width="196" height="40" rx="8" /><text x="336" y="158">fuzz for hours</text></g>
    <g class="node node--call"><rect x="474" y="138" width="264" height="40" rx="8" /><text x="606" y="158">dedupe, file ticket</text></g>
    <g class="node node--ok"><rect x="474" y="210" width="264" height="36" rx="8" /><text x="606" y="228">fix, retest, auto-close</text></g>
  </svg>
  <figcaption>Short runs protect the merge, long runs dig deep; both leave their crashing inputs behind as tests</figcaption>
</figure>

## Two speeds

| Track | Length | Goal | Notes |
|---|---|---|---|
| pull request | minutes | catch a bug the change just introduced | start from the saved corpus; fuzz only the fuzzers whose code changed; fail the check on a crash |
| scheduled or continuous | hours to forever | explore deeply, find the old bugs | shared corpus across runs, crash dedup, tickets, coverage reports |

Both tracks should use the **same driver** and the same sanitizers, with the corpus stored somewhere the jobs can read and update (an artifact store or object storage).

Tools for the pull request track: **CIFuzz** (a GitHub Action from the OSS-Fuzz project) and **ClusterFuzzLite** (the same idea for CI systems in general) build your fuzzers and run them briefly on each change. For Go, a short `go test -fuzz=. -fuzztime=...` step works. Wire it up like any other check in the pipeline ([In the pipeline]({{ site.baseurl }}{% link _cicd/10-06-in-the-pipeline.md %}) shows the shape).

## What a fuzzing service does

Running hours of fuzzing by hand is not realistic, so a service handles the chores:

1. keeps pools of machines running the fuzzers and **shares corpora** between them;
2. **deduplicates** crashes by their stack trace, so one bug is one ticket and not ten thousand;
3. **files a bug** with the reproducer and the sanitizer report, assigned to the owner;
4. **re-tests** the saved input against each new build, and closes the ticket by itself once the crash is gone;
5. publishes **coverage** per fuzzer, so you see which code is still unreached.

**ClusterFuzz** is the open-source version of such a service. It expects a build pipeline to supply the fuzzers, and it handles corpus management, dedup and the bug lifecycle. **OSS-Fuzz** is a free service run on it for important open-source projects: a project adds a small build recipe and fuzz drivers to its repository, and OSS-Fuzz builds, fuzzes and reports to the maintainers privately. Since the programme began in late 2016 it has found a very large number of bugs (tens of thousands), including security vulnerabilities in widely used libraries. Findings become public after a fixed disclosure period (90 days by default).

If your product is closed-source, run ClusterFuzz yourself or buy a hosted fuzzing platform; the workflow is the same.

> **Note:** a finding is only useful if someone owns it. Route tickets to the code owner, set a fix deadline like any other vulnerability, and track "open fuzz findings" next to your other security metrics. A bug dashboard nobody reads is a collection of unfixed bugs.

## Make fuzzing stick

- **Regression files:** commit every crashing input (Go does it in `testdata/fuzz/`; with libFuzzer keep a `regression/` directory and replay it with the fuzzer binary as a normal test). Then ordinary CI catches the bug coming back.
- **Coverage trend:** record the coverage of each fuzzer over time. A flat line or a sudden drop means the driver is broken or a seed no longer works.
- **Add a fuzzer with every new parser**, the same way you add a unit test. A review checklist item ("untrusted input handled? fuzz target?") is enough.
- **Prioritise by impact:** a write past a buffer is worse than a read; a crash that needs no authentication is worse than one behind a login. The sanitizer report tells you which one you have.
- To judge a dependency, note that the OpenSSF Scorecard includes a check for whether a project is fuzzed.

> **Key idea:** fuzzing works as a pipeline, not an event: a few minutes on every pull request, long runs on a shared corpus, automatic triage and tickets, and every crash kept as a regression test. OSS-Fuzz does this for open-source projects for free.
