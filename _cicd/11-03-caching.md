---
title: "Caching"
order: 3
level: ci-at-scale
summary: "Reuse downloads and build output between runs: cache keys, restore keys, Docker layer cache, GitLab cache, and the traps."
topics: ["actions/cache", "cache key", "BuildKit", "cache poisoning"]
takeaways:
  - "Key a cache on its inputs: OS, tool version and lockfile hash; a key that never changes serves stale files."
  - "`restore-keys` give a prefix fallback, so a changed lockfile starts from last time's cache."
  - "Caches are immutable and branch-scoped: pull requests read their own branch and the base branch."
  - "GitHub gives 10 GB per repo; oldest entries are evicted, and a huge cache can cost more than it saves."
  - "Cache poisoning: untrusted PR runs must not write caches that release or deploy jobs restore."
---

## What to cache

A CI job starts from a clean machine. That is good for correctness and bad for speed: every run downloads the same packages and recompiles the same code. A **cache** keeps selected directories between runs.

| Cache this | Where it lives | Gain |
|---|---|---|
| Package downloads | `~/.npm`, `~/.cache/pip`, `~/.m2`, `~/.gradle/caches`, Go module cache | big, safe |
| Compiler and tool caches | Go build cache, `ccache`, Rust `target/` (with care) | big, needs a good key |
| Docker image layers | BuildKit cache | big for image builds |
| Remote build cache | Bazel, Gradle, Nx, Turborepo servers | biggest, see the Build systems section |
| Test fixtures and downloaded browsers | Playwright browsers, large test data | medium |

Do **not** cache what you cannot rebuild from its inputs, and be careful with caching `node_modules` directly: caching the package manager's download cache and running `npm ci` is slower by seconds but cannot leave stale files behind.

## How a cache works

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 260" role="img" aria-label="Cache lookup in a CI job. The job computes a key from the runner OS and a hash of the lockfile. If a cache with exactly that key exists, it is restored and the install step is quick. If not, the job looks for the newest cache whose key starts with a restore-key prefix, restores it as a partial hit and installs only the difference. If nothing matches, the install is a full download. At the end of a successful job the cache is saved under the exact key if that key did not exist.">
    <defs><marker id="ca-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="105" width="150" height="50" rx="8" /><text x="80" y="130">compute key</text></g>
    <g class="node node--ok"><rect x="260" y="15" width="200" height="50" rx="8" /><text x="360" y="40">exact hit</text></g>
    <g class="node node--call"><rect x="260" y="105" width="200" height="50" rx="8" /><text x="360" y="130">prefix hit</text></g>
    <g class="node node--muted"><rect x="260" y="195" width="200" height="50" rx="8" /><text x="360" y="220">miss</text></g>
    <g class="node node--proc"><rect x="595" y="105" width="140" height="50" rx="8" /><text x="665" y="130">install, save</text></g>
    <path class="edge" d="M155 130H190V40H260" marker-end="url(#ca-head)" />
    <path class="edge" d="M155 130H260" marker-end="url(#ca-head)" />
    <path class="edge" d="M155 130H190V220H260" marker-end="url(#ca-head)" />
    <path class="edge" d="M460 40H550V115H595" marker-end="url(#ca-head)" />
    <path class="edge" d="M460 130H595" marker-end="url(#ca-head)" />
    <path class="edge" d="M460 220H550V145H595" marker-end="url(#ca-head)" />
    <text class="edge-label" x="520" y="28">nothing to do</text>
    <text class="edge-label" x="503" y="122">small diff</text>
    <text class="edge-label" x="520" y="256">full download</text>
  </svg>
  <figcaption>The key decides what you get: exact reuse, a starting point, or nothing</figcaption>
</figure>

Three rules make a cache correct:

1. **Key on the inputs.** The key should change exactly when the cached content should change: the OS, the tool version and the hash of the lockfile. A key that never changes serves stale files forever.
2. **Use restore keys as a fallback.** When the lockfile changed, a prefix match gives you last time's cache as a starting point, and the install fetches only the difference.
3. **Save only from trusted, successful runs.** By default Actions saves at the end of a job that succeeded, and never overwrites an existing key. A cache is *immutable*: to change it, change the key.

