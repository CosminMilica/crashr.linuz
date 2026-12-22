---
title: "Real first"
order: 2
level: test-doubles
summary: "Why the real implementation is the first choice, and the three questions that tell you when it is not."
topics: ["classical testing", "fidelity", "determinism", "fast tests"]
takeaways:
  - "Use the real implementation first: it is the only thing that runs the code you will ship."
  - "A double copies the dependency's behaviour, so when the real one changes the test stays green while production breaks."
  - "Value objects such as money, dates and small data classes are always real."
  - "Double only if the real thing is too slow, non-deterministic or hard to build, and double only the part that causes it."
  - "Use the real one until it hurts, then swap it; swapping later is easy, finding hidden bugs is not."
---

## Start with the real thing

Reach for a double last. A test that runs the real dependency executes the code that will run in production, so it can catch the bugs that matter. A test that replaces every dependency checks only that your class talks to the doubles in the way you wrote down.

Two schools exist:

| School | Default | Risk |
|---|---|---|
| **Classical** | use real collaborators; double only what you must | slower tests, a bug in a dependency fails many tests |
| **Mockist** | double every collaborator, check the calls | tests copy the implementation, doubles drift from reality |

The Google book argues for classical, and so does this course. The reason is the cost of being wrong: a double repeats the dependency's behaviour inside your test. When the real behaviour changes, the double does not, and the test stays green while production breaks.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 728 152" role="img" aria-label="Four boxes from left to right: real implementation, fake, stub, interaction check. A long arrow underneath runs left to right, labelled less fidelity, less setup. The real implementation box is teal as the first choice; the others are blue and amber as fallbacks.">
    <defs><marker id="td2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="10" width="190" height="50" rx="8" /><text x="96" y="35">real implementation</text></g>
    <g class="node node--proc"><rect x="231" y="10" width="110" height="50" rx="8" /><text x="286" y="35">fake</text></g>
    <g class="node node--call"><rect x="381" y="10" width="110" height="50" rx="8" /><text x="436" y="35">stub</text></g>
    <g class="node node--call"><rect x="531" y="10" width="190" height="50" rx="8" /><text x="626" y="35">interaction check</text></g>
    <path class="edge" d="M1 110H721" marker-end="url(#td2-head)" />
    <text class="edge-label" x="50" y="98">first choice</text>
    <text class="edge-label" x="540" y="98">less fidelity, less setup, more brittle</text>
  </svg>
  <figcaption>Move to the right only when the box on the left does not work</figcaption>
</figure>

## Value objects: always real

Money, dates, addresses, lists, maps, small data classes: use them as they are. They are fast and deterministic and have no dependencies.

```python
# Brittle and pointless
card = mock.Mock()
card.expired = False

# Better: it is only data
card = Card("4242", expired=False)
```

Mocking a value object means you now maintain a copy of its behaviour, and nobody guards that copy.

## Three questions that justify a double

Use the real implementation unless it fails one of these.

| Question | If the answer is bad | What to do |
|---|---|---|
| **Is it fast enough?** | tests that take seconds each stop being run while you code | first try the real one in a lighter form (in-memory, a temp directory, parallel tests); then a fake |
| **Is it deterministic?** | network, clock, randomness and thread order make a test flaky | double the source of non-determinism only: the clock, the HTTP call, the random generator |
| **Is it easy to build?** | the dependency needs twenty other objects before it exists | use the production factory or the injector in tests; if that is hard, the design is the problem |

How slow is too slow? There is no number. One extra millisecond per test is nothing. One extra second is fine for five tests and painful for five hundred. A good rule: use the real one until it hurts, then swap it. Swapping later is easy; finding out that your doubles hid a bug is not.

Non-determinism is the strongest reason to double. A test that reads a live web page fails when the server is busy. A test that uses the system clock fails around midnight and on the last day of a month. Swap the clock or the HTTP client, but keep everything else real.

> **Note:** the lightest real thing is often good enough. An in-memory SQLite database is a real SQL engine, not a mock. Its dialect differs from PostgreSQL, so queries that use vendor features need a real server; the Larger tests section covers running one in CI.

## Where real stops being possible

A real implementation is out of the question when it:

- costs money or has side effects in the world (card payments, emails, SMS);
- is owned by someone else and has no sandbox;
- cannot produce the case you need (a timeout, a 500, a full disk);
- needs hardware or a licence the CI runner does not have.

For these you fall back, in order, to a fake, then a stub, then an interaction check. The next two modules cover each: [Fakes]({{ site.baseurl }}{% link _cicd/08-03-fakes.md %}) and [Stubs and interaction checks]({{ site.baseurl }}{% link _cicd/08-04-stubs-and-mocks.md %}).

## Guard rails

Teams that over-mock end up with thousands of tests that copy one API's behaviour, and the API owner can no longer change anything. Some tools can stop it. Java's Error Prone has a `@DoNotMock` annotation that makes the compiler reject a mock of a marked type and points to the preferred alternative. In other languages the same job is done by a review rule: "do not mock types you own that have a real, cheap implementation".

> **Key idea:** prefer the real implementation, because it is the only thing that tests the code you will ship; swap in a double only when the real one is too slow, non-deterministic, costly or hard to build, and double the smallest part that causes the problem.
