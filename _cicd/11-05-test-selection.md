---
title: "Test selection"
order: 5
level: ci-at-scale
summary: "Run only what a change can affect: path filters, affected-target tools, dependency graphs, and how to stay safe while skipping work."
topics: ["path filters", "affected targets", "monorepo", "required checks"]
takeaways:
  - "Test selection runs the smallest set of jobs and tests that can still catch a regression."
  - "Three levels: path filters, affected packages (`nx affected`, `turbo --filter`), a real dependency graph (Bazel)."
  - "A workflow skipped by `paths:` never reports, so a required check waits forever; use a gate job."
  - "Any change to CI files, lockfiles, shared config or base images should select everything."
  - "Select on pull requests, run the full suite on `main`; paths cannot see runtime links like HTTP calls."
---

## The idea

If you change a README, the 40-minute backend suite has nothing to tell you. If you change a shared library, every service that uses it does. **Test selection** is choosing, per change, the smallest set of jobs and tests that can still catch a regression.

Google does this at the top end: its build system knows the dependency graph of the whole monorepo, so for any change the continuous build can compute which test targets are downstream and run only those. Outside Google you have three levels of the same idea.

| Level | Mechanism | Precision | Effort |
|---|---|---|---|
| 1. Path filters | "if files under `api/` changed, run the API jobs" | coarse | minutes |
| 2. Affected packages | the tool reads the package graph: `nx affected`, Turborepo `--filter`, Gradle and Maven with project graphs | good | one tool |
| 3. Affected targets | a hermetic build system with a real graph: Bazel `rdeps` queries, Pants `--changed-since`, Buck2 | exact | the whole build is in the tool |

Level 3 needs a build system that declares every dependency; the Build systems section explains why. Levels 1 and 2 work with what you have.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="A change touches files. A step lists the changed files against the base branch. A mapping from files to jobs, either path rules or a dependency graph, selects jobs. Selected jobs run, the others are marked skipped. A change to shared configuration, such as the CI file or a root lockfile, selects everything. A gate job at the end treats skipped as fine and failed as failure.">
    <defs><marker id="ts-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="90" width="150" height="50" rx="8" /><text x="80" y="115">changed files</text></g>
    <g class="node node--call"><rect x="215" y="90" width="150" height="50" rx="8" /><text x="290" y="115">map to jobs</text></g>
    <g class="node node--ok"><rect x="440" y="30" width="130" height="50" rx="8" /><text x="505" y="55">run these</text></g>
    <g class="node node--muted"><rect x="440" y="150" width="130" height="50" rx="8" /><text x="505" y="175">skip rest</text></g>
    <g class="node node--ok"><rect x="630" y="90" width="105" height="50" rx="8" /><text x="682" y="115">gate</text></g>
    <path class="edge" d="M155 115H215" marker-end="url(#ts-head)" />
    <path class="edge" d="M365 115H400V55H440" marker-end="url(#ts-head)" />
    <path class="edge" d="M365 115H400V175H440" marker-end="url(#ts-head)" />
    <path class="edge" d="M570 55H600V105H630" marker-end="url(#ts-head)" />
    <path class="edge" d="M570 175H600V125H630" marker-end="url(#ts-head)" />
    <text class="edge-label" x="290" y="170">CI file or root</text>
    <text class="edge-label" x="290" y="190">lockfile: all</text>
  </svg>
  <figcaption>Selection shrinks the work; the gate still gives one verdict</figcaption>
</figure>

## Level 1: path filters in GitHub Actions

The built-in way is `paths:` on the trigger:

```
on:
  pull_request:
    paths: ["api/**", "libs/**", ".github/workflows/ci.yml"]
```

It is simple but has a sharp edge. If the **whole workflow** is skipped because no path matched, its jobs never report. A branch protection rule that requires one of those checks then waits forever on "expected, waiting for status". The fix is a small job at the start that decides, and an aggregate gate that always runs (the same pattern as the shard gate):

```
{% raw %}jobs:
  changes:
    runs-on: ubuntu-latest
    permissions: { contents: read, pull-requests: read }
    outputs:
      api: ${{ steps.f.outputs.api }}
      web: ${{ steps.f.outputs.web }}
    steps:
      - uses: actions/checkout@v7
      - uses: dorny/paths-filter@v4
        id: f
        with:
          filters: |
            api:
              - 'api/**'
              - 'libs/**'
              - '.github/workflows/**'
            web:
              - 'web/**'
              - 'libs/**'
              - '.github/workflows/**'

  api-tests:
    needs: changes
    if: needs.changes.outputs.api == 'true'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: make -C api test

  web-tests:
    needs: changes
    if: needs.changes.outputs.web == 'true'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: make -C web test

  gate:
    needs: [changes, api-tests, web-tests]
    if: always()
    runs-on: ubuntu-latest
    steps:
      - run: |
          for r in "${{ needs.api-tests.result }}" "${{ needs.web-tests.result }}"; do
            [ "$r" = success ] || [ "$r" = skipped ] || exit 1
          done{% endraw %}
```

Only `gate` is a required check. Skipped is accepted, failed and cancelled are not. Pin `dorny/paths-filter` by SHA like any third-party action (see the Securing pipelines section), or replace it with a `git diff --name-only origin/main...HEAD` step in a script.

In GitLab CI the same idea is built in as `rules:changes`:

```
api-tests:
  script: [make -C api test]
  rules:
    - changes:
        paths: ["api/**/*", "libs/**/*"]
        compare_to: refs/heads/main
```

Without `compare_to`, GitLab compares to the previous commit on branch pipelines, which surprises people on long branches.

## Level 2: affected packages

JavaScript and polyglot monorepos use a task runner that knows the package graph and the task graph:

```
# only packages changed since main, plus everything that depends on them
npx nx affected -t lint test build --base=origin/main
npx turbo run test --filter='...[origin/main]'
```

The `...` and "affected" both mean: the changed package **and its dependents**. This is the part path filters cannot do. In Actions you must fetch enough history (`fetch-depth: 0`, or a fetch of the base branch) for the diff to work. Add the remote build cache from the Caching module and unchanged packages cost nothing at all.

## Level 3: dependency-graph selection

With Bazel, a query asks the graph directly: which test targets depend on the files in this diff? The result is exact because every dependency is declared, and the same graph is the basis for caching and remote execution. If you are at this level, the pipeline is a thin script that calls the build tool.

## Staying safe while skipping

Skipping is an optimisation that can hide a bug, so it needs guard rails.

| Risk | Guard rail |
|---|---|
| A change to shared config affects everything | any change to CI files, root lockfile, shared tooling config or base images selects **all** jobs |
| An undeclared dependency (a service calls another by HTTP, shared database schema) | cover these with the post-submit full run, not with selection |
| The filter drifts from the repo layout | one test that fails when a top-level directory is not mapped by any filter |
| Selection is wrong and nobody notices | run the **full suite** on `main` after every merge, or at least nightly, and alert on failure |
| Required check never reports | gate job with `if: always()`, count skipped as success |

A dependable default: **select on pull requests, run everything on `main`**. The pull request gets fast feedback; the main branch catches whatever selection missed, and culprit finding (next module) finds the change.

> **Note:** selection that is based on file paths knows nothing about runtime links between services. If service A calls service B over HTTP, a change to B will not select A's tests. Contract tests (the Larger tests section) cover that link.

> **Key idea:** run only the jobs and tests a change can affect, using path filters, affected-package tools or a real dependency graph, but always select everything when shared config changes, always report through one gate job, and run the full suite on the main branch.
