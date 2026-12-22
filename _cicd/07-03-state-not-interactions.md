---
title: "State, not calls"
order: 3
level: unit-tests
summary: "Check what the system looks like afterwards, not which calls it made. Why mock-heavy interaction tests lie in both directions, shown with a before and after."
topics: ["state testing", "interaction testing", "mocks"]
takeaways:
  - "Default to state: check what the system looks like afterwards, not which calls it made."
  - "A mock call check can pass on broken code and fail on a correct refactoring, so it has the wrong sign."
  - "Replace the mock with a small in-memory fake and assert that the user can be fetched."
  - "Interaction checks are right only when the call is the requirement, such as send exactly one email."
  - "More `when(...).thenReturn(...)` lines than branches means you are describing the implementation."
---

## Two ways to check a result

After you call the code under test, you can verify the outcome in two ways:

| Style | You check | Example |
|---|---|---|
| **State testing** | what the system looks like afterwards | "the user can now be fetched" |
| **Interaction testing** | which calls it made on its collaborators | "`store.put("foobar")` was called once" |

Many tests mix both. The rule is to **default to state**. A state test asks *what is the result?*, which is what users care about. An interaction test asks *how did you get there?*, and that is an implementation detail, exactly like a private method.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Two rows. Top row, interaction test: the test calls Accounts, Accounts calls a mock store, and the test then asks the mock whether put was called. Bottom row, state test: the test calls Accounts, Accounts writes to an in-memory store, and the test then asks Accounts for the user and checks the answer.">
    <defs><marker id="sn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="1" y="18" style="text-anchor: start">interaction test</text>
    <path class="edge" d="M171 55H281" marker-end="url(#sn-head)" />
    <path class="edge" d="M451 55H561" marker-end="url(#sn-head)" />
    <text class="edge-label" x="226" y="46">create_user</text>
    <text class="edge-label" x="506" y="46">put(..)</text>
    <g class="node node--proc"><rect x="1" y="35" width="170" height="40" rx="8" /><text x="86" y="55">test</text></g>
    <g class="node node--proc"><rect x="281" y="35" width="170" height="40" rx="8" /><text x="366" y="55">Accounts</text></g>
    <g class="node node--call"><rect x="561" y="35" width="198" height="40" rx="8" /><text x="660" y="55">mock store</text></g>
    <text class="edge-label" x="1" y="148" style="text-anchor: start">state test</text>
    <path class="edge" d="M171 185H281" marker-end="url(#sn-head)" />
    <path class="edge" d="M451 185H561" marker-end="url(#sn-head)" />
    <text class="edge-label" x="226" y="176">create_user</text>
    <text class="edge-label" x="506" y="176">stores row</text>
    <g class="node node--proc"><rect x="1" y="165" width="170" height="40" rx="8" /><text x="86" y="185">test</text></g>
    <g class="node node--proc"><rect x="281" y="165" width="170" height="40" rx="8" /><text x="366" y="185">Accounts</text></g>
    <g class="node node--muted"><rect x="561" y="165" width="198" height="40" rx="8" /><text x="660" y="185">in-memory store</text></g>
    <text class="edge-label" x="380" y="100">then asks the mock: was put() called?</text>
    <text class="edge-label" x="380" y="232">then asks Accounts: is the user there?</text>
  </svg>
  <figcaption>The interaction test looks at the calls, the state test looks at the result</figcaption>
</figure>

## Before: a brittle interaction test

```python
from unittest.mock import Mock

def test_create_user_writes_to_store():
    store = Mock()
    Accounts(store).create_user("foobar")
    store.put.assert_called_once_with("foobar")
```

It fails in both directions, and we checked both:

| What happens | The test | What you wanted |
|---|---|---|
| A bug deletes the record right after it is written | **passes** (the `put` call did happen) | fail |
| A refactoring writes through `store.upsert(...)` instead | **fails** (no `put` call) | pass |

A test that passes on broken code and fails on correct code has the wrong sign. It tells you nothing about whether the user can still be created.

## After: a state test with a real, small store

```python
def test_create_user_makes_the_user_retrievable():
    accounts = Accounts(InMemoryStore())

    accounts.create_user("foobar")

    assert accounts.get_user("foobar") is not None
```

`InMemoryStore` is a few lines wrapping a dictionary with the same methods as the real store. Against the buggy version (the record deleted again) this test fails, and against the refactored version it passes. It asks the only question that matters.

## When interactions are the point

Sometimes the *call itself* is the behaviour: "sending a welcome email must call the mail service exactly once", "a failed payment must not charge twice". There is no state to read, because the effect lives in another system. Then an interaction check is correct. Keep it narrow:

- verify the **one** call that is the requirement, not every call the code happens to make;
- prefer a small **fake** that records what was sent (`mail.sent == [...]`) over a mock with exact call sequences;
- use the real collaborator whenever it is fast and deterministic.

The Test doubles section covers fakes, stubs and mocks, and when each one fits. Here the point is just the default: **real objects first, state checks first**.

> **Note:** over-mocked suites are the most common source of brittle tests. If your test setup has more `when(...).thenReturn(...)` lines than your code has branches, you are describing the implementation, not testing it.

> **Key idea:** assert on the outcome the user could observe, not on the calls the code made to get there. Mock call checks pass on broken code and fail on correct refactorings.
