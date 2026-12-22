---
title: "In the pipeline"
order: 6
level: larger-tests
summary: "Where each larger test runs in CI, how to make them fast, stable and readable, and who owns them."
topics: ["pipeline stages", "flaky tests", "test ownership"]
takeaways:
  - "Match each test to the stage where its feedback is worth its cost: pull request, after merge, nightly, release gate."
  - "Tests slow after merge need an alert and a fast way to find and revert the culprit change."
  - "Delete sleeps: use a `wait_until` helper, health checks or events, and shorten the system's own retry delays in tests."
  - "Fight flakiness with a smaller scope and isolated state; a retry just makes a slow flaky test."
  - "Give every large test a readable failure, saved logs as artifacts, a named owner, and the same local command as CI."
---

## Not every test on every commit

Unit tests run on every change. Larger tests are slower and often need more, so the question is *when*. Match the test to the moment where its feedback is worth its cost:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="Four stages in a row with arrows: pull request, after merge, nightly, release gate. Under each stage a note lists what runs there: unit tests plus a few fast integration and config tests; full integration and browser tests; load, A/B diff and soak tests; the same suites on the release candidate. After the release gate a final arrow leads to production, where probers and canary analysis run.">
    <defs><marker id="pipe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M168 28H208" marker-end="url(#pipe-head)" />
    <path class="edge" d="M376 28H416" marker-end="url(#pipe-head)" />
    <path class="edge" d="M584 28H624" marker-end="url(#pipe-head)" />
    <g class="node node--proc"><rect x="0" y="4" width="168" height="48" rx="8" /><text x="84" y="28">pull request</text></g>
    <g class="node node--proc"><rect x="208" y="4" width="168" height="48" rx="8" /><text x="292" y="28">after merge</text></g>
    <g class="node node--call"><rect x="416" y="4" width="168" height="48" rx="8" /><text x="500" y="28">nightly</text></g>
    <g class="node node--ok"><rect x="624" y="4" width="136" height="48" rx="8" /><text x="692" y="28">release</text></g>
    <text class="edge-label" x="84" y="86">unit tests</text>
    <text class="edge-label" x="84" y="110">config smoke</text>
    <text class="edge-label" x="84" y="134">few fast large</text>
    <text class="edge-label" x="292" y="86">full integration</text>
    <text class="edge-label" x="292" y="110">browser journeys</text>
    <text class="edge-label" x="500" y="86">load, soak</text>
    <text class="edge-label" x="500" y="110">A/B diff</text>
    <text class="edge-label" x="500" y="134">chaos in staging</text>
    <text class="edge-label" x="692" y="86">same suites on</text>
    <text class="edge-label" x="692" y="110">the candidate</text>
    <text class="edge-label" x="380" y="184">then in production: probers, canary analysis</text>
  </svg>
  <figcaption>Presubmit stays small; the slow and noisy tests run later, on a schedule or at the gate</figcaption>
</figure>

| Stage | Put here | Why |
|---|---|---|
| **Pull request** | unit, config smoke, a handful of fast tests against a containerised SUT | feedback in minutes; only stable tests may block |
| **After merge** | full integration, browser journeys | too slow to block each author, but must run on every main commit |
| **Nightly or weekly** | load, soak, A/B diff, chaos in staging | slow or noisy; compare with a baseline |
| **Release gate** | the suites that matter, on the exact release candidate | this is the artifact you will ship |

A test that is too slow or painful for pull requests can still run after merge, as long as someone is **alerted** when it breaks. The price is that a bad change is already in main, so you need a quick way to find the culprit change and revert it (the CI at scale section covers culprit finding). Run these tests also on the release candidate, since that is what ships.

A pipeline sketch in GitHub Actions. It shows the triggers, a timeout, logs kept when the job fails, and a scheduled load run:

