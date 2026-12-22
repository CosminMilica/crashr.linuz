---
title: "Choosing a tool"
order: 6
level: build-systems
summary: "Which build tool fits which project, what moving to Bazel really costs, and how to build only what a change affects in CI."
topics: ["Bazel", "Nx", "Gradle", "affected builds"]
takeaways:
  - "Start from the pain, not from what Google uses: pick the smallest change that fixes what hurts."
  - "One language: native tool with a lockfile and cache; JS monorepo: Nx or Turborepo; big polyglot repo: Bazel, Buck2 or Pants."
  - "Bazel gives the strongest guarantees but costs Starlark, BUILD files, rules, IDE friction and a team to own it."
  - "Adopt in steps: one command, pin everything, add a cache, then bring in an artifact tool one component at a time."
  - "Affected-only builds need a correct graph and enough git history, so use `fetch-depth: 0` in CI."
---

## Start from the pain, not the tool

A build tool is a long-term choice: the cost of changing it grows with the codebase. The wrong answer is "what does Google use?". The right question is "what hurts, and what is the smallest change that fixes it?".

| Your situation | A good fit |
|---|---|
| One language, one app or a few libraries | the **native tool** (`go`, `cargo`, `npm`/`pnpm`, `uv`, Maven or Gradle, `dotnet`) with a lockfile and a CI cache |
| JavaScript or TypeScript monorepo, many packages | **Nx** or **Turborepo** on top of the package manager: task graph, caching, "only what changed" |
| JVM, Android or Kotlin projects | **Gradle** (build cache, incremental compilation, a mature plugin ecosystem); Maven if you want a simpler, more fixed model |
| C or C++ | CMake with Ninja, plus `ccache` or `sccache`; Bazel or Buck2 when the codebase is big |
| Several languages in one large repository, builds or tests too slow, need remote execution | **Bazel**, **Buck2** or **Pants** |
| You need a bit-for-bit controlled environment more than speed | **Nix** (hermetic and reproducible by design, with its own learning curve) |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="A decision flow. Start on the left with the question: is the build slow or unreliable? If no, keep the native tool with a lockfile and a CI cache. If yes, ask: is it a JavaScript monorepo? If yes, use Nx or Turborepo for caching and affected builds. If no, ask: many languages in a large repository? If yes, adopt Bazel, Buck2 or Pants. If no, fix what you have: turn on its build cache and declare missing inputs.">
    <defs><marker id="bt6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="105" width="200" height="60" rx="8" /><text x="101" y="135">slow or flaky?</text></g>
    <g class="node node--muted"><rect x="291" y="10" width="468" height="44" rx="8" /><text x="525" y="32">keep native tool + lockfile + CI cache</text></g>
    <g class="node node--proc"><rect x="291" y="105" width="200" height="60" rx="8" /><text x="391" y="135">JS monorepo?</text></g>
    <g class="node node--ok"><rect x="581" y="105" width="178" height="60" rx="8" /><text x="670" y="135">Nx / Turborepo</text></g>
    <g class="node node--proc"><rect x="291" y="206" width="200" height="56" rx="8" /><text x="391" y="234">polyglot, huge?</text></g>
    <g class="node node--ok"><rect x="581" y="206" width="178" height="56" rx="8" /><text x="670" y="234">Bazel/Buck2/Pants</text></g>
    <path class="edge" d="M101 105V32H289" marker-end="url(#bt6-head)" />
    <text class="edge-label" x="130" y="72">no</text>
    <path class="edge" d="M201 135H289" marker-end="url(#bt6-head)" />
    <text class="edge-label" x="245" y="124">yes</text>
    <path class="edge" d="M491 135H579" marker-end="url(#bt6-head)" />
    <text class="edge-label" x="535" y="124">yes</text>
    <path class="edge" d="M391 165V204" marker-end="url(#bt6-head)" />
    <text class="edge-label" x="412" y="190">no</text>
    <g class="node node--muted"><rect x="1" y="206" width="200" height="56" rx="8" /><text x="101" y="234">fix what you have</text></g>
    <path class="edge" d="M289 234H203" marker-end="url(#bt6-head)" />
    <text class="edge-label" x="246" y="223">no</text>
    <path class="edge" d="M491 234H579" marker-end="url(#bt6-head)" />
    <text class="edge-label" x="535" y="223">yes</text>
  </svg>
  <figcaption>Walk down only as far as the pain forces you; "no" at the bottom means fix the tool you have</figcaption>
</figure>

If the last answer is "no", the fix is not a new tool: turn on the build cache of the one you have, declare missing inputs and split the largest targets.

## What moving to Bazel really costs

Bazel gives the strongest guarantees: hermetic, sandboxed, cached, remote-executable, multi-language. The price is also real:

- **Learning curve**: a new language (Starlark), a new model, new error messages.
- **BUILD files** to write and keep correct; generators such as Gazelle (Go, and more) cut most of it.
- **Rules and toolchains** for each language; mainstream ones exist and are maintained by the community, niche ones may not be.
- **IDE and ecosystem friction**: editors and language servers need extra setup to understand targets.
- **Dependency handling** moves into Bazel (Bzlmod, lock files) rather than your language's usual tools.
- **A team that owns it**: someone has to keep the CI cache, the version and the rules healthy.

Adopt it in steps, not in one big bang:

1. Wrap what you have in **one command** and make CI call it (the [first module]({{ site.baseurl }}{% link _cicd/04-01-why-build-tools.md %})).
2. Pin everything: toolchains, dependencies, tool versions (the [hermetic builds]({{ site.baseurl }}{% link _cicd/04-03-hermetic-builds.md %}) module).
3. Add a **local, then remote, cache** to the tool you already use.
4. Only then, if builds are still too slow or too inconsistent, bring in an artifact-based tool, **one component at a time**, while the old build still runs alongside it.

Buck2 is the closest alternative to Bazel (Rust core, Starlark rules, the same remote execution API, and a strong cache story); Pants is the easiest start for Python-heavy repositories. Pick by language support and community, not by a benchmark.

## Build only what changed

In a monorepo, running everything on every pull request does not scale. Every tool above answers "what is affected by this change?", using its dependency graph:

| Tool | Affected-only command |
|---|---|
| Bazel | the cache already skips unchanged work: `bazel test //...`; the third-party `bazel-diff` lists impacted targets between two commits |
| Pants | `pants --changed-since=origin/main test` |
| Nx | `nx affected -t build test` |
| Turborepo | `turbo run test --filter='...[origin/main]'` |
| Gradle | with the build cache, unchanged projects are skipped; some teams add a changed-file check in CI |

For these to be right, the graph must be right: a missing dependency means a missing test. That is why the [targets and dependencies]({{ site.baseurl }}{% link _cicd/04-05-targets-and-dependencies.md %}) module insists on declared, strict dependencies.

> **Note:** "affected" lists are computed from a base commit, so CI needs enough git history to see it (a full or deep clone, not a depth-one clone). Mind this when you tune checkout time.

A sketch for GitHub Actions with a JavaScript monorepo:

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@<full-40-char-commit-sha> # v7.x.y
        with:
          node-version-file: .nvmrc
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo run lint test build --filter='...[origin/main]'
```

The CI at scale section covers splitting, caching and merge queues around this step.

> **Key idea:** choose the lightest tool that removes your actual pain: the native tool with a cache first, a task-graph tool for a JavaScript monorepo, Bazel, Buck2 or Pants for a large polyglot repository; adopt in steps and let CI build only what the change affects.
