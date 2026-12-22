---
title: "Releases"
order: 6
level: delivery
summary: "Release engineering principles, release trains, tags and version numbers, release branches and cherry-picks, and changelogs that write themselves."
topics: ["release engineering", "release train", "versioning", "changelog"]
takeaways:
  - "Release engineering rests on self-service, high velocity, hermetic builds and policies enforced by tooling."
  - "A release train leaves on a fixed schedule with whatever is ready; a late feature waits for the next one."
  - "Tag the exact commit, never move the tag, and fix a published `v2.7.1` with `v2.7.2`."
  - "Fix a bug on main first, then cherry-pick it to the release branch, so the next release does not reintroduce it."
  - "Generate release notes from Conventional Commits or labelled PRs, with breaking changes first."
---

## Release engineering

Release engineering is the discipline of building and delivering software. Google's site reliability book states four principles that still hold for any team.

| Principle | Meaning | In practice |
|---|---|---|
| **Self-service** | teams run their own releases | no ticket to another team; the pipeline has a button, and teams choose when |
| **High velocity** | releases are frequent, so each has few changes | build every commit, pick what to ship |
| **Hermetic builds** | the same source gives the same artifact anywhere | pinned toolchain and dependencies, no network needed at build time (the Build systems section) |
| **Policies enforced by tooling** | who can release is code, not custom | protected branches and tags, required reviews, environment approvals |

The last one is easy to forget. A release is a privileged act, so write down **who can do what** and let the tool enforce it: who approves a change, who can create a release, who can deploy to production, who can add a late fix. In GitHub that is branch protection, tag protection or rulesets, and environments with required reviewers; GitLab has protected branches, tags and environments.

Treat release engineering as part of the product from the start. It is cheaper to design a release process in week one than to retrofit one into a mature system.

## Release trains

If you release on every merge, you do not need a schedule. For products that cannot (a mobile app in store review, a monolith with a long test run), use a **release train**: it leaves on a fixed schedule, with whatever is ready.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 192" role="img" aria-label="A time line with three teal boxes for trains on Monday, Wednesday and Friday. A feature in blue merged before Monday boards the first train. A feature in amber merged just after the Monday cut waits for the Wednesday train.">
    <defs><marker id="rm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M0 120H744" marker-end="url(#rm-head)" />
    <text class="edge-label" x="725" y="146">time</text>
    <g class="node node--ok"><rect x="140" y="92" width="120" height="44" rx="8" /><text x="200" y="114">train Mon</text></g>
    <g class="node node--ok"><rect x="340" y="92" width="120" height="44" rx="8" /><text x="400" y="114">train Wed</text></g>
    <g class="node node--ok"><rect x="540" y="92" width="120" height="44" rx="8" /><text x="600" y="114">train Fri</text></g>
    <path class="edge" d="M60 60V100H138" marker-end="url(#rm-head)" />
    <path class="edge" d="M250 60V70H320V100H338" marker-end="url(#rm-head)" />
    <g class="node node--proc"><rect x="0" y="20" width="120" height="40" rx="8" /><text x="60" y="40">feature A</text></g>
    <g class="node node--call"><rect x="190" y="20" width="120" height="40" rx="8" /><text x="250" y="40">feature B</text></g>
    <text class="edge-label" x="560" y="40">B missed Monday: waits for Wednesday</text>
  </svg>
  <figcaption>The train leaves on time; a missed one is soon followed by the next</figcaption>
</figure>

The rules that make a train work:

- **The schedule is fixed.** A late feature waits for the next train; it does not hold this one. One feature is rarely so important that the release should wait for it.
- **Frequent trains keep deadlines cheap.** If the next one leaves in hours, nobody panics about a missed one. The risky fix-it-before-Friday rush happens only when trains are rare.
- **No perfect binary.** Decide beforehand which defects block a release and which only get tracked, ideally by thresholds on metrics, so a minor flaw does not stop the line.
- **Protect the product from the developers.** The release manager may say no. A change that is unfinished stays behind a flag.
- **Exceptions are rare and visible.** A cherry-pick after the cut is allowed, but needs an approval and shows up in the release report.

