---
title: "Unchanging tests"
order: 1
level: unit-tests
summary: "A good unit test only changes when the behaviour changes: why brittle and unclear tests drain a team, and the four kinds of change a test must survive."
topics: ["unit tests", "brittle tests", "maintainability"]
takeaways:
  - "Unit tests pay off only if they are easy to maintain; brittle and unclear tests lose the payoff."
  - "A brittle test fails after a harmless change; a flaky test fails with no change at all."
  - "Refactorings, new features and bug fixes should add tests and never rewrite old ones; only a behaviour change may."
  - "Tests turn brittle by knowing internals, how the work was done, or distant shared setup."
  - "Finish this sentence: this test fails only if a user of this code would notice."
---

## What a unit test is for

A **unit test** checks a small piece of code (a function, a class, a few related modules) quickly and without outside systems. The testing basics section explains size and scope and where unit tests sit in the pyramid. This section is about one question: **how do you write unit tests that are still worth having in three years?**

Unit tests pay off for five reasons: they are fast, easy to write while you write the code, cheap to run on every change, easy to diagnose when they fail, and they document how the code is meant to be used. In a CI pipeline they are the first gate: they run on every pull request and give an answer in seconds or minutes, so a red build points at a change you made a moment ago.

All five fall apart when the tests are hard to maintain. Two things go wrong:

| Problem | What you see | Why it hurts |
|---|---|---|
| **Brittle** test | fails after a harmless change (a rename, a refactoring) | every change costs a round of test repairs; people stop trusting red builds |
| **Unclear** test | fails and nobody can tell what it checks or how to fix it | the test gets "fixed" with hacks or deleted, and a hole opens in your safety net |

> **Note:** a brittle test is not the same as a flaky test. A brittle test fails *because the code changed* in a way that did not break anything. A flaky test fails *with no change at all*. Flaky tests are covered in the CI at scale section.

The typical day looks like this: you add a small feature, push, and CI shows a screen of red. You spend the afternoon editing tests that assumed how the code was built, not what it did. Nothing was broken, but the tests cost you the day. That is the failure this section is about.

## The four kinds of change

Ask what kind of change you are making, and what the existing tests should do about it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="Four kinds of change to production code, each with the effect on the test suite. A pure refactoring leaves the existing tests untouched. A new feature adds new tests only. A bug fix adds the missing regression test. A behaviour change, shown in amber, is the only one that edits existing tests, and users must be told.">
    <defs><marker id="utc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 40H470" marker-end="url(#utc-head)" />
    <path class="edge" d="M251 96H470" marker-end="url(#utc-head)" />
    <path class="edge" d="M251 152H470" marker-end="url(#utc-head)" />
    <path class="edge" d="M251 208H470" marker-end="url(#utc-head)" />
    <text class="edge-label" x="360" y="30">tests untouched</text>
    <text class="edge-label" x="360" y="86">add tests only</text>
    <text class="edge-label" x="360" y="142">add the missing one</text>
    <text class="edge-label" x="360" y="198">edit the tests</text>
    <g class="node node--proc"><rect x="1" y="20" width="250" height="40" rx="8" /><text x="126" y="40">pure refactoring</text></g>
    <g class="node node--proc"><rect x="1" y="76" width="250" height="40" rx="8" /><text x="126" y="96">new feature</text></g>
    <g class="node node--proc"><rect x="1" y="132" width="250" height="40" rx="8" /><text x="126" y="152">bug fix</text></g>
    <g class="node node--call"><rect x="1" y="188" width="250" height="40" rx="8" /><text x="126" y="208">behaviour change</text></g>
    <g class="node node--ok"><rect x="470" y="20" width="289" height="40" rx="8" /><text x="614" y="40">old tests stay green</text></g>
    <g class="node node--ok"><rect x="470" y="76" width="289" height="40" rx="8" /><text x="614" y="96">old tests stay green</text></g>
    <g class="node node--ok"><rect x="470" y="132" width="289" height="40" rx="8" /><text x="614" y="152">new regression test</text></g>
    <g class="node node--call"><rect x="470" y="188" width="289" height="40" rx="8" /><text x="614" y="208">tell the users first</text></g>
  </svg>
  <figcaption>Only a deliberate behaviour change may force you to edit an existing test</figcaption>
</figure>

| Change | Existing tests | New tests |
|---|---|---|
| **Pure refactoring** (clearer, faster, same interface) | must not change: they prove behaviour stayed the same | none |
| **New feature** | must not change: old behaviour is unaffected | tests for the new behaviour |
| **Bug fix** | must not change | the case the suite was missing |
| **Behaviour change** | change, because you are breaking a promise | tests for the new behaviour |

Read the first three rows as a rule you can check in review:

- If a pull request that claims to be a refactoring **edits tests**, one of two things is true. Either it changed behaviour, so it is not a refactoring, or the tests were looking at the wrong thing, so they were brittle.
- A behaviour change is the one honest reason to touch old tests. It is also the expensive one, because callers rely on the old behaviour and have to be told. Changing the test is the cheap part.

> **Note:** a pull request that adds a feature and rewrites twenty old tests is a signal worth reading. Ask the author what promise changed. Often the answer is "none, the tests just knew too much".

## How tests become brittle

The test knows something it should not. Three common ways, each one is a lesson of its own in this section:

| The test depends on... | Example | Fix |
|---|---|---|
| internals instead of the public interface | calls `_is_valid()` or reads a private field | test through the public API |
| *how* the work was done instead of the result | asserts a mock was called with exact arguments | check the resulting state |
| shared setup or constants far from the test | `ACCOUNT_2` defined 300 lines up | state the values the test cares about, next to it |

And three ways a test becomes unclear, covered in the later modules: it checks several behaviours at once, it hides its inputs in helpers, or it computes its own expected value with logic.

> **Note:** AI coding assistants write unit tests quickly, and by default they tend to copy what the code does today: they assert on private helpers, on exact mock calls and on whatever the function currently returns. Review generated tests with the same rules as hand-written ones. A suite that locks in every current detail is brittle on day one.

## A rule you can use today

When you write a test, finish this sentence: "**This test fails only if** ...". If the honest ending is "a user of this code would notice", the test is good. If it is "someone renames a method" or "the database call changes", rewrite it.

> **Key idea:** write each test so that it needs editing only when the promised behaviour changes: refactorings, new features and bug fixes should add tests, never rewrite old ones.
