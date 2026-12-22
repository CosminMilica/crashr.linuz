---
title: "Versions"
order: 2
level: dependencies
summary: "Semantic versioning as a risk estimate: ranges, what a resolver picks, Minimum Version Selection, and where version numbers lie."
topics: ["SemVer", "version ranges", "MVS", "Hyrum's Law"]
takeaways:
  - "SemVer is a promise: a caret range such as `^1.2.3` allows `>=1.2.3 <2.0.0`, but `^0.2.3` stops at `<0.3.0`."
  - "A version bump is a human guess at risk, and Hyrum's Law says any observable behaviour gets depended on."
  - "SemVer tells you where to look; only your own tests tell you whether it works."
  - "Most resolvers pick the newest match, so the result changes whenever a release appears."
  - "Go's minimum version selection builds with the highest minimum, needs no lockfile and never moves you unasked."
---

## A version number is a promise

**Semantic Versioning** (SemVer) gives the three numbers a meaning:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>v</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>2</code><small>major</small></span>
    <span class="part part--plain"><code>.</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>7</code><small>minor</small></span>
    <span class="part part--plain"><code>.</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>1</code><small>patch</small></span>
  </div>
  <figcaption>Major: may break you. Minor: new features, compatible. Patch: fixes only</figcaption>
</figure>

If everybody kept the promise, a consumer could say "any 2.x from 2.7 up" and get fixes and features without breakage. Package managers turn that into **range operators**:

| Tool | Written as | Allows |
|---|---|---|
| npm, pnpm, Yarn | `^1.2.3` | `>=1.2.3 <2.0.0` (a `0.x` caret stops at the next minor: `^0.2.3` is `<0.3.0`) |
| npm | `~1.2.3` | `>=1.2.3 <1.3.0` |
| Cargo | `1.2.3` | the same as `^1.2.3`: a bare number is already a caret range |
| pip | `~=1.2` | `>=1.2, ==1.*` |
| pip | `==1.2.3` | exactly that version |
| Go | `v1.2.3` in `go.mod` | **at least** that version, no upper bound (see below) |

Two other schemes you will meet: **CalVer** (`2026.12`, release date as the version, common for applications and tools with no stable API) and **no scheme at all**, where a commit or a date is the only identity. Treat their numbers as labels, not promises.

## Why SemVer is only an estimate

A version bump is a human's guess about risk. Three things go wrong:

| Problem | What happens |
|---|---|
| **Over-promising** | a "patch" release still breaks someone: a bug fix changes behaviour you relied on, or the author misjudged the change |
| **Over-constraining** | a library declares "needs `base` below 2.0" because 2.0 exists, even though it works with 2.0; one such range in the network creates a conflict nobody needs |
| **Hyrum's Law** | with enough users, every observable behaviour will be depended on by someone: error text, ordering of a map, timing. No author can promise that none of it changes |

The big lesson: **SemVer tells you where to look. Only your tests tell you whether it works.** A resolver treats the numbers as facts; a bad estimate then becomes a failed install (too tight) or a broken release (too loose). More precision in the number does not fix this. Running your own test suite against the new version does.

Communities also differ on what counts as breaking, and many popular packages stay on `0.x` for years, where the rules say anything may change. Read the changelog of anything below `1.0`.

## What does the resolver pick?

Say your app needs `a >= 1.2`, `lib-b` needs `a >= 1.4`, and the registry holds `a` from 1.2 to 1.9. Which one do you build with?

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 210" role="img" aria-label="Two requirements, your app needing a at least 1.2 and lib-b needing a at least 1.4, go into a resolver. A newest-match resolver, used by npm, Cargo and pip, picks 1.9. A Minimum Version Selection resolver, used by Go, picks 1.4, the lowest version that satisfies everything.">
    <defs><marker id="vers-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 32L261 80" marker-end="url(#vers-head)" />
    <path class="edge" d="M171 152L261 110" marker-end="url(#vers-head)" />
    <path class="edge" d="M411 82L501 32" marker-end="url(#vers-head)" />
    <path class="edge" d="M411 108L501 152" marker-end="url(#vers-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="170" height="44" rx="8" /><text x="86" y="32">app: a &gt;= 1.2</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="170" height="44" rx="8" /><text x="86" y="152">lib-b: a &gt;= 1.4</text></g>
    <g class="node node--muted"><rect x="261" y="73" width="150" height="44" rx="8" /><text x="336" y="95">resolver</text></g>
    <g class="node node--call"><rect x="501" y="0" width="260" height="64" rx="8" /><text x="631" y="20">newest match: 1.9</text><text x="631" y="44">npm, Cargo, pip, uv</text></g>
    <g class="node node--ok"><rect x="501" y="120" width="260" height="64" rx="8" /><text x="631" y="140">lowest match: 1.4</text><text x="631" y="164">Go (MVS)</text></g>
  </svg>
  <figcaption>Same requirements, two answers: the newest version that fits, or the oldest one that fits</figcaption>
</figure>

**Newest match** is the default in most ecosystems: always the latest versions inside the ranges. You get fixes early, but the result changes whenever a release appears, and it is a version nobody has necessarily tested with your other packages. Finding a consistent set can also be slow: version solving with ranges is NP-complete in general, which is why resolvers sometimes need long to say "no".

**Minimum Version Selection** (MVS), used by Go modules, takes the other view. Every module states the **minimum** it needs, there is no upper bound, and the build uses the highest of those minimums. The result:

- It is **deterministic**: no new release can change the build by itself; only an edit to a `go.mod` does.
- It needs **no lockfile** for reproducibility: the minimums are the lock.
- Each chosen version is one that **some author actually built and tested against**, rather than "the newest today".
- Upgrading is an explicit act: `go get example.com/a@v1.9.0` or `go get -u ./...`, followed by `go mod tidy`.

The trade-off is plain: MVS will not move you to a fix you did not ask for. That is what the update bots in a later module are for. And it relies on the rule that a new major version gets a new import path (`example.com/a/v2`), so incompatible versions never compete for the same name.

> **Note:** Go still records hashes of every module in `go.sum` and checks them against a public checksum database by default. Pinning versions and verifying content are two different jobs.

> **Key idea:** a version number is someone's estimate of risk, and resolvers turn that estimate into fact. Read ranges as "should be fine", pick a resolver policy on purpose, and let your own tests give the real answer.
