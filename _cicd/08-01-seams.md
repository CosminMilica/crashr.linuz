---
title: "Seams"
order: 1
level: test-doubles
summary: "What a test double is, the words fake, stub and mock, and how a seam lets a test swap a dependency."
topics: ["test double", "dependency injection", "seam", "fidelity"]
takeaways:
  - "A test double stands in for a dependency to give you speed, control and safety, at the cost of fidelity."
  - "Keep the words apart: a fake works, a stub has canned answers, an interaction check asserts calls."
  - "A seam is where a test can swap a dependency; the default is an injected constructor argument."
  - "With `mock.patch`, patch the name in the module that uses it, not the one that defines it."
  - "Needing many patches means the code lacks a seam; add one early, because it only gets dearer."
---

## Why a test needs a stand-in

Take a function that charges a card, then writes the result to a database. A test that calls the real card network costs money, needs the network, fails when the network does, and cannot make the network answer "declined" on request. Run a thousand such tests in CI and the suite is slow and flaky.

A **test double** is an object or function that stands in for a real dependency in a test, like a stunt double in a film. Your **system under test** (SUT) runs as usual. Only the thing it talks to is swapped.

A double gives you three things:

- **Speed:** no network, no disk, no waiting.
- **Control:** it can return a rare error or a fixed time on demand.
- **Safety:** nothing leaves the process, so nothing is charged, sent or deleted.

It also costs you. The more the double differs from the real thing, the less your test proves. That gap is called **fidelity**, and every later module in this section is about managing it.

## Four words, one mess

People say "mock" for all of these. Keep them apart, because they have different costs.

| Word | What it is | Example |
|---|---|---|
| **Fake** | a lightweight working implementation, not fit for production | an in-memory user store |
| **Stub** | a function with hard-coded answers | `charge()` always returns `False` |
| **Interaction check** (what people call "mocking") | an assertion that a call happened, how often, with which arguments | `send` was called once with this address |
| **Mocking framework** | a library that builds stubs and interaction checks in one line | `unittest.mock`, Mockito, gomock, Jest |

A framework object such as `unittest.mock.Mock` can act as a stub, as an interaction check, or both. The word "mock" is the name of the tool, not of one technique. This section keeps "stub" and "interaction check" so the technique is clear.

## A seam is where you can swap

A **seam** is a place in the code where you can use a different dependency in a test than in production. The most common seam is **dependency injection** (DI): the class receives what it needs instead of creating it.

```python
class Checkout:
    def __init__(self, gateway):          # the seam
        self.gateway = gateway

    def pay(self, card, cents):
        if card.expired:
            return False
        return self.gateway.charge(card, cents)
```

Production builds `Checkout(CardNetworkGateway(...))`. A test passes something else:

```python
class AlwaysApproves:
    def charge(self, card, cents):
        return True

def test_expired_card_is_refused():
    checkout = Checkout(AlwaysApproves())
    assert checkout.pay(Card("4242", expired=True), 500) is False
```

This test never reaches the gateway, so the double can be trivial. It still checks real logic: the expiry rule.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 222" role="img" aria-label="The class Checkout on the left, with one arrow leaving it that splits in two at a point labelled the seam. The top arrow, labelled production, goes to the real card gateway that calls the card network. The bottom arrow, labelled test, goes to a test double that answers from memory.">
    <defs><marker id="td1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 110H270V40H390" marker-end="url(#td1-head)" />
    <path class="edge" d="M270 110V180H390" marker-end="url(#td1-head)" />
    <text class="edge-label" x="330" y="28">production</text>
    <text class="edge-label" x="330" y="208">test</text>
    <text class="edge-label" x="231" y="98">the seam</text>
    <g class="node node--proc"><rect x="1" y="80" width="190" height="60" rx="8" /><text x="96" y="110">Checkout</text></g>
    <g class="node node--muted"><rect x="390" y="20" width="310" height="40" rx="8" /><text x="545" y="40">real gateway: card network</text></g>
    <g class="node node--ok"><rect x="390" y="160" width="310" height="40" rx="8" /><text x="545" y="180">test double: answers in memory</text></g>
  </svg>
  <figcaption>The same class runs with either dependency; the choice is made where it is built</figcaption>
</figure>

## Other seams

| Seam | How | Where it fits |
|---|---|---|
| **Constructor or function argument** | pass the dependency in | the default; works in every language |
| **Interface or protocol** | production and test classes both satisfy it | Go, Java, TypeScript, Python `Protocol` |
| **Patching** | replace a name at run time, for example `mock.patch` | dynamic languages, legacy code with no seam |
| **A framework's injector** | Guice, Dagger, Spring, FastAPI `Depends` | large object graphs |

Dynamic languages let you replace one function in the middle of a test and keep the real objects around it. That is handy, but patching is tied to *where a name is looked up*:

```python
import shop
from unittest import mock

with mock.patch.object(shop, "Checkout") as fake_cls:
    fake_cls.return_value.pay.return_value = True
    assert shop.Checkout(None).pay(Card("1"), 1) is True
```

Patch the name in the module that uses it, not in the module that defines it, or the patch does nothing. When a test needs many patches, the code is missing a seam: add one.

> **Note:** testability is cheapest at the start. Code written without seams usually has to be refactored before it can be tested, and every month of delay makes that bigger. Build the constructor argument now.

> **Key idea:** a test double stands in for a dependency so tests are fast, controllable and safe, and a seam such as an injected argument is what lets you swap it; the price is fidelity, the gap between the double and the real thing.
