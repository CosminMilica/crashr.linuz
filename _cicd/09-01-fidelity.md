---
title: "Fidelity"
order: 1
level: larger-tests
summary: "What unit tests cannot see, why larger tests exist, what they cost and how to keep the mix healthy."
topics: ["fidelity", "larger tests", "test portfolio"]
takeaways:
  - "Unit tests are blind to doubles that lie, config, load, unexpected input and emergent behaviour."
  - "A mock holds the test author's belief about a dependency, and nobody is told when it changes."
  - "Fidelity is how closely a test environment matches production, in both environment and data."
  - "Larger tests cost speed, stability and ownership, so a test crossing five services needs a named owner."
  - "Pick larger tests by risk, keep a few focused ones, and turn every bug found late into a low-level test."
---

## What unit tests cannot see

A unit test runs one piece of code in a quiet room. Every neighbour is replaced by a double, the clock is fixed, the network is gone. That is why it is fast and stable, and also why it is blind to a whole class of bugs.

| Gap | What goes wrong | Example |
|---|---|---|
| **Doubles that lie** | the fake and the real thing disagree, or the real one changed and the mock did not | the mock returns `{"price": 10}`; the real service now returns `{"amount": {"value": 10}}` |
| **Configuration** | code and config are fine alone, wrong together | a new flag is read at start-up, but the production config file never got it |
| **Load** | behaviour that appears only with many requests at once | a connection pool of 10 and 200 parallel users |
| **Unexpected input and side effects** | a unit test checks what its author imagined | a client depends on the order of fields in a response nobody documented |
| **Emergent behaviour** | each part works, the system does not | retries in service A multiply the load on service B until B falls over |

Configuration deserves a second look. Many large outages are caused by a config change, not by code, and config is often written in a language that has no test framework at all. If config is not in version control and not exercised by any test, you ship it blind.

> **Note:** a mock is written by the person who writes the test, who is rarely the person who wrote the real dependency. The mock holds that person's *belief* about the dependency. When the dependency changes, nobody gets a signal to update the belief.

## Fidelity

**Fidelity** is how closely a test environment behaves like production. It is the main reason larger tests exist: they trade speed for realism.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="Five environments from left to right: unit test with fakes and mocks, one process with a real binary, one machine with real services, ephemeral environment with real infrastructure, and production with real users. An arrow above them points right and is labelled more fidelity, more cost, more flakiness.">
    <defs><marker id="fid-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="14">more fidelity, more cost, more flakiness</text>
    <path class="edge" d="M0 34H758" marker-end="url(#fid-head)" />
    <path class="edge" d="M136 94H156" marker-end="url(#fid-head)" />
    <path class="edge" d="M292 94H312" marker-end="url(#fid-head)" />
    <path class="edge" d="M448 94H468" marker-end="url(#fid-head)" />
    <path class="edge" d="M604 94H624" marker-end="url(#fid-head)" />
    <g class="node node--muted"><rect x="0" y="70" width="136" height="48" rx="8" /><text x="68" y="94">unit test</text></g>
    <g class="node node--proc"><rect x="156" y="70" width="136" height="48" rx="8" /><text x="224" y="94">one process</text></g>
    <g class="node node--proc"><rect x="312" y="70" width="136" height="48" rx="8" /><text x="380" y="94">one machine</text></g>
    <g class="node node--proc"><rect x="468" y="70" width="136" height="48" rx="8" /><text x="536" y="94">ephemeral env</text></g>
    <g class="node node--call"><rect x="624" y="70" width="136" height="48" rx="8" /><text x="692" y="94">production</text></g>
    <text class="edge-label" x="68" y="148">fakes, mocks</text>
    <text class="edge-label" x="224" y="148">real binary</text>
    <text class="edge-label" x="380" y="148">real services</text>
    <text class="edge-label" x="536" y="148">real infra</text>
    <text class="edge-label" x="692" y="148">real users</text>
  </svg>
  <figcaption>Each step to the right is more realistic, and slower and less stable</figcaption>
</figure>

Fidelity has two parts:

- **The environment.** Real binaries, real database engine, real network hops, the production launch configuration.
- **The data.** A hand-made fixture of three rows rarely looks like a real customer. Realistic shape and volume find bugs that tidy data hides.

There is no "best" point on the line. You pick the cheapest point that still catches the risk you care about.

## What larger tests cost

If larger tests were as cheap as unit tests you would write only those. They are not.

| Property | Unit test | Larger test |
|---|---|---|
| Speed | milliseconds | seconds to hours |
| Stability | deterministic | flaky: more moving parts, network, shared state |
| Isolation | own process | may share a database or an environment with other runs |
| Owner | the team that owns the unit | spans several teams, so often nobody |
| Standardisation | one framework per language | each system is tested differently |

Two of these bite hardest. **Ownership:** when a test crosses five services and breaks, who investigates? A test with no named owner rots. **Standardisation:** if every team runs its big tests in a different way, nobody outside the team can run them, and they are skipped during cross-team changes.

## Keep the mix healthy

The classic picture is a pyramid: many fast tests at the bottom, few slow ones at the top. The common failure is the opposite, the **ice cream cone**: a prototype grows by being tried by hand, the manual checks pile up, the code is hard to unit test, and the only automation that can be added is slow end-to-end tests.

<figure class="stack">
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Few: end-to-end</span><span class="stack-mode">slow, costly</span></div>
    <ul><li>one test per critical user journey</li><li>probers in production</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Some: integration</span><span class="stack-mode">real dependencies</span></div>
    <ul><li>service + real database</li><li>contract tests</li><li>config smoke test</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Many: unit</span><span class="stack-mode">fast, stable</span></div>
    <ul><li>logic</li><li>edge cases</li><li>error paths</li></ul>
  </div>
  <figcaption>The pyramid: the higher the layer, the fewer the tests</figcaption>
</figure>

Rules of thumb:

1. **Start from risk, not from a ratio.** Write down what can go wrong that unit tests cannot see (the table above), and pick the cheapest larger test for each risk. That list is your test strategy.
2. **A handful of focused large tests beats one giant test.** Smaller scope means a smaller system under test, which means fewer failures that have nothing to do with your change.
3. **Do the unit tests first**, in the first days of a project. Adding structure later is far harder than keeping it from day one.
4. **Every bug found by a large or manual test becomes an automated test** at the lowest level that can catch it.

Later modules show how to build such a test, how to keep its doubles honest, and where it runs in the pipeline. The Testing basics, Unit tests and Test doubles sections cover the small end of the pyramid.

> **Key idea:** larger tests exist for fidelity: they catch what unit tests cannot (bad doubles, config, load, emergent behaviour), at the price of speed, stability and ownership, so choose them by the risk they cover and keep them few.
