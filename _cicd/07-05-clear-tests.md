---
title: "Clear tests"
order: 5
level: unit-tests
summary: "Complete and concise tests, no logic in test code, and failure messages that say what was expected and what happened."
topics: ["clarity", "assertions", "failure messages"]
takeaways:
  - "When a test fails you must decide fast whether the code or the test is wrong; clarity makes that cheap."
  - "A clear test is complete and concise: hide what does not matter, show what does."
  - "Keep logic out of tests: write the expected value as a literal, or the test repeats the bug of the code."
  - "Prefer `assert x == y` over `assert check(x)`, so the failure shows both sides."
  - "Run a test that fails on purpose and read its output as if you had never seen the code."
---

## Why clarity matters

Even a perfect suite fails sometimes, and failure is the point of a test. When it happens, an engineer must decide fast: **is the code wrong, or is the test wrong?** A clear test makes that decision easy. An unclear one costs an hour, and often ends with the test being deleted. Test code also outlives its authors: the person who reads it may never have met the person who wrote it.

Production code has an advantage here: you can learn what it does by seeing who calls it. An unclear test has no callers. Remove it and nothing happens, except that a bug can now slip through unnoticed.

## Complete and concise

Two properties give a test clarity:

- **Complete**: the body holds every fact needed to see why the result is what it is.
- **Concise**: it holds nothing else.

A test that is neither:

```python
def test_addition():
    calculator = Calculator(RoundingStrategy(), "unused", ENABLE_COSINE, 0.01, engine, False)
    result = calculator.calculate(new_test_calculation())
    assert result == 5      # where does 5 come from?
```

The constructor arguments are noise. The inputs that matter are hidden in `new_test_calculation()`. Fix both:

```python
def test_calculate_adds_two_numbers():
    calculator = new_calculator()
    result = calculator.calculate(Expression(2, "+", 3))
    assert result == 5
```

A helper (`new_calculator`) hides the setup that is irrelevant to this behaviour. The values that explain the result, `2`, `+`, `3` and `5`, are on screen. Rule of thumb: **hide what does not matter, show what does.**

## Keep logic out of tests

A clear test is *obviously* right when you read it. Production code must work for any input, so it needs logic and tests to check the logic. A test handles one case, so it can be written as a straight line. If a test needs its own test, something went wrong.

Logic means operators, loops and conditionals, and even a little is enough to hide a bug. Does this test look right?

```python
def test_goes_to_albums_page():
    base_url = "http://photos.example.com/"
    nav = Navigator(base_url)
    nav.go_to_albums()
    assert nav.current_url == base_url + "/albums"
```

It passes, and the production code is wrong: `base_url` ends with `/`, so the page URL is `.../example.com//albums`. The test repeats the same string concatenation as the code, so both are wrong in the same way. Write the answer out:

```python
def test_goes_to_albums_page():
    nav = Navigator("http://photos.example.com/")
    nav.go_to_albums()
    assert nav.current_url == "http://photos.example.com/albums"
```

Now the double slash is visible, and the test fails against the buggy code:

```
E  - http://photos.example.com/albums
E  + http://photos.example.com//albums
```

| In the test | Instead |
|---|---|
| `expected = a + b`, or computing the expected value with the production formula | a literal, worked out by hand |
| `for` loop over cases with `assert` inside | separate tests, or a parametrized table of literal rows (next module) |
| `if` / `try` / `except` that decides what to assert | one test per branch |
| a string built with `f"..."` for the expected value | the full string |

> **Note:** a loop inside a helper can be fine when it checks one conceptual fact, for example `assert_user_has_access(user, account)`. Name it for the fact, keep it small, and make it fail with a message that tells you what was missing.

## Failure messages

The best case: the engineer reads the CI log and knows what broke without opening the test. A good message says what was expected, what happened, and with which input.

Compare two assertions on the same closed-account check:

```python
assert account.is_closed()
```
```
E  assert False
E   +  where False = is_closed()
```

```python
assert account.state == "CLOSED"
```
```
E  AssertionError: assert 'OPEN' == 'CLOSED'
E    - CLOSED
E    + OPEN
```

The first tells you that something returned false. The second tells you the account was open and you expected it closed. The only difference is that the second compares **a value to a value** and lets the test framework show both.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 254" role="img" aria-label="A failing test in the CI log on the left. Three teal boxes on the right show what a good report must answer: which behaviour, from the test name; what was expected and what happened, from the assertion; and which input, from the values shown in the message.">
    <defs><marker id="ct-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 115H221V40H311" marker-end="url(#ct-head)" />
    <path class="edge" d="M181 115H311" marker-end="url(#ct-head)" />
    <path class="edge" d="M181 115H221V190H311" marker-end="url(#ct-head)" />
    <g class="node node--call"><rect x="1" y="95" width="180" height="40" rx="8" /><text x="91" y="115">red CI log</text></g>
    <g class="node node--ok"><rect x="311" y="20" width="388" height="40" rx="8" /><text x="505" y="40">which behaviour? the name</text></g>
    <g class="node node--ok"><rect x="311" y="95" width="388" height="40" rx="8" /><text x="505" y="115">expected vs actual? the assert</text></g>
    <g class="node node--ok"><rect x="311" y="170" width="388" height="40" rx="8" /><text x="505" y="190">which input? values in message</text></g>
  </svg>
  <figcaption>Three questions a failure report should answer before anyone opens the file</figcaption>
</figure>

Practical tips:

- **Compare values, not booleans.** Prefer `assert x == y`, `assert item in items`, `assert a == b` over `assert check(x)`. pytest rewrites plain `assert` statements to show both sides, and shows a diff for strings, lists and dicts.
- **Languages without that help** write the message by hand. Go's convention names the call, the actual value, then the wanted value:

```go
got := Add(2, 3)
if got != 5 {
    t.Errorf("Add(2, 3) = %v, want %v", got, 5)
}
```

- **Assertion libraries** (Truth for Java, AssertJ, Jest's `expect`, Testify for Go) exist for the same reason: they know the subject, so they can print it.
- **Add a message** when the numbers alone are not enough: `assert total == 120, f"total for cart {cart.id}"`.
- Check your messages once: make the test fail on purpose and read the output as if you had never seen the code.

> **Key idea:** a clear test is complete, concise and straight-line, with the expected value written out literally, and it fails with a message that states what was expected, what happened and for which input.
