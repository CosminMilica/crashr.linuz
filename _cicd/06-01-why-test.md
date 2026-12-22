---
title: "Why test"
order: 1
level: testing
summary: "Automated tests are not about catching bugs only: they are what lets you change code without fear, and what a CI pipeline runs on every change."
topics: ["automated tests", "fast feedback", "confidence"]
takeaways:
  - "A test is one behaviour, a specific input, an observable output and a controlled environment."
  - "The bigger payoff of a suite is permission to refactor and upgrade, not just catching bugs."
  - "A late bug adds people, a rollback and a post-mortem to the same one-line fix."
  - "Write, run, react: the faster the loop, the more often it runs and the more you trust it."
  - "A slow or flaky suite gets bypassed with `[skip ci]`, so it can do worse than none."
---

## What a test is

The smallest useful test has four parts:

| Part | Example |
|---|---|
| One behaviour under test | "a 50% discount halves the total" |
| A specific input | prices `[10, 20]`, discount `50` |
| An observable output | the function returns `15` |
| A controlled environment | one process, no network, no shared state |

Run hundreds or thousands of these together and you have a **test suite**: a machine-checked description of what your product is supposed to do. A pipeline is mostly a way to run that description on every change, for everyone, without anybody remembering to.

```python
# cart.py
def total(prices, discount=0):
    if discount < 0 or discount > 100:
        raise ValueError("discount must be 0-100")
    return sum(prices) * (100 - discount) / 100

# test_cart.py
from cart import total

def test_total_applies_discount():
    assert total([10, 20], discount=50) == 15
```

## Tests exist so you can change things

Catching bugs is the visible benefit. The bigger one is **permission to change code**. A team with a trusted suite can refactor, upgrade a library or rewrite a module and know within minutes if they broke something. A team without one learns to leave working code alone, and the code rots.

The cost side is the second reason. A bug costs more the later you find it:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 176" role="img" aria-label="Five stages from left to right: on your machine, in code review, in CI, in staging, in production. Each stage is a box and the boxes shift from muted grey through blue to amber as they go right. Below the arrows, a label says that the cost of fixing a bug and the number of people involved grow with every stage.">
    <defs><marker id="why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 50H157" marker-end="url(#why-head)" />
    <path class="edge" d="M297 50H313" marker-end="url(#why-head)" />
    <path class="edge" d="M453 50H469" marker-end="url(#why-head)" />
    <path class="edge" d="M609 50H625" marker-end="url(#why-head)" />
    <g class="node node--ok"><rect x="1" y="25" width="140" height="50" rx="8" /><text x="71" y="50">your laptop</text></g>
    <g class="node node--ok"><rect x="157" y="25" width="140" height="50" rx="8" /><text x="227" y="50">review</text></g>
    <g class="node node--proc"><rect x="313" y="25" width="140" height="50" rx="8" /><text x="383" y="50">CI</text></g>
    <g class="node node--muted"><rect x="469" y="25" width="140" height="50" rx="8" /><text x="539" y="50">staging</text></g>
    <g class="node node--call"><rect x="625" y="25" width="134" height="50" rx="8" /><text x="692" y="50">production</text></g>
    <path class="edge" d="M71 110H692" marker-end="url(#why-head)" />
    <text class="edge-label" x="381" y="140">cost of the fix, and people pulled in, grow</text>
  </svg>
  <figcaption>The same bug: a one-line fix on your laptop, an incident in production</figcaption>
</figure>

> **Note:** "exponentially more expensive" is a slogan, not a measurement. What you can rely on is the direction: a late bug adds people, a rollback, a customer message and a post-mortem to the same one-line fix.

## Write, run, react

A test earns its keep through a loop:

1. **Write** a change and a test for it.
2. **Run** the tests, ideally on every save and always on every push.
3. **React** to the result, while the change is still in your head.

The faster the loop, the more often it runs and the more you trust it. That is why this course keeps coming back to feedback time: a suite that takes seconds gets run constantly, one that takes hours gets run "later", and "later" means never.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 150" role="img" aria-label="A loop of three steps: write a change and a test, run the tests, react to the result. Pass leads to merge; fail loops back to write. A note says the loop should take seconds locally and minutes in CI.">
    <defs><marker id="why2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H251" marker-end="url(#why2-head)" />
    <path class="edge" d="M431 40H501" marker-end="url(#why2-head)" />
    <path class="edge" d="M341 70V110H91V70" marker-end="url(#why2-head)" />
    <text class="edge-label" x="466" y="26">pass</text>
    <text class="edge-label" x="216" y="130">fail: fix and run again</text>
    <g class="node node--proc"><rect x="1" y="15" width="180" height="50" rx="8" /><text x="91" y="40">write change</text></g>
    <g class="node node--call"><rect x="251" y="15" width="180" height="50" rx="8" /><text x="341" y="40">run tests</text></g>
    <g class="node node--ok"><rect x="501" y="15" width="194" height="50" rx="8" /><text x="598" y="40">merge</text></g>
  </svg>
  <figcaption>Seconds on your machine, minutes in CI: that speed decides whether people use the loop</figcaption>
</figure>

## Where tests fit in CI

CI (the previous section) says "build and test every change". This section is about the "test" half:

| Question | Answered in |
|---|---|
| What kinds of test exist and how do I balance them? | this module and the next two |
| How do I write a test that survives refactoring? | the Unit tests section |
| How do I stand in for a database or another service? | the Test doubles section |
| How do I test the whole system, or a deployment? | the Larger tests section |
| How do I run them fast and handle flaky ones at scale? | the CI at scale section |

> **Note:** a test suite is only worth what engineers trust it to be. If it is slow, flaky or wrong half the time, people route around it with `[skip ci]` and manual checks, and a bad suite then does worse than none, because it still costs time.

> **Key idea:** automated tests make change safe and cheap, and they are valuable only while they stay fast and trusted.
