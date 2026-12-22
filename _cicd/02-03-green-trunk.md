---
title: "Green trunk"
order: 3
level: version-control
summary: "Protect the main branch with required checks, merge queues and signed history so that what reaches trunk has been tested."
topics: ["branch protection", "merge queue", "signed commits"]
takeaways:
  - "Trunk stays releasable because the platform enforces it: pull requests, required checks, approvals, no force push, admins too."
  - "A required check that never runs counts as missing, so the pull request waits forever."
  - "Two green branches can break trunk together; a merge queue tests each on trunk plus those ahead, and needs `merge_group`."
  - "Deploy and publish builds run only from the default branch and protected tags; fork builds get tests, never secrets."
  - "A signature proves who made a commit, not whether the change is good."
---

## Trunk is a promise

Trunk-based development only works if trunk is **always buildable and releasable**. People do not keep that promise by being careful; the repository enforces it. Enforcement is a set of rules on the default branch, set once in the hosting platform (GitHub calls them branch protection rules or rulesets, GitLab protected branches and merge request approvals).

| Rule | What it stops |
|---|---|
| **Require a pull request** | direct pushes that skip review and CI |
| **Required status checks** | merging while build, tests or linters are red or missing |
| **Required approvals** (and code owners) | a change nobody else read; see the Code review section |
| **Up to date with base** (or a merge queue) | a green branch that is red once combined with newer trunk |
| **No force push, no deletion** | rewritten history on the shared branch |
| **Linear history** (optional) | merge commits, if you want squash or rebase only |
| **Apply to admins too** | the one person who "just fixes it quickly" |

> **Note:** a required check that never runs counts as missing, so the pull request waits forever. Make the check always report: either run it on every pull request or add a cheap job that passes when nothing relevant changed.

## The race that green branches hide

Two pull requests can each pass CI against yesterday's trunk and still break trunk together: one renames a function, the other calls it. Each branch was green; the **combination** was never tested.

There are three answers, in order of cost:

1. Do nothing and fix trunk fast. Fine for a small team with fast CI.
2. Require the branch to be **up to date** with trunk before merging. Correct, but every merge forces everyone behind it to update and re-run CI.
3. Use a **merge queue**: the platform builds each pull request on top of trunk **plus the ones queued before it**, runs CI on that temporary state, and only then merges.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="A merge queue. An approved pull request goes into the merge queue. The queue builds a temporary branch of main plus the queued pull requests and runs checks. If the checks pass, the change is merged into main in green. If they fail, the pull request is ejected from the queue and shown in amber.">
    <defs><marker id="gt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 50H189" marker-end="url(#gt-head)" />
    <path class="edge" d="M312 50H379" marker-end="url(#gt-head)" />
    <path class="edge" d="M532 50H599" marker-end="url(#gt-head)" />
    <path class="edge" d="M456 71V129" marker-end="url(#gt-head)" />
    <text class="edge-label" x="156" y="34">enqueue</text>
    <text class="edge-label" x="346" y="34">build</text>
    <text class="edge-label" x="566" y="34">green</text>
    <text class="edge-label" x="475" y="104" style="text-anchor:start">red</text>
    <g class="node node--muted"><rect x="1" y="30" width="120" height="40" rx="8" /><text x="61" y="50">approved PR</text></g>
    <g class="node node--proc"><rect x="191" y="30" width="120" height="40" rx="8" /><text x="251" y="50">merge queue</text></g>
    <g class="node node--proc"><rect x="381" y="30" width="150" height="40" rx="8" /><text x="456" y="50">temp: main+PRs</text></g>
    <g class="node node--ok"><rect x="601" y="30" width="90" height="40" rx="8" /><text x="646" y="50">main</text></g>
    <g class="node node--call"><rect x="381" y="130" width="150" height="40" rx="8" /><text x="456" y="150">PR ejected</text></g>
  </svg>
  <figcaption>The queue tests the combination, not the branch alone</figcaption>
</figure>

GitHub (merge queue) and GitLab (merge trains) offer this. In GitHub the CI workflow must also listen for the queue's event, or the required checks never start:

```
on:
  pull_request:
  merge_group:
```

A merge queue costs CI minutes and needs reliable tests: one flaky failure ejects an innocent pull request. It pays off when many people merge daily, because trunk stays green without anyone rebasing by hand. The CI at scale section covers flaky tests.

## Who may build releases

The pipeline's trust follows the branch. Keep the permission model small:

- builds that **deploy or publish** run only from the default branch and from **protected tags** (rules that restrict who can create `v*` tags);
- anything coming from a fork or an unreviewed branch gets tests, never secrets (the Pipeline threats section explains why);
- protect pipeline files, for example with CODEOWNERS on `.github/workflows/`, because whoever edits the pipeline controls what runs.

## Signed commits

Git trusts the author name you configure, which anyone can fake. A **signature** proves that a commit was made by the holder of a key. Git signs with GPG, and since Git 2.34 also with an SSH key you already have:

```
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
```

The platform shows a "Verified" badge and can require signed commits on protected branches. Signing answers *who*, not *whether the change is good*; it is one layer next to review and CI. Signing releases and artifacts is covered in the Securing pipelines section.

> **Key idea:** make the repository, not people's discipline, keep trunk green: pull requests, required checks and reviews on the default branch, a merge queue when many merge at once, and release builds only from protected refs.
