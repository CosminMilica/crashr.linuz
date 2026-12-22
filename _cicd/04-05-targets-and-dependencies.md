---
title: "Targets & deps"
order: 5
level: build-systems
summary: "How to cut a codebase into build targets: small modules, the 1:1:1 rule, visibility, strict dependencies and one version of everything."
topics: ["fine-grained targets", "visibility", "one-version rule", "monorepo"]
takeaways:
  - "Small targets mean fewer rebuilds, more parallelism and only the affected tests, at the cost of more BUILD maintenance."
  - "Rule of thumb: one directory, one package, one target."
  - "Keep visibility as narrow as possible, so you know exactly who uses a target before you refactor it."
  - "Strict deps: a target uses only what it lists in its own `deps`, and a tool such as Gazelle can maintain them."
  - "Pin external versions and keep one version of each library; watch for a `common` target everything depends on."
---

## How big should a target be?

In an artifact-based tool, the codebase is split into **targets**: library, binary, test. A target is the smallest unit the tool can build, cache, skip or send to another machine. So the size of your targets decides how much of the tool's power you can use.

| | One huge target | Many small targets |
|---|---|---|
| A one-line change rebuilds | everything | the target and what depends on it |
| Parallel and remote builds | nothing to split | many independent pieces |
| Cache hits | rare | frequent |
| Tests to run after a change | all of them | only those that depend on the change |
| Cost | almost no BUILD maintenance | more BUILD files and `deps` lines to keep right |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 294" role="img" aria-label="Two panels. Left, coarse: one amber box named all code, which a changed file forces to rebuild entirely. Right, fine: a graph of five small targets: util at the bottom feeds db and net, db feeds api, and api and net feed web. A change in db is marked; only db, api and web are amber and need rebuilding, while util and net stay teal and are reused from the cache.">
    <defs><marker id="bt5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="20">one big target</text>
    <text class="edge-label" x="560" y="20">small targets</text>
    <g class="node node--call"><rect x="1" y="50" width="260" height="130" rx="8" /><text x="131" y="115">all code: rebuild</text></g>
    <g class="node node--ok"><rect x="361" y="190" width="120" height="40" rx="8" /><text x="421" y="210">util</text></g>
    <g class="node node--ok"><rect x="561" y="120" width="120" height="40" rx="8" /><text x="621" y="140">net</text></g>
    <g class="node node--call"><rect x="361" y="120" width="120" height="40" rx="8" /><text x="421" y="140">db</text></g>
    <g class="node node--call"><rect x="361" y="50" width="120" height="40" rx="8" /><text x="421" y="70">api</text></g>
    <g class="node node--call"><rect x="561" y="50" width="120" height="40" rx="8" /><text x="621" y="70">web</text></g>
    <path class="edge" d="M421 190V162" marker-end="url(#bt5-head)" />
    <path class="edge" d="M481 210H621V162" marker-end="url(#bt5-head)" />
    <path class="edge" d="M421 120V92" marker-end="url(#bt5-head)" />
    <path class="edge" d="M621 120V92" marker-end="url(#bt5-head)" />
    <path class="edge" d="M481 70H559" marker-end="url(#bt5-head)" />
    <text class="edge-label" x="130" y="215">one change touches all</text>
    <text class="edge-label" x="560" y="262">change in db: amber rebuilds</text>
    <text class="edge-label" x="560" y="282">teal is reused from cache</text>
  </svg>
  <figcaption>Smaller targets keep a change local: only the changed target and the ones above it rebuild</figcaption>
</figure>

The trade-off is real, so the practice is a middle path with a lean towards small. Google's experience is that fine-grained targets pay off more and more as the repository and the number of tests grow.

## The 1:1:1 rule

For languages with a natural unit of packaging (a Java package, a Go package, a Python package), the rule of thumb is **one directory, one package, one target**:

```
shop/
  payments/
    BUILD.bazel          # one target for the payments package
    charge.go
    refund.go
    charge_test.go       # one test target next to it
  inventory/
    BUILD.bazel          # one target for inventory
    stock.go
```

