---
title: "Fakes"
order: 3
level: test-doubles
summary: "A fake is a small working copy of a dependency: how to keep it faithful with contract tests, and when it is worth writing."
topics: ["fake", "contract test", "fidelity", "in-memory"]
takeaways:
  - "A fake is a simplified working implementation that keeps state, so you test outcomes instead of calls."
  - "Aim for fidelity to the API contract, not to speed or memory."
  - "Make a fake fail fast on unsupported calls, because a silent wrong answer passes a test for the wrong reason."
  - "A contract test runs one shared suite against both the fake and the real implementation."
  - "The team that owns the real thing should write the fake, and a fake still needs a few larger tests against the real service."
---

## What a fake is

A **fake** is a real, simplified implementation of an interface: it keeps state and follows the rules of the API, but it is not fit for production. An in-memory user store, an in-memory file system, a queue that is a Python list.

The code under test cannot tell the difference. That is why fakes are the best double when the real thing is out: you test **state** (what ended up stored), as you would with the real dependency, and you do not copy any call details into the test.

```python
class FakeUsers:
    def __init__(self):
        self.rows = {}

    def add(self, user_id, name):
        if user_id in self.rows:
            raise DuplicateUser(user_id)      # the real one does this too
        self.rows[user_id] = name

    def get(self, user_id):
        return self.rows.get(user_id)

    def find_by_prefix(self, prefix):
        raise NotImplementedError("FakeUsers does not support prefix search")
```

Compare the test with a stub: the fake remembers, so the test can do the natural thing.

```python
def test_second_signup_with_same_id_is_taken():
    signup = SignUp(FakeUsers())
    assert signup.register("u1", "Ada") == "ok"
    assert signup.register("u1", "Bob") == "taken"
```

A stub cannot do this. It does not store the first user, so you would have to script two answers in order, and the test would describe the implementation instead of the behaviour.

## Fidelity is the whole game

A fake is only useful while it behaves like the real thing. Aim for fidelity to the **contract** of the API, seen from the test:

- same output for the same input, same errors, same state changes (including "duplicate id raises");
- not the same speed, disk use or memory;
- not the same hash value, if the contract does not promise one.

Two habits keep a fake honest.

1. **Fail fast on what you did not build.** `find_by_prefix` above raises instead of returning an empty list. A silent wrong answer is worse than a loud "not supported", because it makes a test pass for the wrong reason.
2. **Test the fake.** A fake with no tests drifts away from the real thing as the real one evolves.

## Contract tests

To keep a fake honest, point **one shared suite at the fake and at the real store**. Such a suite is a **contract test**: it writes down what the interface promises, whichever side sits behind it.

```python
import pytest
from accounts import DuplicateUser, FakeUsers, SqliteUsers

@pytest.fixture(params=[FakeUsers, SqliteUsers], ids=["fake", "sqlite"])
def users(request):
    return request.param()

def test_missing_user_is_none(users):
    assert users.get("u1") is None

def test_added_user_can_be_read(users):
    users.add("u1", "Ada")
    assert users.get("u1") == "Ada"

def test_duplicate_id_is_rejected(users):
    users.add("u1", "Ada")
    with pytest.raises(DuplicateUser):
        users.add("u1", "Bob")
```

If someone changes the real store to allow duplicates, the `sqlite` case fails and tells you to change the fake as well, before any consumer test lies to you.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 262" role="img" aria-label="At the top, one box: contract tests. Two arrows go down from it: the left one to the real store, SqliteUsers, and the right one to the fake store, FakeUsers. From the fake, an arrow goes further down to the box sign-up tests, which use the fake all day. A note on the left says the real branch is slower and runs where the owners of the fake run their tests.">
    <defs><marker id="td3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M270 60V90H150V120" marker-end="url(#td3-head)" />
    <path class="edge" d="M430 60V90H550V120" marker-end="url(#td3-head)" />
    <path class="edge" d="M550 160V210" marker-end="url(#td3-head)" />
    <text class="edge-label" x="110" y="78">same tests, both targets</text>
    <text class="edge-label" x="600" y="190">used by</text>
    <g class="node node--proc"><rect x="220" y="10" width="260" height="50" rx="8" /><text x="350" y="35">contract tests</text></g>
    <g class="node node--muted"><rect x="1" y="120" width="300" height="40" rx="8" /><text x="151" y="140">SqliteUsers (real)</text></g>
    <g class="node node--ok"><rect x="400" y="120" width="300" height="40" rx="8" /><text x="550" y="140">FakeUsers (fast double)</text></g>
    <g class="node node--proc"><rect x="400" y="210" width="300" height="40" rx="8" /><text x="550" y="230">SignUp tests</text></g>
  </svg>
  <figcaption>One suite checks both, so the fake cannot quietly drift from the real store</figcaption>
</figure>

The real-side run can be slower, because it only has to run where the fake's owners run their tests, not on every change in every consumer.

## Who writes it, and where

| Rule | Why |
|---|---|
| **The team that owns the real thing writes and maintains the fake** | they know the behaviour and are told when it changes |
| **Put the fake at the root of what is infeasible** | one fake for the database API, not one per class that uses a database |
| **Wrap an API you do not own in one adapter class, and fake the adapter** | you only need the part of the API you use; the fake stays small |
| **For many languages, run one fake service and point the clients at it** | heavier than in-memory, but written once |
| **Use the vendor's emulator when there is one** | LocalStack for many AWS services, the Firebase Emulator Suite, a payment provider's test mode; check how close each is to production |

A fake costs real effort. With only a handful of users it may not pay off, and with hundreds it clearly does. Treat it as an optimization of the real implementation: if tests are too slow, a fake makes them fast; if they are not, skip it.

> **Note:** an emulator or a hand-written fake is still not the real service. Keep a few larger tests that talk to the real thing or a close copy of it (see the Larger tests section), because the fake only proves your code agrees with your idea of the service.

> **Key idea:** a fake is a small working copy of a dependency that lets you test state instead of calls; keep it honest by failing fast on unsupported cases and by running contract tests against both the fake and the real implementation.
