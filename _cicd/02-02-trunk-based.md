---
title: "Trunk-based"
order: 2
level: version-control
summary: "Why long-lived development branches work against CI, how short-lived branches and small merges replace them, and which merge style to pick."
topics: ["trunk-based development", "branches", "merge"]
takeaways:
  - "Any change not yet on main is a branch, and the longer it lives the more integration pain it hides."
  - "The cure for scary merges is small, frequent merges backed by tests, not merge freezes and more branches."
  - "Trunk-based: merge to trunk at least daily in small changes, keep it releasable, and hide unfinished work behind a flag."
  - "`git push --force-with-lease` is the safe way to force-push your own branch; never force-push `main`."
  - "Pick one landing method for the whole repo; squash gives one commit per change, easy to revert and bisect."
---

## Work in progress is a branch

Any change that has not reached the main branch is a branch, whether or not you called it one: your uncommitted edits, your local commits, an open pull request. The longer it lives, the further it drifts from what everyone else has merged.

CI exists to find integration problems early (see the What CI is section). A branch that stays apart for two weeks hides its integration problems for two weeks, then shows them all in one merge.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 230" role="img" aria-label="Two timelines. The top one shows a long-lived dev branch that leaves the trunk, runs separately for a long time and returns in one big merge. The bottom one shows the trunk with three short bumps, each a short-lived branch that merges back after hours.">
    <defs><marker id="tb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="62" y="40">dev branch</text>
    <path class="edge" d="M130 40H680" marker-end="url(#tb-head)" />
    <path class="edge" d="M180 40L205 90H585L610 40" marker-end="url(#tb-head)" />
    <text class="edge-label" x="395" y="76">weeks apart: drift and conflicts</text>
    <text class="edge-label" x="395" y="116">one big, risky merge</text>
    <text class="edge-label" x="62" y="170">short-lived</text>
    <path class="edge" d="M130 170H680" marker-end="url(#tb-head)" />
    <path class="edge" d="M170 170L185 150H235L250 170" marker-end="url(#tb-head)" />
    <path class="edge" d="M340 170L355 150H405L420 170" marker-end="url(#tb-head)" />
    <path class="edge" d="M510 170L525 150H575L590 170" marker-end="url(#tb-head)" />
    <text class="edge-label" x="395" y="206">hours apart: small merges, always green</text>
  </svg>
  <figcaption>Same amount of work, very different risk</figcaption>
</figure>

## The dev-branch trap

Long-lived branches grow from a reasonable fear: "merging broke things last time, so merging is dangerous." The common reaction treats the symptom. Teams add coordination, merge freezes and branches off other branches. All of it is overhead, and the merge gets harder because it combines many people's changes made against an old base.

The cause was never the merge: it was **late integration with weak tests**. The cure is the opposite of the reaction:

- merge to trunk **in small steps**, often, by the person who wrote the change and still remembers it;
- make **tests and CI** decide whether a change is safe, not a delay;
- hide unfinished features at runtime (see the Feature flags module).

Research programs such as DORA (the DevOps Research and Assessment studies) have repeatedly linked trunk-based development and few, short-lived branches with higher delivery performance. Treat that as a strong correlation, not a promise: the practice only works with fast, trusted CI.

## What trunk-based development means

**Trunk-based development** (TBD): everyone integrates into one main branch (trunk, `main`) at least daily, in small changes, and keeps it releasable.

| Rule | In practice |
|---|---|
| Branches are short | open, review and merge within a day or two at most; delete after merge |
| Changes are small | one idea each; a reviewer can read it in minutes (see the Code review section) |
| Trunk stays green | a failed build on trunk is fixed or reverted first |
| No branch for a release candidate unless you must | see the Release branches module |
| Incomplete work is merged but off | use a flag, an unused code path or a new file that nothing calls yet |

There are two shapes: very small teams commit straight to trunk after local tests; most teams today use **short-lived branches with a pull request** that merges to trunk. Both are trunk-based. The difference from classic Git Flow (long-lived `develop`, `release/*` and `hotfix/*` branches, designed for versioned products shipped a few times a year) is the lifetime of the branches.

> **Note:** "short" is a habit, not a number you configure. If a branch lives for a week, split the work: merge the refactoring first, then the new code behind a flag.

## Everyday commands

Git basics are not taught here; these are the moves that keep branches short:

```
git switch -c fix-timeout            # new branch from the current commit
git fetch origin                     # see what changed upstream
git rebase origin/main               # replay your commits on top of main
git push --force-with-lease          # update your own branch after a rebase
git switch main && git pull --ff-only
git branch -d fix-timeout            # remove it after the merge
```

`--force-with-lease` refuses to overwrite commits you have not seen, so it is the safe way to force-push **your own** branch. Never force-push a shared branch such as `main`; section "Green trunk" shows how to forbid it.

## Merge, squash or rebase

Hosts offer three ways to land a pull request:

| Method | Result on `main` | Pick it when |
|---|---|---|
| **Merge commit** | all branch commits plus a merge commit | the branch history is meaningful and clean |
| **Squash and merge** | one commit per pull request | the common choice: one change = one commit, easy to revert |
| **Rebase and merge** | the branch commits replayed, no merge commit | commits are already tidy and you want a straight line |

Whatever you choose, choose **one** and apply it to the whole repository. A linear history of one commit per change makes the two jobs CI cares about easy: `git revert <commit>` undoes exactly one change, and `git bisect` walks a straight line (see [Bisecting]({{ site.baseurl }}{% link _modules/35-07-bisecting.md %}) in the Linux course). With squash, the pull request title becomes the commit message, so write it for the reader of `git log`.

> **Key idea:** a branch is a delay between writing code and learning whether it fits. Keep that delay short: small changes, merged to trunk within a day or two, with the tests (not the branch) providing the safety.