It makes the structure predictable: the path tells you the label (`//payments`), a tool can generate the BUILD file from the imports, and a reviewer can see in one place what a package depends on. Languages without such a unit (C++ with headers, TypeScript barrels) need a judgement, but the aim is the same: a small target with a clear public surface.

> **Note:** do not split below what you can keep right. If two files always change together and are never used apart, they belong in one target.

## Visibility: who may depend on me

Every target has a **visibility**: the list of targets allowed to depend on it. It is the build-system version of `private` and `public`.

```python
go_library(
    name = "ledger",
    srcs = ["ledger.go"],
    importpath = "example.com/shop/payments/ledger",
    visibility = ["//payments:__subpackages__"],   # internal to payments
)

go_library(
    name = "api",
    srcs = ["api.go"],
    deps = [":ledger"],
    visibility = ["//visibility:public"],          # the supported surface
)
```

Defaults and habits:

- keep visibility **as narrow as possible**; make a target public only when it is a real shared library;
- if another team must coordinate with you first, list their packages explicitly;
- internal helpers are visible only to their own directory or team tree.

Narrow visibility is what lets you refactor: you know exactly who uses a target, so you can change it without breaking strangers.

## Declare every direct dependency

Suppose `app` depends on `lib`, which depends on `util`. May `app` import something from `util` directly? Technically yes, because `util` ends up in the link. But if `lib` later stops depending on `util`, `app` breaks for a reason that has nothing to do with `app`.

The cure is **strict dependencies**: a target may use only what it lists in its own `deps`, and the tool reports a missing one as an error (and often tells you the line to add). Bazel's Java rules have strict mode, Go forces explicit imports, and for JavaScript you can use lint rules that flag imports missing from `package.json` (such as `import/no-extraneous-dependencies`). It makes buildfiles longer, but tools such as Gazelle update them for you.

| Practice | Why |
|---|---|
| List every direct dependency | `deps` is then a true record of what a target uses |
| Remove dependencies you no longer use | fewer rebuilds, fewer tests triggered |
| Let a tool maintain `deps` | people forget; tools do not |
| Check the graph in CI | `bazel query`, `nx graph`, `turbo` boundaries and lint rules can reject forbidden edges or cycles |

## Internal and external dependencies

**Internal** dependencies are built from source in the same repository, so there is no version to choose: you always build against the commit you checked out. **External** ones are downloaded as prebuilt artifacts and do have versions.

Rules that keep external dependencies sane:

1. **Pin versions explicitly** in a file under version control. Do not ask for "latest" or a loose range in a project of any size: you lose control of when a change reaches you, and an old commit can no longer be built.
2. **One version of each library** across the whole repository, if you can (the **one-version rule**). Two versions of the same library are the source of diamond dependency problems: `A` needs `lib` v1, `B` was just changed to need `lib` v2, and `A` breaks without anyone touching it. With one version, upgrading is a single change that must pass every test, instead of a surprise.
3. **Do not accept transitive downloads blindly.** Maven and Gradle resolve the dependencies of your dependencies and may bring several versions. Bazel's rule sets require an explicit, pinned list (a lock file, for example generated from your Maven or Go dependencies), so everything that enters the build is visible in a diff.
4. **Upgrade deliberately**: a bot such as Renovate or Dependabot opens a pull request, CI proves it, a human merges. The Dependencies section covers this.

> **Note:** a monorepo makes "one version" cheap to keep, because one commit can change a library and all its users. With many repositories you need a platform team, shared constraints files or a bot to keep versions aligned.

## Check the structure

A few commands tell you whether the shape of your build is healthy (Bazel names; other tools have equivalents):

```
bazel query 'deps(//app:main)'         # everything main needs
bazel query 'rdeps(//..., //payments)' # everything that would rebuild if payments changes
bazel query 'somepath(//web, //db)'    # why does web depend on db?
```

Look for three smells: a target with hundreds of dependencies, a "util" or "common" target that everything depends on (any change rebuilds the world), and public visibility that was set only to make an error go away.

> **Key idea:** cut the code into small targets with narrow visibility, list every direct dependency, and keep one pinned version of each external library; then a change touches only what it should and the tool can skip the rest.
