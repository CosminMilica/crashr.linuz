---
title: "Stubs & mocks"
order: 4
level: test-doubles
summary: "Stubbing to force a value or an error, interaction checks for side effects, and why state testing beats call testing."
topics: ["stub", "mock", "interaction testing", "unittest.mock"]
takeaways:
  - "Stubs force the cases a real dependency cannot give on demand, such as errors and timeouts; stub few functions per test."
  - "A stub has no memory, so it cannot test save then read back; use a fake for that."
  - "Use `create_autospec` so a wrong method or argument count raises instead of silently passing."
  - "Check only state-changing calls such as `send_email` or `save`, and only the arguments that matter for this behaviour."
  - "Overusing call checks makes change-detector tests that fail on every code change and protect nothing."
---

## Stubbing: scripted answers

**Stubbing** gives a function a fixed answer, so the code under test reaches a state you want. Its best use is the case a real dependency cannot produce on demand: errors, timeouts, odd values.

```python
from unittest import mock

def test_timeout_asks_the_caller_to_retry():
    gateway = mock.Mock()
    gateway.charge.side_effect = TimeoutError()
    orders = Orders(gateway, notifier=mock.Mock())

    assert orders.place("a@b.c", "card", 500) == "retry-later"
```

`return_value` sets a normal answer and `side_effect` raises or returns a sequence. Nothing else about the gateway matters here, and the stub is directly related to the assertion. That is the sign of a good stub.

### When stubbing goes wrong

| Problem | What it looks like |
|---|---|
| **Unclear** | you have to read the production code to understand why five calls are stubbed |
| **Brittle** | the test knows which internal calls the code makes, so a refactor breaks it with no behaviour change |
| **Ineffective** | `add(1, 2)` returns `3` only because you said so; the stub cannot tell you that the real `add` does |
| **No memory** | a stub cannot store state, so "save, then read it back" cannot be tested |

Rules of thumb: stub few functions per test, each tied to what you assert. Stubbing many is a smell. Either the code under test is too big, or you want a fake. And even when stubbing fits, a real implementation or a fake would still be the better choice.

## Interaction checks: did it call?

An **interaction check** asserts that a call happened: it was made at all, how many times, with which arguments. Mocking frameworks make it one line.

```python
def test_paid_order_sends_one_receipt():
    gateway = mock.Mock()
    gateway.charge.return_value = True
    notifier = mock.create_autospec(Notifier, instance=True)
    orders = Orders(gateway, notifier)

    assert orders.place("a@b.c", "card", 500) == "paid"
    notifier.send.assert_called_once_with("a@b.c", mock.ANY)
```

An email leaving the building is a side effect with no state you can read back in this test, so asserting on the call is the best you can do.

Use `create_autospec` (or `spec=`) whenever you can. A plain `Mock()` accepts any call, including misspelled methods and wrong argument counts. An autospecced double copies the signature of the real class: a call with the wrong arguments raises `TypeError`, and an unknown method raises `AttributeError`, so the double cannot quietly drift from the class it replaces.

## State testing beats interaction testing

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 232" role="img" aria-label="A test calls the code under test. The code under test calls a dependency, a double, drawn in amber. A teal arrow goes from the code under test down to its result and stored state, labelled state test checks this. An amber arrow goes to the double, labelled interaction test checks the call.">
    <defs><marker id="td4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M91 60H150" marker-end="url(#td4-head)" />
    <path class="edge" d="M330 60H500" marker-end="url(#td4-head)" />
    <path class="edge" d="M240 90V160" marker-end="url(#td4-head)" />
    <text class="edge-label" x="415" y="48">interaction test</text>
    <text class="edge-label" x="345" y="130">state test checks this</text>
    <text class="edge-label" x="415" y="82">checks the call</text>
    <g class="node node--muted"><rect x="1" y="40" width="90" height="40" rx="8" /><text x="46" y="60">test</text></g>
    <g class="node node--proc"><rect x="150" y="30" width="180" height="60" rx="8" /><text x="240" y="60">code under test</text></g>
    <g class="node node--call"><rect x="500" y="40" width="200" height="40" rx="8" /><text x="600" y="60">dependency (double)</text></g>
    <g class="node node--ok"><rect x="115" y="160" width="250" height="50" rx="8" /><text x="240" y="185">result or stored state</text></g>
  </svg>
  <figcaption>A state test looks at the outcome; an interaction test looks at how the dependency was used</figcaption>
</figure>

State testing calls the code and checks what came back or what changed. It survives refactoring: any correct implementation passes. Interaction testing checks that a function was called, which assumes the call does its job ("if `save` was called, the item is saved") and ties the test to the implementation.

```python
# State test: passes for any correct sort
assert sorter.sort([3, 1, 2]) == [1, 2, 3]

# Interaction test: passes even if nothing is sorted, fails if you switch algorithm
quicksort.sort.assert_called_once_with([3, 1, 2])
```

Tests that overuse call checks are called **change-detector tests**: they fail whenever the code changes, whether behaviour changed or not. Engineers learn to fix them by pasting in the new calls, and they stop protecting anything.

## When interaction checks are right

- **No state is available.** The real thing is too slow and there is no fake. A call check is a weak fallback; add a larger test that does state testing against a real database or service.
- **The number or order of calls is the requirement.** "The cache must not hit the database twice" is a count: `assert_called_once()` expresses it directly.
- **A side effect leaves the system.** An email, a payment request, an audit log entry.

### Two practices for the call checks you do keep

1. **Only check state-changing calls.** `send_email`, `save`, `charge` are effects: check them. `get_user`, `find` and `read` return values that the code uses and your assertions already cover; checking them too adds noise.
2. **Do not overspecify.** Check only the arguments and calls that matter for this one behaviour, one behaviour per test.

```python
# Overspecified: breaks if the greeting text or the icon changes
prompt.set_text.assert_called_once_with("Ada", "Good morning!", "Version 2.1")
prompt.set_icon.assert_called_once_with("sunshine")

# Focused: this test is only about the user's name
assert prompt.set_text.call_args.args[0] == "Ada"
```

> **Note:** an interaction check on a double you have stubbed in the same test is a smell. If you stubbed `get_permission` to return an empty value, you do not also need to verify that it was called: the result of the code already proves it.

> **Key idea:** use stubs to force the values and errors that real code cannot produce, and interaction checks only for side effects that leave the system; for everything else assert on state, which survives refactoring.
