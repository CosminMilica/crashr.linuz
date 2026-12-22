---
title: "Size & scope"
order: 2
level: testing
summary: "Two independent ways to classify a test: size (what resources it needs) and scope (how much code it checks). Mixing them up is the root of most testing confusion."
topics: ["test size", "test scope", "hermetic", "flaky tests"]
takeaways:
  - "Size is what resources a test needs; scope is how much code it vouches for; they are separate axes."
  - "Small tests: one process, no network, no sleeping, milliseconds; medium: one machine with localhost; large: several machines."
  - "The more a test depends on its environment, the more ways it can flake for reasons unrelated to your change."
  - "Narrow tests point at the bug; only broad tests prove the pieces fit together."
  - "Mark sizes, for example `pytest -m \"not slow\"`, so the pipeline runs cheap tests first with `needs: small`."
---

## Two questions, two axes

"Unit test", "integration test" and "end-to-end test" mix up two different questions. Separate them:

| Axis | Question | Decides |
|---|---|---|
| **Size** | What resources does the test need to run? | speed, reliability, where it can run |
| **Scope** | How much code does the test make sure is correct? | how precisely a failure points at the bug |

A test can be small and broad, or large and narrow. The two axes are related (broad tests tend to be big) but not the same.

## Size: resources

Size is about the machine, not the code.

| Size | May use | Must not | Typical speed |
|---|---|---|---|
| **Small** | one process, no real I/O | sleep, touch the network, files outside memory or a temp directory, wait on another thread | milliseconds |
| **Medium** | one machine, several processes, `localhost` network, a local database | call other machines | seconds |
| **Large** | several machines, real or staging backends | nothing: it is the least restricted | minutes or more |

Why size matters in a pipeline:

- Small tests are **fast and deterministic**. Nothing outside the process can make them fail, so a failure is almost always a real bug.
- The bigger a test, the more of its environment it depends on: ports, clocks, other services, shared data. Each dependency is a way to fail for a reason that is not your change, which is where **flaky tests** (pass and fail on the same code) come from.
- Small tests can run in any CI runner, on any laptop, in parallel. Large tests need an environment you must build and pay for.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 236" role="img" aria-label="Three nested boxes for test size. The smallest box is a single process, labelled small. A larger box around it is a single machine with several processes and localhost networking, labelled medium. The largest box spans several machines, labelled large. Arrows on the right say that speed and reliability fall as the box gets bigger.">
    <rect x="1" y="1" width="560" height="228" rx="12" class="band" stroke="var(--ink-700)" stroke-width="2" />
    <text x="20" y="26" style="font-family:var(--font-mono);font-size:13px;font-weight:700;fill:var(--text-muted)">LARGE: several machines</text>
    <rect x="30" y="44" width="400" height="170" rx="10" class="band" stroke="var(--ink-700)" stroke-width="2" />
    <text x="48" y="68" style="font-family:var(--font-mono);font-size:13px;font-weight:700;fill:var(--text-muted)">MEDIUM: one machine, localhost</text>
    <g class="node node--ok"><rect x="60" y="92" width="190" height="94" rx="8" /><text x="155" y="122">SMALL</text><text x="155" y="150">one process</text></g>
    <path class="edge" d="M588 200V40" marker-end="url(#size-head)" />
    <defs><marker id="size-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="642" y="124">less speed,</text>
    <text class="edge-label" x="642" y="144">less trust</text>
  </svg>
  <figcaption>The bigger the box, the more the test depends on things you do not control</figcaption>
</figure>

## Scope: how much code

Scope is about how much code the test makes *correct*, not how much it happens to run.

| Scope | Checks | Reads as |
|---|---|---|
| **Narrow** | one class or function | "unit test" |
| **Medium** | a few components working together | "integration test" |
| **Broad** | many components or the whole system, as a user would see it | "end-to-end" or "system test" |

