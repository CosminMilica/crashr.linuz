---
title: "The front door"
order: 2
level: unit-tests
summary: "Test code the way its users call it: through the public API, never through private helpers. A before and after example that survives a refactoring."
topics: ["public API", "black-box", "refactoring"]
takeaways:
  - "Call the code the way its users do, so a red test means a real user would be hurt."
  - "Testing private helpers breaks on invisible changes such as a storage format; the same cases through `transfer` survive."
  - "Public means what others rely on: in Go, use an external package such as `package ledger_test`."
  - "A helper that supports one or two classes is not a unit; test it through them."
  - "If the front door takes thirty lines of setup, split the unit or give it a better interface."
---

## Use the front door

The most effective way to keep tests stable is to call the code **the way its users call it**. If a test only uses the public API, then whenever that test breaks, a real user of the code would have broken too. That makes a red test meaningful. It also makes every test a working usage example.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="A test on the left. A teal arrow labelled front door goes to the public API of a ledger unit: transfer and balance. An amber arrow labelled side door goes straight to the internals: the private is-valid check and the stored rows. A refactoring only changes the internals, so the side door test breaks and the front door test does not.">
    <defs><marker id="pa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="300" y="6" width="458" height="218" rx="12" style="fill: none; stroke: var(--ink-700); stroke-dasharray: 6 5" />
    <text class="edge-label" x="529" y="30">the unit: Ledger</text>
    <path class="edge" d="M181 115H225V75H330" marker-end="url(#pa-head)" />
    <path class="edge" d="M181 115H225V175H330" marker-end="url(#pa-head)" />
    <text class="edge-label" x="278" y="64">front door</text>
    <text class="edge-label" x="278" y="164">side door</text>
    <g class="node node--proc"><rect x="1" y="95" width="180" height="40" rx="8" /><text x="91" y="115">test</text></g>
    <g class="node node--ok"><rect x="330" y="50" width="400" height="50" rx="8" /><text x="530" y="75">public: transfer(), balance()</text></g>
    <g class="node node--call"><rect x="330" y="150" width="400" height="50" rx="8" /><text x="530" y="175">private: _is_valid(), _rows</text></g>
  </svg>
  <figcaption>The front door is what users rely on; the internals are free to change</figcaption>
</figure>

## Before: a test that reaches inside

A small ledger that moves money between accounts:

```python
class Ledger:
    def __init__(self):
        self._balances = {}
        self._rows = {}

    def set_balance(self, name, amount): ...
    def balance(self, name): ...

    def transfer(self, tx_id, sender, recipient, amount):
        if self._is_valid(sender, amount):
            self._save(tx_id, sender, recipient, amount)
            # ... move the money

    def _is_valid(self, sender, amount):
        return 0 < amount <= self.balance(sender)

    def _save(self, tx_id, sender, recipient, amount):
        self._rows[tx_id] = f"{sender},{recipient},{amount}"
```

The tempting tests call the private helpers directly:

```python
def test_is_valid_rejects_empty_account():
    assert Ledger()._is_valid("nobody", 10) is False

def test_save_serializes_row():
    ledger = Ledger()
    ledger._save(123, "me", "you", 100)
    assert ledger._rows[123] == "me,you,100"
```

They pass today. Now someone changes the storage format from a CSV string to a dictionary, a change no user can see. The behaviour is identical and this test goes red:

```
E  AssertionError: assert {'from': 'me', 'to': 'you', 'amount': 100} == 'me,you,100'
FAILED test_ledger_brittle.py::test_save_serializes_row
```

## After: the same coverage through the public API

```python
def test_transfer_moves_money_between_accounts():
    ledger = Ledger()
    ledger.set_balance("me", 150)
    ledger.set_balance("you", 20)

    ledger.transfer(1, "me", "you", 100)

    assert ledger.balance("me") == 50
    assert ledger.balance("you") == 120


def test_transfer_is_rejected_when_balance_is_too_low():
    ledger = Ledger()
    ledger.set_balance("me", 50)
    ledger.set_balance("you", 20)

    ledger.transfer(1, "me", "you", 100)

    assert ledger.balance("me") == 50
    assert ledger.balance("you") == 20
```

Both tests still pass after the storage change, and they still exercise `_is_valid` and `_save` because `transfer` calls them. You can rename, split or delete the helpers at will. (We ran both versions of the tests against both versions of the class to check exactly this.)

> **Note:** this does not mean you never test a rule in isolation. If the validity rule is complicated, it probably deserves to be its own unit with its own public function. Then the rule is part of a public API, and you test it from the front.

## What counts as "public"?

"Public" means *what other people rely on*, not what the language lets you reach. A unit can be a function or a package of several classes.

| Language | The language gives you | In practice |
|---|---|---|
| Python | no real visibility, only a `_name` convention | treat `_names` as private, import only what the package exports |
| Go | exported names start with a capital letter | put black-box tests in an external package, `package ledger_test`, so you can only reach exported names |
| Java / Kotlin | `public` can mean "public to my own package" | use package-private and module boundaries; tests call what other teams call |
| TypeScript | `export` | test what the module exports from its entry point, not deep imports |

Rules of thumb for drawing the line around a unit:

- A helper that exists only to support one or two classes is **not** a unit. Test it through them.
- A package that anybody can use without asking its owners **is** a unit. Test it the way users call it.
- A support library shared inside your team is a unit too. Some overlap with its users' tests is fine and even useful: if one user (and its tests) is deleted, the library's own tests still hold the line.

## When the front door is hard to use

If setting up the public path takes thirty lines, resist the urge to go in through the side. That pain is information. Either the unit is too big and should be split, or it needs a better public interface (a constructor that takes its dependencies, a small builder for test data). Fix that, and you improve the production code and the tests together.

> **Key idea:** call the code under test the way its users do. A test that uses only the public API fails exactly when a real user would be hurt, and lets you refactor everything behind it.