## Version numbers and tags

Every release gets an identity. The usual scheme is **Semantic Versioning**: `MAJOR.MINOR.PATCH`.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>v</code><small>tag</small></span>
    <span class="part part--4"><code>2</code><small>major</small></span>
    <span class="part part--plain"><code>.</code><small> </small></span>
    <span class="part part--1"><code>7</code><small>minor</small></span>
    <span class="part part--plain"><code>.</code><small> </small></span>
    <span class="part part--3"><code>1</code><small>patch</small></span>
    <span class="part part--plain"><code>-</code><small> </small></span>
    <span class="part part--2"><code>rc.2</code><small>pre-release</small></span>
  </div>
  <figcaption>Major breaks compatibility, minor adds features, patch fixes bugs; a suffix marks a release candidate</figcaption>
</figure>

SemVer promises are only as good as the team behind them; many projects, especially services with no external users, do better with a date (`2026.12.1`) or a plain build number. Choose a scheme you can explain, and keep it.

What matters more than the scheme:

| Practice | How |
|---|---|
| **Tag the commit** | an annotated tag (`git tag -a v2.7.1 -m "..."`) marks exactly what shipped; protect tags so nobody can move them |
| **Artifact carries its identity** | embed version, commit and build time in the binary or image labels, so a running process can tell you what it is |
| **Create the release from the tag** | one workflow triggered by the tag builds, publishes and creates the release record |
| **Immutable versions** | a published `v2.7.1` is never rebuilt or overwritten; a fix is `v2.7.2` |

```go
// set at build time: go build -ldflags "-X main.version=v2.7.1 -X main.commit=$(git rev-parse HEAD)"
var (
	version = "dev"
	commit  = "unknown"
)
```

A release workflow in GitHub Actions starts from the tag and asks only for the permission it needs:

```yaml
name: release
on:
  push:
    tags: ["v*"]

permissions:
  contents: read

jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: write          # create the release record
      id-token: write          # sign the artifact, if you do
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with: { persist-credentials: false }
      - run: make dist
      # publish the artifact, then create the release from this tag
```

## Release branches and cherry-picks

On a busy main branch you often want to ship **a specific known state** and fix it without taking in everything else that has landed since. The pattern, used at Google, is:

1. Cut a **release branch** from main at the revision of the last green build.
2. Never merge it back. Fix bugs on **main first**, then **cherry-pick** the fix to the release branch.
3. Re-run the tests on the release branch, because with cherry-picks it holds a combination of code that may exist nowhere else.
4. Rebuild with the same toolchain the release was first built with.

The rule "fix on main first" makes sure a bug is not fixed in the release and then reintroduced by the next one.

Most teams that deploy continuously from the main branch do not need release branches at all: the tag is enough. Branches earn their place when you support several versions at once (a library, an on-premises product) or when the release process has a long stabilisation period.

## Changelogs and release notes

Two audiences read what changed: operators (what could break, what to watch) and users (what is new). A report of every change in the release also speeds up an incident: the first question is always "what changed?".

| Approach | How |
|---|---|
| **Generate from commits** | write messages in a convention such as [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `feat!:` for breaking changes); a tool builds the notes and picks the next version; release-please, semantic-release and git-cliff do this |
| **Generate from pull requests** | label PRs (`feature`, `bug`, `breaking`); the forge assembles notes from titles |
| **Write by hand** | for products where the notes are marketing, edit the generated draft |

Keep a `CHANGELOG.md` or the release page as the single record; do not paste changes into chat. Link every entry to its change, and list breaking changes and migrations first.

> **Note:** A release process that only the person who built it understands is a risk. The test of a good one is that someone new can ship, using the documentation and the pipeline, on their first week.

> **Key idea:** A release is a tagged, immutable build with a recorded list of changes, made by a pipeline that enforces who may do it. Ship on a schedule or on every merge, send late work to the next train, and fix release branches only by cherry-picking from main.
