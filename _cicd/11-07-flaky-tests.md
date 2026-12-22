---
title: "Flaky tests"
order: 7
level: ci-at-scale
summary: "A flaky test erodes trust in the whole pipeline. Detect it, quarantine it with an owner and a deadline, fix it, and keep CI cost in check."
topics: ["flaky tests", "quarantine", "retries", "CI cost"]
takeaways:
  - "At 1,000 tests failing one run in a thousand, about two runs in three are red for no reason."
  - "Common causes: timing, shared state, environment, external services, clock and randomness, test infrastructure."
  - "A test that fails and then passes on the same SHA is flaky; make every retry visible, never silent."
  - "Quarantine a flaky test out of the gate but keep it running, with an issue, an owner and a date."
  - "Control CI cost with timeouts, cancelled stale runs, test selection, off-peak full runs and ephemeral runners."
---

## Why flakiness is a CI problem

A **flaky test** passes and fails on the same code. One flaky test in a thousand sounds harmless. With 1,000 tests that each fail by chance one run in a thousand, about two runs in three are red for no reason. People learn to hit "re-run" without reading the log. Then a real failure arrives and gets re-run too. The pipeline has stopped being a signal, and everything above it (merge queues, auto-revert, deploy gates) is built on a signal nobody believes.

Common causes, roughly by how often they appear:

| Cause | Example | Fix |
|---|---|---|
| Timing | `sleep(1)` then assert; race between threads or async work | wait for a condition with a timeout, not for a fixed time |
| Shared state | test order, a leftover row, a file in `/tmp` | isolate data per test, reset in setup |
| Environment | slow or noisy runner, port already in use, DNS | random free ports, fewer parallel tests per CPU, hermetic setup |
| External services | a live API times out | fake or replay (first module) |
| Time and randomness | midnight, leap days, unseeded random | inject a clock, fix the seed |
| Test infrastructure | runner out of disk, registry rate limit | retry the **infrastructure step**, not the test, and alert the platform team |

## Detect

You cannot fix what you do not see. Three ways to see it, cheapest first:

1. **Retry and report.** Let the runner retry failed tests once or twice, but make the retry visible: a test that failed and then passed is *flaky*, not green. Playwright reports "flaky" separately; Jest has `jest.retryTimes(n)`; pytest has the `rerunfailures` plugin.
2. **Compare runs on the same commit.** A test that fails on one run and passes on another of the **same SHA** is flaky by definition. Post-submit runs and merge-queue re-runs give you this for free.
3. **Run it many times.** When you touch a test, loop it (`--repeat-each`, `pytest --count`) 50 or 100 times in a throwaway job.

```
{% raw %}# playwright.config.ts
export default defineConfig({
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["json", { outputFile: "results.json" }]],
});{% endraw %}
```

Keep a table of tests with their flake rate, last failure and owner. Even a nightly script over the JSON results is enough to start.

> **Note:** automatic retries are a bandage. A suite that "goes green" because everything is retried three times hides the problem and triples the cost of bad tests. Retry, but always record that a retry happened, and count it as a defect to fix.

## Quarantine

You cannot always fix a flaky test today, and you must not let it block everyone. The answer is **quarantine**: take the test out of the gate, but keep it running, visible and owned.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="Life cycle of a flaky test as four states. Healthy: it gates merges. Flaky seen: it fails and passes on the same commit. Quarantined: it is tagged with an issue and an owner, still runs but does not block. From quarantine it goes back to healthy once it is fixed and green for a while, or it is deleted if the deadline passes with no fix.">
    <defs><marker id="fl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="5" y="70" width="130" height="50" rx="8" /><text x="70" y="95">healthy</text></g>
    <g class="node node--call"><rect x="195" y="70" width="150" height="50" rx="8" /><text x="270" y="95">flaky seen</text></g>
    <g class="node node--muted"><rect x="405" y="70" width="170" height="50" rx="8" /><text x="490" y="95">quarantined</text></g>
    <g class="node node--muted"><rect x="625" y="160" width="110" height="50" rx="8" /><text x="680" y="185">deleted</text></g>
    <path class="edge" d="M135 95H195" marker-end="url(#fl-head)" />
    <path class="edge" d="M345 95H405" marker-end="url(#fl-head)" />
    <path class="edge" d="M575 95H680V160" marker-end="url(#fl-head)" />
    <path class="edge" d="M490 70V40H70V70" marker-end="url(#fl-head)" />
    <text class="edge-label" x="280" y="30">fixed, green for a while</text>
    <text class="edge-label" x="375" y="142">issue + owner</text>
    <text class="edge-label" x="620" y="150">deadline</text>
  </svg>
  <figcaption>A quarantined test has an owner and an end date, or it is a hole in the suite for ever</figcaption>
</figure>

How to implement it with the tools you already have:

```
{% raw %}jobs:
  test:                      # the gate: quarantined tests excluded
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx jest --ci --testPathIgnorePatterns='\.quarantine\.'

  quarantine:                # still runs, never blocks
    runs-on: ubuntu-latest
    continue-on-error: true
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx jest --ci --testPathPatterns='\.quarantine\.'{% endraw %}
```

Renaming a test file to `*.quarantine.test.js` is crude but works. Better: a tag or annotation in the test that links an issue (`@quarantine ISSUE-123`), which the runner reads. Whatever the mechanism, three rules:

- **Every quarantined test has an issue, an owner and a date.** No exceptions.
- **A report lists them** and a scheduled job fails or nags when the date passes. The Takeout team at Google automated this: failing tests were tagged with a bug, the framework suppressed the failure while the bug was open, and the suite prompted for cleanup once the test passed again.
- **Quarantine is not deletion.** Deleting hides lost coverage; quarantine shows it.

Keep this honest in review: adding to the quarantine list needs a reviewer, like any other change that lowers a safety net.

## Keep the cost under control

CI has finite compute and a real bill. Flaky tests, retries and parallel shards all spend it. Some habits keep the system from growing without limit:

| Habit | Effect |
|---|---|
| `timeout-minutes` on every job; a timeout in the test runner | a hung test costs minutes, not hours |
| Cancel superseded runs (Fast pipelines module) | no compute for commits nobody cares about any more |
| Select tests per change (Test selection module) | most pull requests run a fraction of the suite |
| Scheduled full runs off-peak, not on every push | heavy suites run when the queue is empty |
| Right-size runners per job | big runners for builds, small ones for lint |
| Ephemeral runners that scale to zero with demand | idle machines cost nothing; the Securing pipelines section explains why ephemeral is also the safe choice |
| Dashboard: queue time, duration, flake rate, retries, cost per merge | you can see which change made it worse |

When many teams share runners, give each team or pipeline a **quota** or priority so one runaway suite does not starve the rest. Google's TAP favours changes that trigger fewer tests, which nudges people toward smaller changes; you can get a similar effect by letting small, fast pull requests jump ahead.

Finally, keep dormant projects healthy: a **scheduled pipeline** (nightly or weekly) on a service nobody touched finds the broken dependency or expired certificate before the day you need an urgent deploy.

> **Key idea:** a test that fails at random teaches everyone to ignore red. Make retries visible, quarantine flaky tests out of the gate with an issue, an owner and a deadline, fix or delete them, and watch run time, flake rate and cost as numbers.
