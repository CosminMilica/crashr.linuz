---
title: "Kinds of change"
order: 4
level: code-review
summary: "New code, behaviour changes, bug fixes, reverts and machine-made changes: what a reviewer should look for in each."
topics: ["greenfield", "bug fix", "revert", "automated changes"]
takeaways:
  - "Ask the question that fits the change: new code, behaviour edit, bug fix or machine-made change."
  - "New code needs the most care: does it need to exist, match the agreed design, and keep a small public API?"
  - "Optimisations need a measurement, and a bug fix needs a test that fails without the fix."
  - "To undo a merge use `git revert -m 1` on it; re-merging that branch later skips commits, so revert the revert."
  - "Never mix a refactor with a logic change, and review generated changes only for whether they fit your files."
---

## One checklist does not fit all

The same question ("is this good?") needs different evidence depending on what the change is. Four kinds cover most work.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 254" role="img" aria-label="A change on the left is sorted into four kinds, each with the main question for the reviewer. New code: will it last. Behaviour change: do tests and benchmarks show it. Bug fix or revert: is it minimal, with a test. Automated change: is it safe for my code only.">
    <defs><marker id="kinds-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 125H180V30H210" marker-end="url(#kinds-head)" />
    <path class="edge" d="M141 125H180V90H210" marker-end="url(#kinds-head)" />
    <path class="edge" d="M141 125H180V160H210" marker-end="url(#kinds-head)" />
    <path class="edge" d="M141 125H180V220H210" marker-end="url(#kinds-head)" />
    <g class="node node--call"><rect x="1" y="95" width="140" height="60" rx="8" /><text x="71" y="125">a change</text></g>
    <g class="node node--proc"><rect x="211" y="5" width="140" height="50" rx="8" /><text x="281" y="30">new code</text></g>
    <g class="node node--proc"><rect x="211" y="65" width="140" height="50" rx="8" /><text x="281" y="90">behaviour</text></g>
    <g class="node node--proc"><rect x="211" y="135" width="140" height="50" rx="8" /><text x="281" y="160">fix / revert</text></g>
    <g class="node node--proc"><rect x="211" y="195" width="140" height="50" rx="8" /><text x="281" y="220">automated</text></g>
    <g class="node node--muted"><rect x="391" y="5" width="300" height="50" rx="8" /><text x="541" y="30">will it last as it grows?</text></g>
    <g class="node node--muted"><rect x="391" y="65" width="300" height="50" rx="8" /><text x="541" y="90">is the new behaviour tested?</text></g>
    <g class="node node--muted"><rect x="391" y="135" width="300" height="50" rx="8" /><text x="541" y="160">is it minimal, with a test?</text></g>
    <g class="node node--muted"><rect x="391" y="195" width="300" height="50" rx="8" /><text x="541" y="220">is it safe for my code?</text></g>
    <path class="edge" d="M351 30H389" marker-end="url(#kinds-head)" />
    <path class="edge" d="M351 90H389" marker-end="url(#kinds-head)" />
    <path class="edge" d="M351 160H389" marker-end="url(#kinds-head)" />
    <path class="edge" d="M351 220H389" marker-end="url(#kinds-head)" />
  </svg>
  <figcaption>Sort the change first, then ask the question that fits it</figcaption>
</figure>

## New code

New code is the rarest kind and the one where review matters most: the shape you accept now will be copied and depended on.

- Does this need to exist? Is there already a library, module or service for it?
- Does it match the **agreed design**? A review is not where the design is invented (see "Why review").
- Is the public API small and clear? What is exposed becomes hard to remove.
- Is every public entry point tested, and would the tests *fail* if the code's assumptions changed?
- Does it have owners, docs where they are needed, and a place in CI (a new service needs a pipeline)?

## Behaviour changes, improvements, optimisations

Most changes are edits to code that already runs.

- Is the change necessary, and does it leave the code better than before? Deleting dead code is a valid, valuable change.
- Are the tests updated to the new behaviour, so that **the tests describe what the code now does**?
- For an optimisation: is there a measurement (a benchmark, a profile, a graph) that shows the gain, and one showing nothing else got slower? "Should be faster" is not evidence.
- For a public API or a stored data format: who else is affected, and is there a migration path (add the new beside the old first)?

## Bug fixes and reverts

- **Fix one thing.** Do not smuggle in cleanups: they make the fix bigger, harder to test and harder to revert.
- **Add the test that would have caught it.** It should fail without the fix. A reviewer who sees a fix with no test should ask for one.
- Ask *why the bug was possible*: a missing check, a wrong assumption, an unclear name. Sometimes the second PR (the root cause) matters more than the patch.

A **revert** is a bug fix whose cure is "undo". It is the fastest way back to a known-good state, and it still goes through review, but a quick one.

```
git revert <sha>           # undo one commit by adding a new commit
git revert -m 1 <merge>    # undo a merge commit: keep parent 1 (main)
```

> **Note:** if you revert a merge and later want the same branch back, do not re-merge it as it was: git thinks those commits are already in main and skips them. Revert the revert, or rebase the branch onto a new base. This is one more reason for small changes: a small revert is a clean one.

Reverts and rollbacks belong to the delivery pipeline too: the Continuous delivery section compares rolling back, rolling forward and flags.

## Refactorings and machine-made changes

Some changes are produced by a tool: a codemod that renames a function in 400 files, a dependency-update bot, a formatter run. They still need approval, but the reviewer's job is different.

| Reviewer of a generated change | Not their job |
|---|---|
| does it make sense for **my** files? does it compile and pass my tests? | re-judging the tool or the plan behind it |
| flag a problem specific to this code | adding "while you are here" requests, which stops a tool that makes hundreds of changes |
| escalate doubts about the tool to its owners, outside the review | blocking the whole campaign from one repository |

The plan for a big mechanical change is reviewed once, by the owners of the tool; the generated changes are then checked mostly by machines (tests, builds) and lightly by people. For a pure refactor by a human, the best practice is to keep it **behaviour-neutral and separate**: never mix a rename with a logic change, because the reviewer then has to read every moved line looking for the one that is different.

> **Key idea:** ask the question that fits the change: for new code "will it last", for edits "is it tested and measured", for fixes "is it minimal with a test", for generated changes "is it right for my code"; and keep refactors and fixes in separate, reversible pieces.
