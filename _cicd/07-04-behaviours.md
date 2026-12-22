---
title: "Behaviours"
order: 4
level: unit-tests
summary: "One test per behaviour, not per method: given, when, then structure and names that read as sentences in a CI report."
topics: ["behaviour tests", "given-when-then", "test names"]
takeaways:
  - "Organise tests by behaviour, a promise of given, when, then, not one test per method."
  - "One test per behaviour: a new rule means a new test, not another assertion in an old one."
  - "Keep given, when and then visibly separate, with one `when` per test."
  - "Name the thing, the outcome and the condition, such as `test_withdraw_is_rejected_when_balance_is_empty`."
  - "Write a JUnit XML report and upload it with `when: always`, or CI cannot list failed tests by name."
---

## Test behaviours, not methods

The first habit most of us learn is "one test function per production method": `calculate()` gets `test_calculate`. It works at first. Then the method grows a second feature and a third edge case, and its one test grows with it until nobody can say what it checks.

A **behaviour** is a promise the code makes: *given* a state, *when* something happens, *then* a result follows. One method usually has several behaviours, and one behaviour can use several methods. So organise tests by behaviour.

Take a function that builds the messages shown after a purchase:

```python
LOW_BALANCE = 10

def result_messages(item, balance, price):
    msgs = [f"You bought a {item}"]
    if balance - price < LOW_BALANCE:
        msgs.append("Warning: your balance is low!")
    return msgs
```

### Before: one test for the method

```python
def test_result_messages():
    text = " ".join(result_messages("Some Item", balance=12, price=3))
    assert "You bought a Some Item" in text
    assert "balance is low" in text
```

It checks two behaviours. If it fails, the report says `test_result_messages` and you must read the body to learn which promise broke. When a third message arrives, someone will extend this test again.

### After: one test per behaviour

```python
def test_purchase_confirms_the_item_bought():
    messages = result_messages("Cheeseburger", balance=500, price=3)

    assert "You bought a Cheeseburger" in messages


def test_purchase_warns_when_balance_drops_below_threshold():
    messages = result_messages("Cheeseburger", balance=12, price=3)

    assert "Warning: your balance is low!" in messages


def test_purchase_does_not_warn_when_balance_stays_healthy():
    messages = result_messages("Cheeseburger", balance=500, price=3)

    assert "Warning: your balance is low!" not in messages
```

Three small tests are a little longer than one, and far easier to read, to fix and to extend. A new rule means a new test, not another assertion in an old one.

## Given, when, then

Every behaviour test has three parts. Keep them visibly separate:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 124" role="img" aria-label="Three boxes in a row: given, the set-up state; when, the one action; then, the checks on the result. Under each box is the line from the purchase test: balance 12 and price 3; call result messages; the warning is in the messages.">
    <defs><marker id="bh-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 30H241" marker-end="url(#bh-head)" />
    <path class="edge" d="M461 30H481" marker-end="url(#bh-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="220" height="40" rx="8" /><text x="111" y="30">given: state</text></g>
    <g class="node node--call"><rect x="241" y="10" width="220" height="40" rx="8" /><text x="351" y="30">when: action</text></g>
    <g class="node node--ok"><rect x="481" y="10" width="218" height="40" rx="8" /><text x="590" y="30">then: result</text></g>
    <text class="edge-label" x="111" y="85">balance 12, price 3</text>
    <text class="edge-label" x="351" y="85">result_messages(...)</text>
    <text class="edge-label" x="590" y="85">warning is present</text>
  </svg>
  <figcaption>Setup, one action, the checks: in that order, once</figcaption>
</figure>

In Python this is often called *arrange, act, assert*. Use blank lines to separate the parts, as in the examples above. For a longer test, add comments:

```python
def test_idle_connections_time_out():
    # Given two users connected to a pool with a 10 minute timeout
    pool = Pool(timeout_minutes=10)
    pool.connect("ana")
    pool.connect("bob")

    # When 20 minutes pass
    clock.advance(minutes=20)

    # Then the pool has no connections
    assert pool.connections() == []
```

Two habits keep the structure honest:

- **One `when`.** If you find a second action followed by more assertions, you are probably testing a second behaviour: split it. (A real multi-step flow may alternate when and then, but that is the exception, not the default.)
- **Keep the action and the checks apart.** Do not scatter assertions between several calls to the code under test; you can no longer tell what is being done and what is being verified.

A reader should be able to understand the test at three depths: the **name** gives the gist, the **given/when/then** shows the rule, the **code** gives the exact values.

## Names that read as sentences

The test name is the first thing you see in a failing CI report, so it is your best chance to say what broke. Include the **thing**, the **outcome** and, where it matters, the **condition**.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>test_</code><small>marker</small></span>
    <span class="part part--1"><code>purchase_</code><small>subject</small></span>
    <span class="part part--2"><code>warns_</code><small>outcome</small></span>
    <span class="part part--3"><code>when_balance_drops_below_threshold</code><small>condition</small></span>
  </div>
  <figcaption>A name that reads as a sentence: "purchase warns when balance drops below threshold"</figcaption>
</figure>

| Weak name | Better name |
|---|---|
| `test_calculate` | `test_calculate_adds_two_numbers` |
| `test_withdraw_2` | `test_withdraw_is_rejected_when_balance_is_empty` |
| `test_login` | `test_login_locks_account_after_five_failed_attempts` |

Names are long on purpose: nobody calls a test function from code, but many people read it in reports. Any scheme is fine if the whole suite uses it. A useful trick is to start with "should" or to read the name aloud as a sentence. If the name needs "and", you have two behaviours.

Other ecosystems have their own style:

```
Go          func TestLedger_TransferRejectedWhenBalanceTooLow(t *testing.T)
            t.Run("empty last name keeps the space", func(t *testing.T) { ... })
JS / TS     describe("multiplication", () => { it("is negative with a negative number", ...) })
pytest      test_purchase_warns_when_balance_drops_below_threshold
```

Run `pytest -v` and the names of the whole suite read as a **specification**:

```
test_after.py::test_purchase_confirms_the_item_bought PASSED
test_after.py::test_purchase_warns_when_balance_drops_below_threshold PASSED
test_after.py::test_purchase_does_not_warn_when_balance_stays_healthy PASSED
```

## Make the names reach your CI

Names are useful only if your pipeline shows them. Have the runner write a JUnit XML report, which GitHub Actions, GitLab CI, Jenkins and Buildkite understand through their test-report features or plugins:

```yaml
# .gitlab-ci.yml
unit-tests:
  image: python:3.13
  script:
    - pip install pytest
    - pytest -q --junitxml=report.xml
  artifacts:
    when: always
    reports:
      junit: report.xml
```

GitLab then lists failed tests by name in the merge request. `when: always` matters: without it, the report is not uploaded exactly when the job fails and you need it most.

> **Key idea:** write one test per behaviour, structure it as given, when, then, and name it so that the test name alone in a CI report tells you which promise broke.
