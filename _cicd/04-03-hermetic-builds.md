---
title: "Hermetic builds"
order: 3
level: build-systems
summary: "A build that sees only what it declares: tools as dependencies, sandboxed actions, pinned and hashed external inputs, and how that differs from reproducible."
topics: ["hermetic", "sandbox", "Bzlmod", "lockfile"]
takeaways:
  - "A hermetic build depends only on declared inputs: sources, dependencies, tools and flags, nothing from the machine."
  - "Leaks to hunt: tools from `PATH`, environment variables, undeclared files, network at build time, clocks and absolute paths."
  - "A sandbox turns an undeclared file read into a clear error; turning it off just hides a future bug."
  - "Pin every external input to a version and a hash in the repo, and commit the lockfile such as `MODULE.bazel.lock`."
  - "Hermetic means only declared inputs; reproducible means bit-identical output, a stricter step."
---

## Hermetic means sealed

A build is **hermetic** when its result depends only on inputs you declared: the sources, the dependencies, the tools and the flags. It does not depend on what else is installed on the machine, on the clock, on the network or on the user's environment.

Why it matters for CI:

- a failure on CI can be **reproduced** on a laptop, because both see the same inputs;
- a cached result can be **trusted**, because the same inputs always mean the same output (the next module relies on this);
- work can be sent to **another machine** and give the same answer;
- an old commit can be rebuilt a year later.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>sources</code><small>checked in</small></span>
    <span class="part part--2"><code>dependencies</code><small>pinned + hashed</small></span>
    <span class="part part--3"><code>tools</code><small>compilers</small></span>
    <span class="part part--4"><code>flags</code><small>platform</small></span>
    <span class="part part--plain"><code>=</code><small>same</small></span>
    <span class="part part--plain"><code>output</code><small>anywhere</small></span>
  </div>
  <figcaption>A hermetic build is a function of four declared inputs and nothing else</figcaption>
</figure>

## The usual leaks

Most "it works on my machine" bugs are an input nobody declared:

| Leak | Example | Fix |
|---|---|---|
| **Tools from the machine** | `gcc`, `node`, `protoc` from `PATH`, in any version | the build downloads a pinned tool or toolchain; a toolchain also picks the right tool per OS and CPU |
| **Environment variables** | `HOME`, `JAVA_HOME`, locale, `CI=true` | the tool starts actions with a clean, minimal environment |
| **Undeclared files** | a header or config read by chance from `/usr/include` or from a sibling directory | a **sandbox** shows an action only its declared inputs |
| **Network at build time** | a `curl` piped into a shell, a `latest` base image, `npm install` without a lockfile | fetch only declared artifacts, each with a hash; no network in normal actions |
| **Clock and randomness** | a build timestamp in the binary, random ordering of files | fixed timestamps, sorted inputs, a seed |
| **Absolute paths** | the workspace path ends up inside the output | build in a fixed or mapped directory |

Bazel treats tools as dependencies of each target, selects a **toolchain** per platform, and runs actions in a **sandbox** by default on Linux and macOS. Gradle, Nx and Turborepo do not sandbox: they trust you to declare inputs and outputs correctly.

> **Note:** a sandbox turns "you read a file you did not declare" into a clear build error, which is exactly what you want. Turning it off to make an error go away hides a future bug.

## Pin and hash the outside world

Your own code is easy. The hard part is **external dependencies** (libraries, tools, rule sets). A build that downloads "whatever is current" is not a function of anything. The rule from the Google book is simple: **every external input is pinned to an explicit version and recorded with a cryptographic hash in the repository.** Updating one is a normal commit that someone reviews.

In Bazel today this is done with **Bzlmod**, the module system. A file `MODULE.bazel` at the repository root lists your dependencies:

```python
# MODULE.bazel
module(name = "shop", version = "0.1.0")

# one exact version each, resolved from the Bazel Central Registry
bazel_dep(name = "rules_cc", version = "<pinned version>")
bazel_dep(name = "googletest", version = "<pinned version>")
```

- Each `bazel_dep` names one module and **one version**. Bazel reads the dependency lists of the modules themselves and selects one version of each module for the whole build: the highest version that anything asked for (minimal version selection).
- The result is recorded in `MODULE.bazel.lock`, which you commit. It holds the resolved graph and the hashes, so the next build on any machine resolves the same way.
- Modules come from a **registry**, by default the Bazel Central Registry. A company can add its own registry or a mirror.
- `bazel mod graph` prints the resolved dependency tree.
- The Bazel version itself is pinned too: a `.bazelversion` file, honoured by **Bazelisk**, the launcher most people install under the name `bazel`.

> **Note:** older Bazel projects use a `WORKSPACE` file with `http_archive` rules and a `sha256` for each archive. That is the legacy system: Bazel 7 turned Bzlmod on by default and Bazel 8 turned `WORKSPACE` off by default. You will still read it in old repositories, and the idea behind it is the same: version plus hash.

