---
title: "Testing culture"
order: 6
level: testing
summary: "Tests only work when the whole team writes and keeps them. How to build the habit: tests in review, a gate in CI, shared knowledge and honest limits of automation."
topics: ["testing culture", "review", "CI gate", "exploratory testing"]
takeaways:
  - "Tools install in an afternoon; the habit of writing tests as part of the work is the culture."
  - "Mechanisms that build it: tests in review, a required CI check, fix red first, shared know-how and visible health."
  - "Code that is hard to test is usually hard to change, so treat that as design feedback."
  - "Humans stay for exploratory testing; automate repeated manual regression checks."
  - "Saying there is no time for tests usually means paying for them in manual checks and production bugs."
---

## Tools do not make a testing team

Everything so far can be installed in an afternoon. What cannot is the **habit**: engineers write tests as part of the work, fix a red build before anything else and rewrite tests that have become a burden. That habit is culture, and it is built by a few repeated mechanisms.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 232" role="img" aria-label="A cycle of four steps. Review and CI require tests with every change. A fast, reliable suite is the result. Engineers therefore trust it. Trust makes them write more tests, and the cycle repeats. A broken link in the cycle, flaky tests, is marked in amber at the trust step.">
    <defs><marker id="cul-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M341 40H411" marker-end="url(#cul-head)" />
    <path class="edge" d="M551 65V145" marker-end="url(#cul-head)" />
    <path class="edge" d="M411 180H341" marker-end="url(#cul-head)" />
    <path class="edge" d="M151 145V65" marker-end="url(#cul-head)" />
    <g class="node node--proc"><rect x="1" y="15" width="340" height="50" rx="8" /><text x="171" y="40">review + CI ask for tests</text></g>
    <g class="node node--ok"><rect x="411" y="15" width="284" height="50" rx="8" /><text x="553" y="40">fast, stable suite</text></g>
    <g class="node node--call"><rect x="411" y="155" width="284" height="50" rx="8" /><text x="553" y="180">engineers trust it</text></g>
    <g class="node node--proc"><rect x="1" y="155" width="340" height="50" rx="8" /><text x="171" y="180">tests written by habit</text></g>
  </svg>
  <figcaption>The loop turns both ways: flaky tests cut trust, and less trust means fewer tests</figcaption>
</figure>

## Mechanisms that work

| Mechanism | What it looks like in practice |
|---|---|
| **Tests in code review** | a change without tests needs a reason; reviewers read the tests first, because they say what the change is meant to do (see the Code review section) |
| **A required CI check** | tests run on every pull request and the merge is blocked when they fail; the branch protection rule is the enforcement |
| **Fix red first** | a failing main branch is the team's top priority; no one merges on top of it |
| **Shared know-how** | a short testing guide in the repository, a rotating "test of the week" in the team chat, pairing newcomers with a good test author |
| **Starter-friendly code** | a template or generator that comes with a working test and CI file, so the first test costs nothing |
| **Visible health** | a dashboard with run time, flaky tests and failure rate per suite, owned by someone |
| **Ownership** | each test directory has an owner (CODEOWNERS); a failing or flaky test goes to that owner |

Google ran several of these in the open: onboarding classes that taught testing to every new hire, a certification programme with levels that teams could work through, and a short testing tip taped up in the restroom stalls. The tools differed; the common thread was **steady, small, visible pressure** from the people around you.

## Testing is also a design signal

Code that is hard to test is usually hard to change: it does too much, hides its dependencies or reaches for global state. When a team finds itself unable to write a small test, that is feedback about the design. The Test doubles section covers the techniques (seams, dependency injection) that fix it.

## What automation does not replace

Automated tests check what someone thought to check. They are poor at things nobody expected:

| Gap | What fills it |
|---|---|
| "Does this feel right to a user?" | **exploratory testing** by humans: a person using the product with the goal of finding surprises |
| Inputs nobody imagined | fuzzing and property-based tests |
| Failures only visible under real load or real data | staged rollouts, canaries and monitoring in production (the Delivery sections) |
| Systems whose output has no single correct answer (search ranking, ML models) | evaluation sets, statistical comparison, human review |
| Problems that only appear when parts are combined | large tests (the Larger tests section) |

Manual testing is not the enemy; **manual regression testing** is. Repeating the same checklist by hand every release is slow and error-prone, and it is exactly the work a test can do. Spend human time on the new and the unclear.

> **Note:** "We have no time for tests" usually means the opposite. The time goes to long manual verification, fear of releasing and debugging bugs in production. Teams that say it are paying for tests already, without getting them.

> **Key idea:** a test suite stays healthy only if review, CI and daily habit all expect tests and keep the suite fast and trusted; use automation for what is known and people for what is new.