## Caching in GitHub Actions

Most `setup-*` actions have a built-in cache. That is the easy path and enough for most projects.

```
{% raw %}- uses: actions/setup-node@v7
  with:
    node-version: 22
    cache: npm            # caches ~/.npm, keyed on package-lock.json
- run: npm ci{% endraw %}
```

For anything else use `actions/cache` with an explicit key:

```
{% raw %}- uses: actions/cache@v6
  with:
    path: |
      ~/.cache/go-build
      ~/go/pkg/mod
    key: go-${{ runner.os }}-${{ hashFiles('**/go.sum') }}
    restore-keys: |
      go-${{ runner.os }}-{% endraw %}
```

To separate "restore" from "save" (for example to save from `main` only), use the two halves, `actions/cache/restore` and `actions/cache/save`.

Facts to know about the GitHub-hosted cache:

- A repository gets a limited amount of cache storage (10 GB by default). When it is full, the oldest entries are evicted, and entries not used for seven days are removed. A huge cache that evicts a useful one is a net loss.
- Caches are **scoped to the branch**. A run can read the cache of its own branch and of the base branch (for pull requests, the target branch), but not of sibling branches. So the first run on a new branch usually restores from `main`: keep a fresh cache on `main` (a push build on `main` does this).
- Cache restore and save are network transfers. A cache that is bigger than what it saves in download time makes the job slower. Measure once.

## Docker layer cache

Image builds are the slowest part for many teams. A fresh runner has no layers, so BuildKit needs an external cache. With the Docker actions, the GitHub cache backend is one line:

```
{% raw %}- uses: docker/setup-buildx-action@v4
- uses: docker/build-push-action@v7
  with:
    context: .
    push: false
    tags: app:ci
    cache-from: type=gha
    cache-to: type=gha,mode=max{% endraw %}
```

`mode=max` caches the intermediate layers of a multi-stage build too, not only the final image. The other common backend is a registry (`type=registry,ref=...`), which also works across CI systems and is not subject to the repository's cache quota. Order your `Dockerfile` so that rarely changing lines (install dependencies from the lockfile) come before often changing ones (copy the source). The Containers in CI section covers this in depth.

## GitLab CI cache

GitLab separates **cache** (speed, may be missing) from **artifacts** (results passed between jobs, must be there).

```
default:
  cache:
    key:
      files: [package-lock.json]
    paths: [.npm/]
    policy: pull-push

install:
  script:
    - npm ci --cache .npm --prefer-offline

test:
  cache:
    key:
      files: [package-lock.json]
    paths: [.npm/]
    policy: pull           # read only
  script: [npm ci --cache .npm --prefer-offline, npm test]
```

`key: files:` hashes the listed files, like `hashFiles` above. The cache lives on the runner side: with several runners you need a shared cache in object storage, or each runner keeps its own copy and hits less often.

## Traps

| Trap | What happens | Do this |
|---|---|---|
| Key too coarse | stale dependencies, strange "works on rerun" bugs | include lockfile hash and tool version |
| Key too fine | never hits, you pay for save and get nothing | drop timestamps and run ids from keys |
| Caching build output without the inputs in the key | an old binary is tested | prefer a build tool with a real build cache |
| Cache **poisoning** | a job running untrusted code writes a cache that a privileged job restores later | untrusted pull request runs must not feed caches that release or deploy jobs read; do not restore a cache in a job that holds publish credentials unless you trust who could write it |
| Secrets in cached paths | tokens in `~/.npmrc` or Docker config end up in the cache | cache only the download directories |
| Cache hides a broken lockfile | CI is green because of a cache | run one clean build (no cache) on a schedule |

> **Note:** the cache backend of GitHub Actions was replaced in early 2025 and old versions of `actions/cache` and of the Docker cache integration stopped working on the old service. Keep the actions on current major versions and the problem does not reach you.

> **Key idea:** cache the downloads and layers that you can rebuild from a key made of their inputs (OS, tool version, lockfile hash), keep restore-key fallbacks, watch the size limit, and never let untrusted runs write caches that trusted jobs read.
