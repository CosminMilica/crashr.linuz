---
title: "Healthy suites"
order: 4
level: testing
summary: "The Beyoncé rule, testing for failure, and the first signs of a sick suite: brittle and flaky tests, and a suite that grows faster than it pays off."
topics: ["Beyoncé rule", "regression tests", "brittle tests", "flaky tests"]
takeaways:
  - "The Beyonce rule: if you care about a behaviour, put a test on it, including a library behaviour you depend on."
  - "Start every bug fix with a failing test, and watch it fail first for the right reason."
  - "Test failure paths too: empty input, boundaries, invalid or missing data, and a slow or down dependency."
  - "Brittle, flaky, slow and unreadable tests are the early signs of a sick suite; find the cause, do not just retry."
  - "Keep a run-time budget, make failure messages say expected and actual, and give every flaky test an owner."
---

## The Beyoncé rule

> If you liked it, then you shoulda put a test on it.

Anything you care about keeping must have a test that fails when it breaks. This changes who is responsible:

- The **owner of a change** is responsible for not breaking things. If your change breaks someone else's code that had no test, that is not on you, but it will cost both of you.
- The **owner of a feature or a behaviour** is responsible for writing its tests. If you depend on a library's behaviour, a test on *your* side that checks that behaviour is the way to make sure the library's authors cannot break you by accident. This is also how you protect yourself in a dependency upgrade (see the Dependencies section).

Infrastructure changes and large refactorings rely on it: the people running them cannot read every team's code, so they run everyone's tests and trust the result.

## Every bug gets a test first

The cheapest regression test you will ever write is the one that comes out of a bug:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="Four steps in a row: reproduce the bug as a failing test, fix the code, the test turns green, the test stays in the suite forever. A loop arrow from the last step back to future changes says the test now guards against the bug returning.">
    <defs><marker id="hs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H201" marker-end="url(#hs-head)" />
    <path class="edge" d="M381 40H401" marker-end="url(#hs-head)" />
    <path class="edge" d="M581 40H601" marker-end="url(#hs-head)" />
    <g class="node node--call"><rect x="1" y="15" width="180" height="50" rx="8" /><text x="91" y="32">failing test</text><text x="91" y="52">(red)</text></g>
    <g class="node node--proc"><rect x="201" y="15" width="180" height="50" rx="8" /><text x="291" y="40">fix the code</text></g>
    <g class="node node--ok"><rect x="401" y="15" width="180" height="50" rx="8" /><text x="491" y="32">test passes</text><text x="491" y="52">(green)</text></g>
    <g class="node node--muted"><rect x="601" y="15" width="158" height="50" rx="8" /><text x="680" y="40">keep it</text></g>
    <text class="edge-label" x="381" y="110">the test fails without the fix: that proves it tests the bug</text>
  </svg>
  <figcaption>A bug found once should never be found twice</figcaption>
</figure>

The red step matters. A test you only ever saw pass may not test anything. Watch it fail first, for the right reason.

## Test failure too

Do not stop at the happy path. The code that handles bad input, missing data, timeouts and errors is the code that runs when things are already wrong, and it is the least exercised in daily use.

```python
import pytest
from cart import total

def test_discount_over_100_is_rejected():
    with pytest.raises(ValueError):
        total([10], discount=101)

def test_empty_cart_is_free():
    assert total([]) == 0
```

Cases worth a test: empty and one-item inputs, the boundaries (0, 100, 101), invalid values, missing or malformed data, dependency down or slow. For input parsers and similar code, **property-based tests** (Hypothesis in Python, fast-check in JS, `testing/quick` and native fuzzing in Go) generate many inputs and check an invariant, finding cases you would not think of.

## First signs of a sick suite

Suites rarely fail on one day. They get slow and annoying until people stop trusting them. Two symptoms to learn early (the Unit tests section and the CI at scale section go deeper):

| Symptom | What it means | Typical cause | First response |
|---|---|---|---|
| **Brittle test** | breaks when you change something that did not change behaviour | checks implementation details: private methods, call order, exact log text | test through the public interface and check outcomes, not steps |
| **Flaky test** | passes and fails on the same code | timing and sleeps, shared state, order dependence, real network, random data without a seed | find the cause; do not just retry |
| **Slow suite** | people stop running it | too many large tests, heavy setup, no parallelism | move checks down the pyramid, parallelise, cache |
| **Tests nobody can read** | nobody dares to delete or fix them | copy-paste, huge setup, unclear names | rewrite for clarity |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="Flow of a failing test: a test fails in CI, the engineer reruns it, and it passes, so the same code gave two results and the test is flaky. From there two paths: just rerun and merge, which erodes trust because people learn to ignore red builds; or quarantine the test and find the cause, which keeps the suite trusted.">
    <defs><marker id="hs2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H281" marker-end="url(#hs2-head)" />
    <path class="edge" d="M471 40H571" marker-end="url(#hs2-head)" />
    <path class="edge" d="M666 65V97H421V125" marker-end="url(#hs2-head)" />
    <path class="edge" d="M666 97V125" marker-end="url(#hs2-head)" />
    <text class="edge-label" x="231" y="26">rerun</text>
    <text class="edge-label" x="521" y="26">same code</text>
    <g class="node node--call"><rect x="1" y="15" width="180" height="50" rx="8" /><text x="91" y="40">red in CI</text></g>
    <g class="node node--proc"><rect x="291" y="15" width="180" height="50" rx="8" /><text x="381" y="40">green on rerun</text></g>
    <g class="node node--call"><rect x="581" y="15" width="178" height="50" rx="8" /><text x="670" y="40">flaky test</text></g>
    <g class="node node--muted"><rect x="291" y="125" width="260" height="50" rx="8" /><text x="421" y="150">just rerun: trust erodes</text></g>
    <g class="node node--ok"><rect x="571" y="125" width="188" height="50" rx="8" /><text x="665" y="150">quarantine + fix</text></g>
  </svg>
  <figcaption>Rerunning hides the problem; each ignored red build teaches the team that red means nothing</figcaption>
</figure>

> **Note:** automatic retries in CI (`retry: 2` in GitLab CI, `pytest-rerunfailures`, `jest.retryTimes`) are a legitimate short-term tool, but they make a flaky suite look green. If you use them, keep a report of which tests needed a retry, so they get fixed or quarantined instead of silently costing time. Dealing with flakiness at scale is in the CI at scale section.

## Keep the suite worth its cost

Every test has an ongoing cost (run time, maintenance, reading it) and an ongoing value (what it would catch). A few habits keep the balance positive:

- Make a failure message say what was expected and what happened.
- Delete or rewrite tests that fail for reasons unrelated to bugs.
- Watch total run time as a number, and set a budget (for example "small tests under two minutes").
- Treat a flaky test as a bug with an owner, not as noise.

> **Key idea:** if you care about a behaviour, put a test on it, and begin every bug fix with a failing test; then guard the suite against brittleness, flakiness and slowness, because a suite people distrust is worse than none.