```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]
  schedule:
    - cron: "17 2 * * *"           # nightly

permissions:
  contents: read

jobs:
  integration:
    if: github.event_name != 'schedule'
    runs-on: ubuntu-latest
    timeout-minutes: 15            # a hung test must not hold a runner for hours
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7
        with: { persist-credentials: false }
      - run: docker compose up --build --wait
      - run: pytest tests/integration
      - if: failure()
        run: docker compose logs --no-color > compose.log
      - if: failure()
        uses: actions/upload-artifact@<full-40-char-commit-sha>   # v7
        with: { name: compose-logs, path: compose.log }
      - if: always()
        run: docker compose down --volumes

  load:
    if: github.event_name == 'schedule'
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7
        with: { persist-credentials: false }
      - run: docker compose up --build --wait
      - run: docker run --rm -i --network host -e BASE_URL=http://localhost:8080 grafana/k6 run - < tests/load/products.js
      - if: always()
        run: docker compose down --volumes
```

Path filters (`on.pull_request.paths`) let a pull request that only touches docs skip the heavy jobs; the merge queue and a final "required" job keep that safe.

## Fast: wait for events, not for time

The biggest speed-up for a larger test is a smaller scope. The next one is to **delete sleeps**. A `sleep(10)` is the slowest possible wait on a good day and not enough on a bad one: when the fleet is busy, sleep-based tests start to fail, get rerun, and add load, which makes more fail.

Wait for the thing you need:

```python
import time

def wait_until(check, timeout=30.0, every=0.1):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        time.sleep(every)
    raise TimeoutError(f"condition not met within {timeout}s: {check.__name__}")

job = wait_until(lambda: api.get(f"/jobs/{job_id}").json()["state"] == "done")
```

Better still when the system offers it: subscribe to an event, or use the tool's built-in waiting (`--wait`, health checks, Playwright's auto-waiting). More tricks:

- **Shrink the system's own timeouts and delays in tests.** A production retry delay of 30 seconds is a choice, so make it configurable and set it to 100 ms in the SUT.
- **Prebuild what is not under test.** If the peer services are not the focus, use a known-good prebuilt image instead of building them from source each time.
- **Split a long test** into two that run in parallel, and run independent suites as separate jobs.

## Stable: remove flakiness at the source

Flakiness hurts more here than for unit tests, because large tests are slow to rerun and broad enough that a red result has many possible causes. Cut it in this order:

1. **Shrink the scope.** A hermetic SUT has no neighbours to disturb it; a one-machine SUT has no network faults.
2. **Isolate state.** Each test (or each run) gets its own data, namespace or database. Shared mutable state between tests is the most common cause.
3. **Replace sleeps with waits** (above).
4. **Do not hide it with retries.** A retry turns a flaky test into a slow flaky test and trains people to ignore red. If you must retry, retry only the step known to be unreliable, record every retry as a metric, and treat a rising count as a bug. The CI at scale section covers quarantining flaky tests.
5. **Beware of timeouts inside the SUT.** Production code often handles a slow dependency gracefully (drops an optional feature, returns a default). The test then goes green while the feature is silently missing. Make such fallbacks visible to the test, for example through a counter that it can assert on.

## Readable failures

The person whose change turns a large test red often does not know the code or the other team's service. Design the failure for that person:

- **A message that says what was expected and what happened**, in the test's own words. `assert False` plus a stack trace is the worst case. "expected 10 results for query 'shoes', got 1" is the goal.
- **A way to see the cause across processes.** A stack trace stops at the process boundary. Save what a person needs to follow a request: service logs, the trace id, a trace link, the config used. In CI that means **artifacts**, as in the pipeline above.
- **A contact.** Put the owning team in the output of the failure.

## Owners

Every large test has a named owner who reviews changes to it and fixes it when it breaks. Without that, it becomes harder to change, slower to fix, and then it is deleted. Whole-component tests are owned by the component's team; a test of a feature across services is owned by the team or person responsible for the feature. Make the owner machine-readable (a `CODEOWNERS` entry for the test directory, or a label or marker on each test) so that automation can notify them.

Finally, give people **the same way to run** a large test locally as CI uses (`make e2e` or one script that starts the SUT). If only the pipeline can run it, nobody can debug it.

> **Key idea:** run each larger test at the stage where its feedback is worth its cost, wait for events instead of sleeping, fight flakiness with smaller scope and isolated state instead of retries, and give every test a readable failure and a named owner.
