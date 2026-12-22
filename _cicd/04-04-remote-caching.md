---
title: "Remote caching"
order: 4
level: build-systems
summary: "Share build results between laptops and CI with a cache keyed by inputs, then spread the work itself with remote execution; how to wire it into CI safely."
topics: ["remote cache", "remote execution", "cache key", "CI"]
takeaways:
  - "Hash a hermetic action's inputs into a key, store the output, and anyone needing that key downloads it instead of building."
  - "Three levels: local cache, shared remote cache, and remote execution on a worker pool."
  - "In CI put settings under a named config such as `build:ci` in `.bazelrc`; a cached test prints `(cached) PASSED`."
  - "Only trusted branches should write to the cache; pull requests read only, with `--noremote_upload_local_results`."
  - "A target that always misses has an undeclared input; measure hit rate, and the build must still work with no cache."
---

## Build once, reuse everywhere

If a build is hermetic, a target's output is fully decided by its inputs. So you can hash the inputs, and the hash becomes a **key**: "this compile, of these sources, with this compiler and these flags". Store the output under that key. The next time anyone, anywhere, needs the same key, skip the work and download the result.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="Three builders on the left: a laptop, a laptop and a CI runner. Each has an arrow to a shared cache in the middle labelled hit means download, miss means build and upload. Below the cache, a second row shows an optional pool of remote workers that receives actions from the builders and writes results to the same cache.">
    <defs><marker id="bt4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="190" height="40" rx="8" /><text x="96" y="30">laptop A</text></g>
    <g class="node node--proc"><rect x="1" y="70" width="190" height="40" rx="8" /><text x="96" y="90">laptop B</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="190" height="40" rx="8" /><text x="96" y="150">CI runner</text></g>
    <g class="node node--ok"><rect x="331" y="50" width="200" height="80" rx="8" /><text x="431" y="90">shared cache</text></g>
    <g class="node node--call"><rect x="581" y="150" width="178" height="60" rx="8" /><text x="670" y="180">worker pool</text></g>
    <path class="edge" d="M191 30H261V70H329" marker-end="url(#bt4-head)" />
    <path class="edge" d="M191 90H329" marker-end="url(#bt4-head)" />
    <path class="edge" d="M191 150H261V110H329" marker-end="url(#bt4-head)" />
    <path class="edge" d="M531 100H670V148" marker-end="url(#bt4-head)" />
    <text class="edge-label" x="610" y="88">miss: run remotely</text>
    <text class="edge-label" x="431" y="170">hit: download</text>
    <text class="edge-label" x="431" y="190">miss: build, upload</text>
  </svg>
  <figcaption>The cache answers "have we built this exact thing?"; remote execution adds workers for the misses</figcaption>
</figure>

Three levels, each needing more from your build:

| Level | What it does | What it needs |
|---|---|---|
| **Local cache** | reuse results on one machine (Bazel `--disk_cache=PATH`, Gradle's local build cache, `.turbo`, Nx local cache) | declared inputs and outputs |
| **Remote cache** | share results between all machines | the above, and builds that are really **hermetic** |
| **Remote execution** | run the build actions themselves on a pool of workers | fully self-contained actions, a clean worker image |

A remote cache only pays if downloading is faster than building. Far from the cache, or for tiny outputs, it may not be. Measure; do not assume.

## The tools

| Tool | Local and remote cache | Remote execution |
|---|---|---|
| **Bazel** | yes, built in; speaks the open **Remote Execution API** (gRPC) | yes |
| **Buck2** | yes; also uses the same API | yes |
| **Pants** | yes (local and remote) | yes, via the same API |
| **Gradle** | yes, build cache (local and HTTP remote); Gradle's commercial Develocity adds a managed cache and build insight | no |
| **Nx** | local cache, plus Nx Cloud or a self-hosted cache | distributed task execution (Nx Cloud) |
| **Turborepo** | local cache, plus a remote cache (Vercel or a self-hosted server speaking its API) | no |
| **ccache, sccache** | compiler-level cache for C/C++ (sccache also Rust), local or shared storage | no |

Cache servers for the Remote Execution API include `bazel-remote`, Buildbarn, Buildfarm and NativeLink; BuildBuddy and EngFlow are hosted or self-hosted services. Many teams start with a bucket-backed cache server and add remote execution only when the cache is no longer enough.

Docker builds have their own layer cache; the Containers in CI section covers it. Go, Cargo and similar tools keep local caches too, which a CI job can restore from its own cache store.

## Bazel in CI

Put the settings in `.bazelrc` so humans and CI share them, and keep CI-only settings under a named config:

```
# .bazelrc
build:ci --remote_cache=grpcs://cache.example.com
build:ci --remote_download_minimal
build:ci --keep_going
test  --test_output=errors
```

A GitHub Actions job. Pin each action to its full commit SHA in a real repository.

```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with: { persist-credentials: false }
      - uses: bazel-contrib/setup-bazel@<full-40-char-commit-sha>   # 0.x.y
        with:
          bazelisk-cache: true
          repository-cache: true
      - name: Build and test
        run: bazel test --config=ci //...
```

`bazel test //...` is the whole pipeline step. The test cache does the "run only what is affected" work for you: a test whose inputs did not change prints `(cached) PASSED` and does not run.

> **Note:** `remote_download_minimal` skips downloading intermediate outputs that nothing on the CI machine needs. It makes CI faster; if a later step needs a file, ask for it explicitly, or drop the flag.

## Keep the cache trustworthy

A shared cache is also a shared trust boundary. Whoever can **write** to it decides what everyone else gets.

| Risk | What to do |
|---|---|
| A pull request from a fork writes a bad result under a key that main later reads | let CI on **trusted branches only** write; pull requests read only (`--noremote_upload_local_results`) |
| A non-hermetic action stores a result that depends on the machine | keep the sandbox on; if a result differs between clean machines, fix the rule, do not clear the cache and hope |
| The cache holds secrets from build outputs | outputs are not secrets stores; keep secrets out of actions |
| The cache credentials leak | give each environment its own scoped, rotated token; never print the header in logs |
| Everything is slow on one bad day | a cache is an optimisation: the build must still work with `--remote_cache=` empty (just slowly) |

The Pipeline threats and Securing pipelines sections cover pipeline attacks in general; the cache is one more input to protect.

## What to measure

- **Cache hit rate** per branch, and which targets miss most. A target that always misses has an undeclared input, or a fresh timestamp inside.
- **Build time**, split between waiting for the cache and building.
- **Time to feedback** for a pull request: a reasonable goal is minutes, as the CI at scale section discusses.

> **Key idea:** a hermetic build can hash its inputs and reuse any result already built by anyone; share the cache between laptops and CI, let only trusted branches write to it, and add remote execution only when caching alone is not enough.