Narrow tests find the bug quickly and precisely: when `test_total_applies_discount` fails, you know which function. A broad test that fails tells you only that something between the browser and the database is wrong. But only a broad test can tell you the pieces fit together.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 232" role="img" aria-label="A grid with size on the vertical axis (small, medium, large) and scope on the horizontal axis (narrow, medium, broad). The bottom left cell, small and narrow, is highlighted in teal and labelled the sweet spot: classic unit tests. The cell small and broad is labelled in-memory system test. Medium and medium is a service with a local database. Large and broad is a full environment test. The cell large and narrow is amber and labelled unusual.">
    <text class="edge-label" x="210" y="14">narrow scope</text>
    <text class="edge-label" x="400" y="14">medium scope</text>
    <text class="edge-label" x="595" y="14">broad scope</text>
    <text class="edge-label" x="60" y="62">small</text>
    <text class="edge-label" x="60" y="122">medium</text>
    <text class="edge-label" x="60" y="182">large</text>
    <g class="node node--ok"><rect x="120" y="36" width="180" height="52" rx="8" /><text x="210" y="62">unit test</text></g>
    <g class="node node--proc"><rect x="310" y="36" width="180" height="52" rx="8" /><text x="400" y="62">few classes</text></g>
    <g class="node node--proc"><rect x="500" y="36" width="190" height="52" rx="8" /><text x="595" y="62">in-memory app</text></g>
    <g class="node node--muted"><rect x="120" y="96" width="180" height="52" rx="8" /><text x="210" y="122">one DB query</text></g>
    <g class="node node--proc"><rect x="310" y="96" width="180" height="52" rx="8" /><text x="400" y="122">service+DB</text></g>
    <g class="node node--proc"><rect x="500" y="96" width="190" height="52" rx="8" /><text x="595" y="122">local stack</text></g>
    <g class="node node--call"><rect x="120" y="156" width="180" height="52" rx="8" /><text x="210" y="182">rare</text></g>
    <g class="node node--muted"><rect x="310" y="156" width="180" height="52" rx="8" /><text x="400" y="182">two services</text></g>
    <g class="node node--call"><rect x="500" y="156" width="190" height="52" rx="8" /><text x="595" y="182">full environment</text></g>
  </svg>
  <figcaption>Size and scope are separate: aim for small and narrow, and use bigger cells on purpose</figcaption>
</figure>

## Make the size visible to the pipeline

A pipeline can only run "the fast tests first" if tests say how big they are. Every framework has a way:

| Tool | How to mark a size |
|---|---|
| pytest | markers: `@pytest.mark.slow`, run with `pytest -m "not slow"`; declare them in config and use `--strict-markers` to catch typos |
| Go | `go test -short`, with `testing.Short()` to skip long tests; build tags for integration tests |
| JUnit | `@Tag("integration")`; Maven and Gradle can include or exclude tags |
| Jest, Vitest | separate projects or directories (`unit/`, `integration/`) with their own config |
| any | a naming or directory convention, one CI job per directory |

```toml
# pyproject.toml
[tool.pytest.ini_options]
addopts = "--strict-markers"
markers = [
  "medium: needs localhost services such as a database",
  "large: needs a deployed environment",
]
```

```yaml
{% raw %}jobs:
  small:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>
      - uses: actions/setup-python@<full-40-char-commit-sha>
        with: { python-version: "3.13" }
      - run: pip install -r requirements.txt
      - run: pytest -m "not medium and not large"   # every push, a minute or so
  medium:
    needs: small
    runs-on: ubuntu-latest
    services:
      db:
        image: postgres:17
        env: { POSTGRES_PASSWORD: test }
        ports: ["5432:5432"]
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>
      - uses: actions/setup-python@<full-40-char-commit-sha>
        with: { python-version: "3.13" }
      - run: pip install -r requirements.txt
      - run: pytest -m medium{% endraw %}
```

The `needs: small` line is the point: only spend a runner and a database on a change that passed the cheap tests.

> **Note:** the Go and pytest conventions are only conventions. The tool does not enforce "a small test must not touch the network"; a test that quietly does becomes a flaky test later. Some shops enforce it for real, by running small tests in a sandbox with the network turned off.

> **Key idea:** classify each test twice: by size (what it needs to run) and by scope (how much code it vouches for). Prefer small and narrow, and label sizes so the pipeline can run cheap tests first.
