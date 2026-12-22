---
title: "DAMP, not DRY"
order: 6
level: unit-tests
summary: "Why test code should favour readable duplication over clever sharing: builders with defaults, setup that does not hide values, parametrized tables and helpers that assert one fact."
topics: ["DAMP", "test data builders", "fixtures", "parametrize"]
takeaways:
  - "In tests prefer DAMP, Descriptive And Meaningful Phrases, because a test must be obviously right when read."
  - "Helpers with loops, conditionals and swallowed exceptions can hide a test that checks nothing."
  - "Use a builder with defaults so each test names only the fields that matter, instead of shared constants."
  - "Fixtures should build the object under test, not the values the assertions depend on."
  - "Parametrize with literal rows and `ids`, and keep helpers to one conceptual fact such as `assert_user_has_access`."
---

## Different rules for test code

**DRY** (don't repeat yourself) is good advice for production code: one place to change, one place to be wrong. For tests the balance is different:

- Tests *should* break when the behaviour they describe changes, so "change it in one place" is worth less.
- Tests have no tests of their own to catch their mistakes, so they must be **obviously correct** when read. Following a chain of helpers is exactly what makes that hard.

So aim for **DAMP**: *Descriptive And Meaningful Phrases*. A little repetition is fine when it makes each test readable on its own. DAMP does not replace DRY. Use helpers where they remove noise that is irrelevant to the behaviour, and not where they hide what the test is about.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="A line from left to right with three stops. Left, in grey: copy and paste everything, with noisy tests full of irrelevant setup. Middle, in teal: DAMP, helpers hide irrelevant detail while each test shows the values that matter. Right, in amber: too DRY, shared constants and validate helpers with loops, so the reader must leave the test to understand it.">
    <defs><marker id="dd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 40H271" marker-end="url(#dd-head)" />
    <path class="edge" d="M491 40H521" marker-end="url(#dd-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="240" height="40" rx="8" /><text x="121" y="40">copy everything</text></g>
    <g class="node node--ok"><rect x="271" y="20" width="220" height="40" rx="8" /><text x="381" y="40">DAMP</text></g>
    <g class="node node--call"><rect x="521" y="20" width="238" height="40" rx="8" /><text x="640" y="40">too DRY</text></g>
    <text class="edge-label" x="121" y="95">noise buries the point</text>
    <text class="edge-label" x="381" y="95">values shown, noise hidden</text>
    <text class="edge-label" x="640" y="95">reader must leave the test</text>
    <text class="edge-label" x="121" y="125">long, repeated setup</text>
    <text class="edge-label" x="381" y="125">builders, small helpers</text>
    <text class="edge-label" x="640" y="125">constants, validate(), loops</text>
  </svg>
  <figcaption>Share what is irrelevant to the test, never what explains it</figcaption>
</figure>

## Before: tests that are too DRY

```python
def create_users(*banned):
    return [User(f"u{i}", "BANNED" if b else "NORMAL") for i, b in enumerate(banned)]

def create_forum_and_register(users):
    forum = Forum()
    for user in users:
        try:
            forum.register(user)
        except BannedUserError:
            pass
    return forum

def validate(forum, users):
    for user in users:
        assert forum.has_registered_user(user) == (user.state != "BANNED")

def test_allows_multiple_users():
    users = create_users(False, False)
    validate(create_forum_and_register(users), users)

def test_rejects_banned_users():
    users = create_users(True)
    validate(create_forum_and_register(users), users)
```

The test bodies are short, but they are not complete: you must read three helpers to learn what is checked. The helpers hold loops, a conditional and an exception swallowed with `pass`. `validate` is a second copy of the rule under test, and `create_users()` with no arguments produces an empty list for which `validate` passes without checking anything.

## After: DAMP

```python
def test_forum_registers_normal_users():
    ada = User("ada", state="NORMAL")
    grace = User("grace", state="NORMAL")
    forum = Forum()

    forum.register(ada)
    forum.register(grace)

    assert forum.has_registered_user(ada)
    assert forum.has_registered_user(grace)


def test_forum_refuses_banned_users():
    mallory = User("mallory", state="BANNED")
    forum = Forum()

    with pytest.raises(BannedUserError):
        forum.register(mallory)

    assert not forum.has_registered_user(mallory)
```

More lines, no loops, no hidden state, and the second test now also checks that the error is raised, which the old version silently ignored. A reader can trust each test without scrolling.

## Shared values: build, do not borrow

Module-level constants such as `ACCOUNT_1` and `ACCOUNT_2` are tempting. As the file grows you must scroll to see what each one is, names like `CLOSED_ACCOUNT` hide details, and people reuse a constant that *almost* fits.

Instead, use a **builder with defaults**. Each test names only the fields that matter, and everything else has a harmless default:

```python
def new_contact(first_name="Grace", last_name="Hopper", phone="555-123-4567"):
    return Contact(first_name, last_name, phone)

def test_full_name_joins_first_and_last_name():
    contact = new_contact(first_name="Ada", last_name="Lovelace")

    assert contact.full_name() == "Ada Lovelace"
```

Languages with named arguments (Python, Kotlin, TypeScript options objects) make this trivial. Java emulates it with the Builder pattern. Libraries exist for it too (for example factory libraries such as factory_boy for Python), but a ten-line function is usually enough.

## Shared setup: build the object, not the answer

Setup hooks (`setUp`, `@Before`, pytest fixtures) are good for creating the object under test and its collaborators when most tests do not care how it is wired:

```python
@pytest.fixture
def forum():
    return Forum()

def test_empty_forum_has_no_registered_users(forum):
    assert not forum.has_registered_user(User("ghost"))
```

They harm a test when the test **depends on a value hidden in the setup**. If a test asserts `"Donald Knuth"` and the reader has to find where that name was configured 200 lines above, the test is incomplete. Set the value in the test, overriding the default:

```python
def test_user_details_return_the_name_from_the_service(name_service, user_store):
    name_service.set("user1", "Margaret Hamilton")

    assert user_store.get("user1").name == "Margaret Hamilton"
```

> **Note:** the same warning applies to pytest `conftest.py` files. A fixture defined three directories up is hidden setup. Keep shared fixtures about *plumbing* (a temp directory, a fresh app object), not about *data* the assertions depend on.

## Tables: parametrize with literal rows

When one behaviour has many input examples, a table is clearer than copying the test. The rows are plain data, the test body has no logic:

```python
@pytest.mark.parametrize(
    ("first", "last", "expected"),
    [
        ("Ada", "Lovelace", "Ada Lovelace"),
        ("Grace", "Hopper", "Grace Hopper"),
        ("Linus", "", "Linus "),
    ],
    ids=["two-names", "other-two-names", "empty-last-name-keeps-space"],
)
def test_full_name_table(first, last, expected):
    assert new_contact(first_name=first, last_name=last).full_name() == expected
```

pytest reports each row separately by its `ids`, so a failure names the case. Go calls this a table-driven test, and sub-tests are named with `t.Run`. Keep the expected value literal in each row: do not compute it. If the rows need different set-up or different assertions, they are different behaviours, so write separate tests.

## Helpers that assert one fact

A "validate everything" helper called at the end of every test hides intent and makes a single bug fail hundreds of tests. A helper that asserts **one conceptual fact** is fine, especially when it needs a loop you do not want in the test:

```python
def assert_user_has_access(user, account):
    assert user.id in account.users_with_access, f"{user.name} cannot access {account.name}"
```

## Test infrastructure is a product

Code shared across many suites (fixtures libraries, fake servers, custom assertions) behaves like production code: many callers depend on it and changes can break all of them. Give it an owner, review it, and **write tests for it**. Standardise on well-known frameworks early: one test runner, one assertion style and one mocking library per language make every test easier to read for everyone.

## Check the tests themselves

Because tests are trusted, it helps to measure them from time to time:

- **Mutation testing** (for example PIT for Java, Stryker for JavaScript and others, mutmut for Python) changes the production code in small ways and checks that some test fails. A change that no test notices is a gap that line coverage cannot show.
- **Property-based testing** (Hypothesis for Python, fast-check for TypeScript, native fuzzing in Go) generates many inputs for a rule that must always hold. It complements the example tests above and does not replace them.
- **Random order and parallel runs** in CI (for example the pytest-randomly and pytest-xdist plugins) expose tests that depend on each other or on shared state. A test that only passes in a certain order is hiding setup.

> **Key idea:** in test code, prefer being readable to being DRY: show every value the assertion depends on, hide only noise with builders and small helpers, and keep loops and conditionals out of the test body.