The same pattern exists in every ecosystem; only the file names change:

| Ecosystem | Pin the version | Record the hash |
|---|---|---|
| Bazel | `MODULE.bazel` | `MODULE.bazel.lock` |
| JavaScript | `package.json` | `pnpm-lock.yaml`, `package-lock.json` or `yarn.lock`; install with `npm ci` or `pnpm install --frozen-lockfile` |
| Python | `pyproject.toml` | a lock file from `uv lock`, or `pip-compile --generate-hashes` |
| Go | `go.mod` | `go.sum` (and the public checksum database) |
| Rust | `Cargo.toml` | `Cargo.lock` (commit it for applications) |
| Gradle | `build.gradle.kts` | dependency locking, and `gradle/verification-metadata.xml` for checksums |

The Dependencies section covers versions and lockfiles in depth.

## Availability and security of outside sources

Pinned and hashed still means "the other server must be up". If Maven Central, npm or a release host is down, your CI is down. A compromised mirror cannot slip a changed file past a hash, but a missing file stops the build. Two fixes, from cheap to strict:

1. **Mirror** the artifacts you use into a registry or proxy you control (Artifactory, Nexus, a cloud registry), and let CI read only from it.
2. **Vendor** them: check the dependencies into the repository (Go `vendor/`, Bazel `bazel vendor`). Bigger repository, no outside dependency at all.

Bazel also keeps a local **repository cache** keyed by hash, so a download that happened once is not repeated.

## Hermetic is not the same as reproducible

| | Hermetic | Reproducible |
|---|---|---|
| Question | does the build use only declared inputs? | do two builds of the same inputs give **bit-identical** output? |
| Fails because of | undeclared tools, files, network | timestamps, file order, paths, random IDs inside the output |
| You need it for | caching, remote execution, "works here, works there" | checking that a binary really comes from a given source |

You can be hermetic and still produce a different archive each time (a build date inside a jar). A reproducible build lets a third party rebuild and compare hashes, which is the basis of build **provenance**; the [SLSA and provenance]({{ site.baseurl }}{% link _ctr/12-02-slsa-provenance.md %}) module of the container course shows how that is used. The reproducible-builds project documents the common sources of difference, such as the `SOURCE_DATE_EPOCH` variable for timestamps.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="A sandboxed action box in the middle. Three declared inputs enter it from the left with arrows: sources, pinned compiler, dependency with sha256. One output arrow leaves to the right toward a cache. Below the box three undeclared sources are shown in amber with lines that stop short of the box: PATH, home dir and network. A label says they are blocked.">
    <defs><marker id="bt3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="10" width="200" height="36" rx="8" /><text x="101" y="28">sources</text></g>
    <g class="node node--ok"><rect x="1" y="60" width="200" height="36" rx="8" /><text x="101" y="78">pinned compiler</text></g>
    <g class="node node--ok"><rect x="1" y="110" width="200" height="36" rx="8" /><text x="101" y="128">dep + sha256</text></g>
    <g class="node node--proc"><rect x="261" y="30" width="300" height="100" rx="8" /><text x="411" y="80">sandboxed action</text></g>
    <g class="node node--muted"><rect x="621" y="52" width="138" height="56" rx="8" /><text x="690" y="80">cache</text></g>
    <path class="edge" d="M201 28H231V55H259" marker-end="url(#bt3-head)" />
    <path class="edge" d="M201 78H259" marker-end="url(#bt3-head)" />
    <path class="edge" d="M201 128H231V105H259" marker-end="url(#bt3-head)" />
    <path class="edge" d="M561 80H619" marker-end="url(#bt3-head)" />
    <text class="edge-label" x="591" y="68">output</text>
    <g class="node node--call"><rect x="261" y="196" width="100" height="36" rx="8" /><text x="311" y="214">$PATH</text></g>
    <g class="node node--call"><rect x="371" y="196" width="100" height="36" rx="8" /><text x="421" y="214">home dir</text></g>
    <g class="node node--call"><rect x="481" y="196" width="100" height="36" rx="8" /><text x="531" y="214">network</text></g>
    <path class="edge" d="M311 194V160" />
    <path class="edge" d="M421 194V160" />
    <path class="edge" d="M531 194V160" />
    <text class="edge-label" x="660" y="214">all blocked</text>
    <text class="edge-label" x="110" y="214">undeclared inputs</text>
  </svg>
  <figcaption>Declared inputs go in; anything undeclared stays outside the box</figcaption>
</figure>

> **Key idea:** a hermetic build uses only declared, pinned and hashed inputs, so it is repeatable anywhere and its results can be cached; reproducible (bit-identical) is the next, stricter step.
