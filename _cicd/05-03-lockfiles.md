---
title: "Lockfiles"
order: 3
level: dependencies
summary: "Manifest ranges versus lockfile pins: what to commit, which strict install command each ecosystem has, and how to test libraries."
topics: ["lockfile", "reproducible installs", "npm ci", "uv"]
takeaways:
  - "The manifest holds what you want (ranges); the lockfile holds what was chosen (exact versions and hashes)."
  - "Without a lockfile a build can fail overnight because a transitive package published a release."
  - "In CI install strictly so drift fails: `npm ci`, `pnpm install --frozen-lockfile`, `uv sync --locked`, `cargo build --locked`."
  - "Commit the lockfile for applications; for libraries consumers ignore it, so also test the oldest and newest allowed versions."
  - "Review a lockfile diff by which packages changed, and stop on a new package or an unfamiliar registry URL."
---

## Two files, two jobs

Most package managers split dependency information in two files:

| File | Holds | Written by | Purpose |
|---|---|---|---|
| **Manifest** (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`) | what you **want**: names and version ranges | you | intent: "any compatible 4.x" |
| **Lockfile** (`package-lock.json`, `uv.lock`, `Cargo.lock`, `go.sum`) | what was **chosen**: exact versions of every transitive package, usually with content hashes | the tool | a repeatable result: the same tree on every machine |

Without a lockfile, a ranges-based install is a lottery: a build that passed on Monday can fail on Tuesday because a transitive package published a release overnight, with no change in your repository. With a lockfile, the version changes only when somebody **changes the lockfile**, and that change is a commit that CI tests.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 100" role="img" aria-label="The manifest with version ranges goes through an update step run by a developer or a bot, which solves the ranges and writes a lockfile with exact versions and hashes. The lockfile is committed, and CI replays it with a strict install that fails if the lockfile and manifest disagree.">
    <defs><marker id="lock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 38H209" marker-end="url(#lock-head)" />
    <path class="edge" d="M329 38H407" marker-end="url(#lock-head)" />
    <path class="edge" d="M537 38H615" marker-end="url(#lock-head)" />
    <text class="edge-label" x="170" y="26">solve</text>
    <text class="edge-label" x="368" y="26">commit</text>
    <text class="edge-label" x="576" y="26">replay</text>
    <g class="node node--proc"><rect x="1" y="10" width="130" height="56" rx="8" /><text x="66" y="28">manifest</text><text x="66" y="50">ranges</text></g>
    <g class="node node--muted"><rect x="209" y="10" width="120" height="56" rx="8" /><text x="269" y="28">update step</text><text x="269" y="50">dev or bot</text></g>
    <g class="node node--ok"><rect x="407" y="10" width="130" height="56" rx="8" /><text x="472" y="28">lockfile</text><text x="472" y="50">exact + hash</text></g>
    <g class="node node--proc"><rect x="615" y="10" width="146" height="56" rx="8" /><text x="688" y="28">strict install</text><text x="688" y="50">fails on drift</text></g>
  </svg>
  <figcaption>Ranges are for humans, the lockfile is for machines: update on purpose, install exactly</figcaption>
</figure>

## Install strictly in CI

A plain `npm install` may rewrite the lockfile, which hides drift. In CI use the command that **refuses** to change it:

| Ecosystem | Strict install | Notes |
|---|---|---|
| npm | `npm ci` | deletes `node_modules`, installs from `package-lock.json`, fails if it disagrees with `package.json` |
| pnpm | `pnpm install --frozen-lockfile` | already the default when it detects CI |
| Yarn (2 and later) | `yarn install --immutable` | |
| Python with uv | `uv sync --locked` | fails if `uv.lock` is out of date; `--frozen` skips even the check |
| Python with pip | `pip install --require-hashes -r requirements.txt` | the file comes from `pip-compile --generate-hashes` (pip-tools); every line, including transitive ones, needs a hash |
| Rust | `cargo build --locked` | fails instead of updating `Cargo.lock` |
| Go | `go build -mod=readonly` | the default for the go command; `go mod tidy` followed by a clean diff in CI catches an unsynced `go.mod` |
| Gradle | dependency locking (`./gradlew dependencies --write-locks`) | opt-in: lock files per configuration |

```yaml
# .github/workflows/ci.yml (extract)
- run: npm ci
- run: npm test
```

Add a **drift check** for ecosystems without a strict mode: run the update command and fail the job if the working tree changes (`go mod tidy && git diff --exit-code`). The mismatch is cheaper to find in a pull request than in a release.

## What to commit

| You build | Commit the lockfile? | Why |
|---|---|---|
| an **application** or a service | **yes**, always | the lockfile is what you ship; production, CI and laptops get the same tree |
| a **library** | yes for your own CI, but consumers **ignore it** | users resolve their own tree from your ranges, so your lock proves nothing about theirs |
| a **container image** | the lockfile is installed **inside** the build | pin the base image too, by digest; the Containers in CI section covers tags and digests |

Libraries need one more test: your lockfile fixes the newest versions you tried, but users will have others. Add a CI matrix leg that installs the **oldest** versions your ranges allow (uv has `--resolution lowest-direct`, Cargo has `-Z minimal-versions` on nightly) and one that installs the **newest**, so a too-wide or too-narrow range shows up in your pipeline.

## Reviewing a lockfile change

A lockfile diff is long and boring, which is exactly why mistakes hide in it. Make it reviewable:

- Change lockfiles in **their own pull request** (a bot's update) or together with the manifest edit that required it, never as noise in a feature PR.
- Look at **which packages changed**, not at each hash. A new package you did not request, or a new registry URL, is the thing to stop on.
- A lockfile records the **registry** it came from. If it contains URLs from a host you do not recognise, that is a finding. The container course explains why: [Dependencies]({{ site.baseurl }}{% link _ctr/12-04-dependencies.md %}).

> **Note:** a lockfile freezes a decision, it does not make the decision good. Pinned and unmaintained is still unmaintained. You need something that keeps proposing updates: that is the next module.

> **Key idea:** put ranges in the manifest, exact versions and hashes in a committed lockfile, and let CI install with the strict command that fails when the two disagree. Then every version change is a diff you can review and test.
