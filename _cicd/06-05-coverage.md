---
title: "Coverage"
order: 5
level: testing
summary: "What code coverage measures, what it cannot say, how to use it in CI without gaming it, and mutation testing as the honest check."
topics: ["code coverage", "line vs branch", "coverage gates", "mutation testing"]
takeaways:
  - "Coverage shows what lines ran, not whether any test checked the result; 100% with no assertions is possible."
  - "A low number means nobody checks that code; a high number does not prove it works."
  - "In CI track patch coverage on changed lines and use branch coverage, with a modest floor at most, never a target."
  - "Once coverage is a target it stops measuring quality (Goodhart's law); look for tests without assertions."
  - "Mutation testing changes the code and reruns the suite; a surviving mutant is a bug your tests would miss."
---

## What coverage measures

**Code coverage** is the share of your code that ran while the tests ran. A coverage tool instruments the program, records which lines (or branches) were executed, and prints a percentage.

| Kind | Counts | Notes |
|---|---|---|
| **Line / statement** | lines executed | the default almost everywhere |
| **Branch** | each side of every `if`, loop and `&&` taken | catches "the `else` never ran"; prefer it where the tool offers it |
| **Function** | functions called at least once | coarse |
| **Condition / path** | combinations of conditions | rare, expensive |

The tools: `coverage.py` and `pytest-cov` for Python, `go test -cover`, JaCoCo for the JVM, Istanbul (`nyc`) or V8-based `c8` for JavaScript, `llvm-cov` for C, C++ and Rust, `kcov` for shell. Services such as Codecov and Coveralls store the numbers over time and comment on pull requests.

## Ran is not tested

Coverage says the line *executed*. It says nothing about whether any test *checked* the result.

```python
from cart import total

def test_total_runs():
    total([10, 20], discount=50)
    try:
        total([10], discount=101)
    except ValueError:
        pass
```

```
$ pytest test_weak.py --cov=cart --cov-branch --cov-report=term-missing
Name      Stmts   Miss Branch BrPart  Cover   Missing
-----------------------------------------------------
cart.py       4      0      2      0   100%
```

100% coverage and zero assertions: you could change `* (100 - discount)` to `* discount` and this test would still pass. Run it, and nothing about the *result* is verified.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 236" role="img" aria-label="Three nested boxes. The outer box, lines executed, is what coverage measures. Inside it, a smaller box, behaviour asserted, is what tests check. Inside that, the smallest box, bugs that would be caught, is what you care about. Text on the right says that coverage only sees the outer box, so a high number says little about the inner ones.">
    <rect x="1" y="1" width="440" height="228" rx="12" class="band" stroke="var(--ink-700)" stroke-width="2" />
    <text x="20" y="26" style="font-family:var(--font-mono);font-size:13px;font-weight:700;fill:var(--text-muted)">LINES EXECUTED (coverage sees this)</text>
    <rect x="30" y="44" width="380" height="170" rx="10" class="band" stroke="var(--crashr-600)" stroke-width="2" />
    <text x="48" y="68" style="font-family:var(--font-mono);font-size:13px;font-weight:700;fill:var(--crashr-200)">BEHAVIOUR ASSERTED</text>
    <g class="node node--ok"><rect x="60" y="92" width="320" height="94" rx="8" /><text x="220" y="122">BUGS THE SUITE</text><text x="220" y="150">WOULD CATCH</text></g>
    <text class="edge-label" x="568" y="100">coverage cannot</text>
    <text class="edge-label" x="568" y="120">see inside</text>
  </svg>
  <figcaption>The number measures the outer box; you care about the inner one</figcaption>
</figure>

## What a low number does tell you

Coverage is a **one-way signal**:

- Low coverage on a module means "nobody checks this". That is real information, and the uncovered lines in a pull request are a useful review hint.
- High coverage means only "the tests touched it". It is not a promise that the code works.

So use it to find gaps, not to prove quality.

## Using coverage in CI without gaming it

| Practice | Why |
|---|---|
| Report coverage on every run and store the trend | a drop is a conversation, not a failure |
| Look at **changed lines** (patch coverage) rather than the global number | holds new code to a bar without forcing a rewrite of old code |
| Set a modest floor (`--cov-fail-under=80`) only if it helps your team | a floor stops slow decay; it is not a target |
| Use branch coverage where possible | it exposes untested error paths |
| Never make the number a personal or team goal | people then write assertion-free tests to hit it |
| Exclude generated code, vendored code and trivial boilerplate explicitly, in config | keeps the number meaningful |

```yaml
{% raw %}      - run: pytest --cov=cart --cov-branch --cov-report=xml --cov-fail-under=80{% endraw %}
```

There is no magic percentage. Treat a number such as 60% as a rough floor and 90% as "commendable" at most, and only when the tests also assert. Above that, returns diminish and cost climbs.

> **Note:** Goodhart's law applies: once coverage is a target, it stops measuring quality. If a team under a coverage mandate suddenly shows 100% with a flat bug rate, look for tests without assertions.

## Mutation testing: does the suite notice a bug?

A direct check of "would my tests catch a bug?" is to put a bug in and see. **Mutation testing** tools make many small automatic changes (`>` to `>=`, `+` to `-`, `True` to `False`) and run the suite after each one. If the suite still passes, that **mutant survived**: the code can be broken in that place without any test noticing.

| Language | Tool |
|---|---|
| Java, Kotlin | PIT (pitest) |
| JavaScript, TypeScript, C#, Scala | Stryker |
| Python | mutmut, Cosmic Ray |
| Rust | cargo-mutants |
| Go | go-mutesting and similar |

It is slow (the suite runs once per mutant), so run it on one module, on changed files, or nightly, not on every push. It is a diagnostic for the most important code, not a gate for everything.

> **Key idea:** coverage shows what the tests never touched, not what they prove; use it to find gaps, never as a target, and use mutation testing where you need to know whether the tests would catch a real bug.
