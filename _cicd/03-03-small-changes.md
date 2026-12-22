---
title: "Small changes"
order: 3
level: code-review
summary: "Why size is the biggest lever on review quality and speed, how to write a description that helps, and how to split large work."
topics: ["PR size", "change description", "stacked PRs", "feature flags"]
takeaways:
  - "Review quality drops as size grows: a 40-line diff gets read, a 1500-line diff gets an LGTM."
  - "One change, one purpose, a few hundred lines at most; if the description needs an and, split it."
  - "Split big work with refactor-first, vertical slices, flags, expand-then-contract or stacked PRs."
  - "Keep a change's tests with it so the reviewer sees both."
  - "A good description gives the why, the what, what is not included, and testing and risk."
---

## Size decides everything

Review quality drops as a change grows. A 40-line diff gets read; a 1500-line diff gets a "LGTM" and a prayer, because nobody can hold it all in their head. Size also sets the speed of the whole loop.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="Two ways to ship the same feature. Top row, in amber: one large change, then a review that waits for days, then a bug that is hard to find and a revert that takes the whole feature out. Bottom row, in teal: three small changes, each reviewed and merged the same day, each easy to revert on its own.">
    <defs><marker id="size-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 40H251" marker-end="url(#size-head)" />
    <path class="edge" d="M451 40H491" marker-end="url(#size-head)" />
    <path class="edge" d="M211 150H251" marker-end="url(#size-head)" />
    <path class="edge" d="M451 150H491" marker-end="url(#size-head)" />
    <g class="node node--call"><rect x="1" y="20" width="210" height="40" rx="8" /><text x="106" y="40">one big PR</text></g>
    <g class="node node--call"><rect x="251" y="20" width="200" height="40" rx="8" /><text x="351" y="40">waits for days</text></g>
    <g class="node node--call"><rect x="491" y="20" width="208" height="40" rx="8" /><text x="595" y="40">revert = all</text></g>
    <g class="node node--ok"><rect x="1" y="130" width="210" height="40" rx="8" /><text x="106" y="150">PR 1: refactor</text></g>
    <g class="node node--ok"><rect x="251" y="130" width="200" height="40" rx="8" /><text x="351" y="150">PR 2: new API</text></g>
    <g class="node node--ok"><rect x="491" y="130" width="208" height="40" rx="8" /><text x="595" y="150">PR 3: use it</text></g>
    <text class="edge-label" x="350" y="95">same feature</text>
  </svg>
  <figcaption>The same work as one large review or as three that merge the same day</figcaption>
</figure>

| Small change | Why it helps |
|---|---|
| Easy to review in one sitting | a tired reviewer still sees the bug |
| Fast first response | reviewers can fit it between tasks |
| One reviewer is enough | big changes need a team; small ones do not, so the process scales |
| Easy to find the cause | when something breaks, `git bisect` points at 50 lines, not 1500 |
| Easy to revert | a revert of one small change does not drag other work with it |
| Fewer merge conflicts | the branch lives for hours, not weeks (see the Version control section) |

A usable rule of thumb: **one change, one purpose, a few hundred lines at most**, and less is better. Count lines of real logic: a renamed file, a generated file or a lock file does not count the same way as new code. If you cannot describe the change in one sentence without "and", split it.

> **Note:** small is an optimisation, not a religion. A new subsystem, a vendored library or a big mechanical rename will sometimes exceed any limit. Say so in the description and tell the reviewer where to look.

## How to split work

| Technique | Use it when |
|---|---|
| **Refactor first, behaviour second** | separate "move code around, no behaviour change" from "change behaviour": the first is skimmed, the second is read closely |
| **Vertical slices** | deliver a thin working path end to end first, then widen it, instead of a layer at a time |
| **Feature flags** | a half-finished feature can merge behind a flag that is off: the code is integrated and reviewed in pieces, but users see nothing until you flip it |
| **Expand, then contract** | add the new thing beside the old, move callers over, then delete the old (for APIs and database schemas alike) |
| **Stacked PRs** | PR 2 is based on PR 1's branch, PR 3 on PR 2's; each shows only its own diff, so each is small even if the whole is large |
| **Separate the tests and docs?** | usually *no*: keep a change's tests with it so the reviewer sees both |

Stacked PRs need care. If your host squash-merges, the commits of PR 1 get rewritten on merge, so you must rebase PR 2 onto the new main, or the stack falls apart. Tools exist that automate this (Graphite, `git-branchless`, Sapling, or Gerrit's native dependent changes). Without them, keep stacks to two or three levels and merge from the bottom up.

## The description is part of the change

The title and body are what a reviewer reads first and what the history keeps. A bad description costs time now and forever.

```
Retry payment webhook with capped backoff   <- title: what, in the imperative

Why: the provider returns 429 under load and we dropped events.
What: retry up to 5 times, exponential backoff, jitter; give up and log.
Not in this PR: dead-letter queue (tracked in #482).
Testing: unit tests for the cap; manual run against the sandbox.
Risk: none to existing callers; behaviour only changes on 429/503.
```

| Part | Content |
|---|---|
| **Title** | one line, says what changes; it becomes the history line and the subject of the notification email |
| **Why** | the problem or the ticket; the code shows what, only you can say why |
| **What** | a short list when there are several parts; stay on message |
| **Not included** | saves the review from asking about the obvious follow-up |
| **Testing and risk** | how you checked, and what could go wrong |

"Fix bug" and "update" are not descriptions. If a reviewer was confused and you explained in a comment, **move the explanation into the code comment or the description**: the comment thread is lost in a squash, the commit message and the code are not. Repositories can add a `.github/pull_request_template.md` so that everyone starts from the same headings.

> **Key idea:** keep changes small and single-purpose and describe the why; small reviews are faster, better and safer to revert, and tools such as flags, refactor-first and stacks let large work ship in small pieces.
