---
title: "Why review"
order: 1
level: code-review
summary: "What a second pair of eyes buys you: fewer bugs, code others can read, shared knowledge and a record of why."
topics: ["code review", "pull request", "code health"]
takeaways:
  - "Review is a second reader before a change enters main; the author reads what they meant, not what they typed."
  - "The lasting payoff is understandable code and shared knowledge, not mainly finding bugs."
  - "Leave formatting, type errors and known vulnerabilities to machines; keep design, tests and intent for people."
  - "Code is a liability, so the first question is whether you need it at all; deleting dead code is a good change."
  - "Agree on big designs before the review, or a 2000-line surprise can only be answered with no."
---

## A change nobody else has read

Before review, a change exists in one head only: the author's. The author knows what it should do, so the author reads what they meant, not what they typed. **Code review** is a person other than the author reading a change before it enters the shared codebase.

It is a gate on the way to the main branch. It sits right after the author finishes and right before the pipeline of later stages (build, test, deploy) starts to depend on the change. The rest of this section is about making that gate cheap, fast and useful.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 254" role="img" aria-label="A reviewed change on the left feeds six benefits on the right. The first three, in blue, are checks on the code itself: correctness, comprehension, consistency. The last three, in teal, are effects on the team: shared ownership, knowledge sharing and a historical record.">
    <defs><marker id="why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 125H220V25H250" marker-end="url(#why-head)" />
    <path class="edge" d="M181 125H220V65H250" marker-end="url(#why-head)" />
    <path class="edge" d="M181 125H220V105H250" marker-end="url(#why-head)" />
    <path class="edge" d="M181 125H220V145H250" marker-end="url(#why-head)" />
    <path class="edge" d="M181 125H220V185H250" marker-end="url(#why-head)" />
    <path class="edge" d="M181 125H220V225H250" marker-end="url(#why-head)" />
    <g class="node node--call"><rect x="1" y="95" width="180" height="60" rx="8" /><text x="91" y="125">reviewed change</text></g>
    <g class="node node--proc"><rect x="251" y="5" width="440" height="40" rx="8" /><text x="471" y="25">it works and is tested</text></g>
    <g class="node node--proc"><rect x="251" y="45" width="440" height="40" rx="8" /><text x="471" y="65">a stranger can read it</text></g>
    <g class="node node--proc"><rect x="251" y="85" width="440" height="40" rx="8" /><text x="471" y="105">it looks like the rest</text></g>
    <g class="node node--ok"><rect x="251" y="125" width="440" height="40" rx="8" /><text x="471" y="145">code belongs to the team</text></g>
    <g class="node node--ok"><rect x="251" y="165" width="440" height="40" rx="8" /><text x="471" y="185">knowledge moves both ways</text></g>
    <g class="node node--ok"><rect x="251" y="205" width="440" height="40" rx="8" /><text x="471" y="225">the reason is on record</text></g>
  </svg>
  <figcaption>Six benefits of one habit: three about the code, three about the team</figcaption>
</figure>

## What review buys

| Benefit | What it means in practice |
|---|---|
| **Correctness** | a second reader finds the missed edge case, the missing test, the wrong assumption |
| **Comprehension** | review is the first test of whether anyone else can understand the change; a question from the reviewer is a question every future reader will have |
| **Consistency** | the same problem is solved the same way everywhere, so people (and refactoring tools) can move between files without relearning |
| **Shared ownership** | the code is "ours", not "mine"; the author has to explain and compromise |
| **Knowledge sharing** | reviewers teach techniques and domain facts, authors teach the reviewer what changed; many people meet through reviews |
| **A record** | the discussion stays attached to the change: months later, `git blame` leads to a conversation that explains *why* |

The surprising lesson from Google's experience is that finding bugs is **not** the main payoff. Machines find more and more of them. The lasting value is that the code stays understandable and the team stays aligned as it grows.

## Review is one layer, not the only one

Code review is part of *shift left*: find problems at the cheapest possible moment. Fixing a bug in review costs a comment; the same bug found in production costs an incident. But review is one layer among several, next to tests, static analysis and staged rollouts. It does not have to be perfect, and a human should not be doing a machine's job (see "Checks and bots" in this section).

A rule of thumb for what humans should spend their attention on:

| Leave to machines | Keep for people |
|---|---|
| formatting, import order, naming rules | is this the right design for the problem? |
| compile errors, type errors, known bug patterns | are the tests meaningful, not only present? |
| tests that pass or fail | will the next reader understand it? |
| known vulnerable dependencies, leaked secrets | what happens when this fails, at scale, at 3 a.m.? |

## Code is a liability

Every line you add must be read, tested, patched and one day deleted. The airplane analogy fits: fuel is needed to fly, but it weighs something. So the first review question is not "is this code good?" but **"do we need it?"**: is there an existing library, utility or service that already does this? Deleting dead code is often the best change in a review.

> **Note:** review is not the place to reopen design decisions. For anything big, agree on the approach first (a short design note, an issue, a chat) and let the review check that the code matches it. A reviewer who sees a 2000-line surprise can only say "no".

> **Key idea:** a review is cheap insurance, but its real return is code others can read and a team that shares what it knows; spend human attention on design and intent and give the mechanical checks to machines.
