---
title: "Monorepos"
order: 6
level: version-control
summary: "One repository for many projects or many, why the one-version rule matters, and what a repository needs to stay fast and owned."
topics: ["monorepo", "one version", "CODEOWNERS", "sparse checkout"]
takeaways:
  - "Ask how many versions of the same code are alive at once, and who decides, not which layout is modern."
  - "The one-version rule: nobody should choose which version of a shared component to depend on; fixes go in one place."
  - "A monorepo makes cross-project changes one commit, but needs affected-only builds, `CODEOWNERS` and a merge queue."
  - "`git clone --filter=blob:none --sparse` plus `git sparse-checkout set` keeps checkouts fast in a large repo."
  - "A monorepo is one source of truth, not one deployable; services still release and roll back on their own."
---

## The question

You have a library and several services that use it. Do they live in one repository (a **monorepo**) or each in its own (**polyrepo**, or "many repos")? Both are common and both can work. The question to ask is not "which is modern" but: **how many versions of the same code are alive at the same time, and who decides?**

## The one-version rule

Imagine a team finds a bug in a shared library. Instead of fixing it for everyone, they copy the library, patch it and keep the copy. Soon other teams use the fork. Then one service depends on both the original and the fork and fails to build, or worse, loads both and breaks at runtime.

The rule that prevents this: **a developer must never have a choice of "which version of this component do I depend on?"** There is one version, the current one in trunk. Fixes are made in the one place and all users get them.

<figure class="flow" style="--w: 684px">
  <svg viewBox="-2 -2 684 214" role="img" aria-label="Two lanes. In a monorepo, one commit changes the library and all callers together, is tested together in one CI run and then merged. In many repositories, the library repo releases version 2, then each app repo needs its own bump pull request, and a third app stays on version 1.">
    <defs><marker id="mr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="60" y="14">monorepo</text>
    <path class="edge" d="M131 50H179" marker-end="url(#mr-head)" />
    <path class="edge" d="M321 50H359" marker-end="url(#mr-head)" />
    <path class="edge" d="M521 50H569" marker-end="url(#mr-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="130" height="40" rx="8" /><text x="66" y="50">one commit</text></g>
    <g class="node node--proc"><rect x="181" y="30" width="140" height="40" rx="8" /><text x="251" y="50">lib + callers</text></g>
    <g class="node node--ok"><rect x="361" y="30" width="160" height="40" rx="8" /><text x="441" y="50">tested together</text></g>
    <g class="node node--ok"><rect x="571" y="30" width="100" height="40" rx="8" /><text x="621" y="50">merged</text></g>
    <text class="edge-label" x="75" y="124">many repos</text>
    <path class="edge" d="M131 160H179" marker-end="url(#mr-head)" />
    <path class="edge" d="M321 160H359" marker-end="url(#mr-head)" />
    <path class="edge" d="M501 160H539" marker-end="url(#mr-head)" />
    <g class="node node--muted"><rect x="1" y="140" width="130" height="40" rx="8" /><text x="66" y="160">lib repo: v2</text></g>
    <g class="node node--call"><rect x="181" y="140" width="140" height="40" rx="8" /><text x="251" y="160">bump app A</text></g>
    <g class="node node--call"><rect x="361" y="140" width="140" height="40" rx="8" /><text x="431" y="160">bump app B</text></g>
    <g class="node node--muted"><rect x="541" y="140" width="130" height="40" rx="8" /><text x="606" y="160">app C: v1</text></g>
  </svg>
  <figcaption>A monorepo makes the right thing the easy thing; many repos make you manage versions on purpose</figcaption>
</figure>

## Monorepo or many repos

| | Monorepo | Many repos |
|---|---|---|
| **Cross-project change** | one commit, one review, one CI run | one pull request per repository, in an order |
| **Shared code** | always current, one version | versions and upgrade lag; you manage it (see the Dependencies section) |
| **Ownership and access** | needs code owners and fine-grained rules | simple: repo boundary is access boundary |
| **CI cost** | a naive pipeline tests everything; needs change detection and a build system with caching | each pipeline small by default |
| **Tooling** | needs support for size: partial clone, sparse checkout, affected-target builds | standard Git works for years |
| **Independent release** | needs discipline: versioning per package, path-based pipelines | natural |
| **Risk** | a bad commit or a broken main affects everyone | a bad repo affects its users |

Many companies of all sizes use one repository; most open source uses many. A pragmatic middle path: one repo per **team or product** (a service and its client libraries), and dependencies between repos by released version.

## What a monorepo needs to work

A monorepo without tooling becomes slow and chaotic. Plan for these from the start:

- **Build and test only what changed.** The pipeline asks which targets are affected by a diff. A build system with a dependency graph does this (the Build systems section); path filters are a first step: `on: pull_request: paths: ["services/api/**"]` in GitHub Actions.
- **Ownership by path.** A `CODEOWNERS` file maps folders to people or teams, and the platform requires their approval (the Code review section). Add one line per directory, not one per file.
- **Fast checkouts.** Large repositories do not need to fit on every laptop and every runner:

```
git clone --filter=blob:none --sparse <url>   # history, but files on demand
cd repo
git sparse-checkout set services/api libs/common
```

- **A merge queue** (see Green trunk) so many teams can land changes into the same trunk without breaking each other.
- **One dependency policy.** One lockfile, or one set of pinned versions, per language where possible.

> **Note:** a monorepo is about one **source of truth and versioning policy**, not about one deployable. Services in it still build, test, release and roll back on their own.

> **Key idea:** whichever layout you pick, aim for one version of each piece of code at a time. A monorepo gives you that by default if you invest in affected-only builds, code owners and fast checkouts; many repos work if you manage upgrades on purpose.
