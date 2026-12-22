---
title: "Release branches"
order: 5
level: version-control
summary: "When a release needs its own branch, how fixes flow from trunk by cherry-pick, and how tags name what you shipped."
topics: ["release branch", "cherry-pick", "tags"]
takeaways:
  - "You need a release branch only when more than one version is alive at the same time."
  - "Cut late, fix on trunk first, then `git cherry-pick -x` the fix onto the release branch."
  - "Never merge a release branch back into trunk; it would bring old code with it."
  - "If a release needs ten cherry-picks you are developing on the branch; ship a new release instead."
  - "Releases are tags: annotated, protected, and the artifact is built once from the tag."
---

## Dev branches versus release branches

Release branches are the kind of branch that is mostly **fine**. The tool is the same as a dev branch; the end state differs:

| | Dev branch | Release branch |
|---|---|---|
| Purpose | hold work until it is "ready" | freeze the exact code that shipped |
| Ends how | merged back into trunk | abandoned when the release is out of support |
| Risk | drift, big merges | forgetting that a fix is on one branch but not the other |

If you deploy from trunk many times a day, you rarely need one: a fix is a new commit on trunk and a new deploy. You need a release branch when **more than one version is alive at the same time**: a product shipped monthly, software installed by customers, mobile apps in review, a library with supported major versions.

## Cut late, fix on trunk first

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 220" role="img" aria-label="Two lines. The upper line is main with commits. At an early commit a branch line leaves downward, called release 1.4, with a tag v1.4.0 and later a tag v1.4.1. A bug fix commit on main, drawn in amber, is copied down to the release branch by an arrow labelled cherry-pick -x, and leads to the v1.4.1 tag.">
    <defs><marker id="rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="45" y="60">main</text>
    <path class="edge" d="M90 60H700" marker-end="url(#rb-head)" />
    <text class="edge-label" x="55" y="160">release/1.4</text>
    <path class="edge" d="M240 60V100L290 160H700" marker-end="url(#rb-head)" />
    <text class="edge-label" x="240" y="30">cut</text>
    <path class="edge" d="M470 82V138" marker-end="url(#rb-head)" />
    <text class="edge-label" x="560" y="110">cherry-pick -x</text>
    <text class="edge-label" x="400" y="205">only fixes go down; new work stays on main</text>
    <g class="node node--muted"><rect x="140" y="52" width="16" height="16" rx="8" /></g>
    <g class="node node--muted"><rect x="232" y="52" width="16" height="16" rx="8" /></g>
    <g class="node node--call"><rect x="430" y="40" width="80" height="40" rx="8" /><text x="470" y="60">fix</text></g>
    <g class="node node--muted"><rect x="620" y="52" width="16" height="16" rx="8" /></g>
    <g class="node node--ok"><rect x="300" y="140" width="90" height="40" rx="8" /><text x="345" y="160">v1.4.0</text></g>
    <g class="node node--ok"><rect x="430" y="140" width="90" height="40" rx="8" /><text x="475" y="160">v1.4.1</text></g>
  </svg>
  <figcaption>The fix lands on trunk first, then travels to every supported release</figcaption>
</figure>

1. **Cut late.** Branch only when the release is nearly done, not weeks before. Between the cut and the release, only fixes go in.
2. **Fix on trunk first.** The bug exists on trunk too. Fixing it there first means the fix cannot be forgotten in the next release.
3. **Cherry-pick, don't merge.** Copy just the fix commit to the release branch. `-x` records the original commit id in the message, so you can trace it:

    ```
    git switch release/1.4
    git cherry-pick -x 3f2a1bc          # the fix, already on main
    git tag -a v1.4.1 -m "1.4.1"        # name what you ship
    git push origin release/1.4 v1.4.1
    ```

4. **Never merge the release branch back.** It would bring old code onto trunk. Everything valuable is already there.
5. **Keep cherry-picks few.** If a release needs ten of them, you are developing on the branch; stop and make a new release instead.

Run the **same pipeline** on release branches as on trunk (see the Pipeline end to end section). A branch that CI does not test is exactly where the old fix goes wrong.

## Tags and versions

A **tag** names one commit forever; a branch moves. Releases are tags.

| Practice | Why |
|---|---|
| **Annotated tags** (`git tag -a`) with a name such as `v1.4.1` | they carry author, date and message, unlike lightweight tags |
| **Semantic versioning** `MAJOR.MINOR.PATCH` | the number tells users what kind of change to expect (see the Dependencies section for its limits) |
| **Protect `v*` tags** | nobody moves or deletes a released tag |
| **Build from the tag, once** | the artifact for `v1.4.1` is built by the pipeline on that tag and then promoted, never rebuilt |
| **`git describe --tags`** at build time | a build from a later commit reports `v1.4.0-3-gabc1234`: the nearest tag, commits since, and the id |

> **Note:** a hotfix on a release branch can mean a **fix-forward** or a **revert**. When an old release is unsupported, the answer is to ship the newest version, not to patch it.

> **Key idea:** use release branches only when several versions must live at once; cut them late, fix on trunk first, cherry-pick with `-x`, and ship from tags that nobody can move.
