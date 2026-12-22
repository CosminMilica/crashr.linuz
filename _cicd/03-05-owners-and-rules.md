---
title: "Owners & rules"
order: 5
level: code-review
summary: "Who must approve what: CODEOWNERS, required reviews and branch protection turn review from a habit into a gate."
topics: ["CODEOWNERS", "branch protection", "required reviews", "merge queue"]
takeaways:
  - "A gate beats a habit: branch protection makes the host refuse the merge until the rules are met."
  - "`CODEOWNERS`: the last matching line wins, so put broad rules first and own teams, not single people."
  - "Listing owners only requests them; the require-code-owner-review setting makes it a gate."
  - "Dismiss stale approvals on new pushes, and own `.github/workflows/` and the `CODEOWNERS` file itself."
  - "Scale strictness to risk and keep a logged break-glass path for incidents."
---

## Habit versus gate

A team can *agree* to review everything. A **gate** makes it impossible not to. Without a gate, the one rushed Friday push goes straight to main; with it, the host refuses the merge until the rules are met. These rules are **branch protection** (GitHub, GitLab and others; GitHub also has newer *rulesets* that apply the same ideas across many branches or repositories).

At Google a change needs up to three kinds of approval: a peer who checks correctness and comprehension, an owner of the directory who accepts it into their part of the tree, and a language expert for style. Most reviews have one person playing all three. You can build the same split with two mechanisms.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 164" role="img" aria-label="A pull request must pass four gates in a row before merge: required approvals, approval from a code owner, required status checks green, and all conversations resolved. Then it can merge.">
    <defs><marker id="gate-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 60H141" marker-end="url(#gate-head)" />
    <path class="edge" d="M261 60H281" marker-end="url(#gate-head)" />
    <path class="edge" d="M401 60H421" marker-end="url(#gate-head)" />
    <path class="edge" d="M541 60H561" marker-end="url(#gate-head)" />
    <g class="node node--proc"><rect x="1" y="35" width="120" height="50" rx="8" /><text x="61" y="60">PR</text></g>
    <g class="node node--call"><rect x="141" y="35" width="120" height="50" rx="8" /><text x="201" y="60">approvals</text></g>
    <g class="node node--call"><rect x="281" y="35" width="120" height="50" rx="8" /><text x="341" y="60">owners</text></g>
    <g class="node node--call"><rect x="421" y="35" width="120" height="50" rx="8" /><text x="481" y="60">checks</text></g>
    <g class="node node--call"><rect x="561" y="35" width="138" height="50" rx="8" /><text x="630" y="60">threads</text></g>
    <g class="node node--ok"><rect x="1" y="120" width="120" height="38" rx="8" /><text x="61" y="139">merge</text></g>
    <path class="edge" d="M630 85V105H61V120" marker-end="url(#gate-head)" />
  </svg>
  <figcaption>The merge button stays grey until every gate is open</figcaption>
</figure>

## Code owners

A **CODEOWNERS** file maps paths to the people or teams who are responsible for them. The host then adds those owners as reviewers automatically and, if you ask, *requires* their approval.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>/payments/</code><small>path pattern</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>@acme/payments-team</code><small>owner (user or team)</small></span>
  </div>
  <figcaption>One line of <code>.github/CODEOWNERS</code>: a pattern, then one or more owners</figcaption>
</figure>

```
# .github/CODEOWNERS: the LAST matching line wins
*                       @acme/platform
/payments/              @acme/payments-team
/db/migrations/         @acme/dba @acme/payments-team
/.github/workflows/     @acme/security
*.tf                    @acme/infra
```

| Detail | What to know |
|---|---|
| Location | `.github/CODEOWNERS`, the repository root or `docs/` (GitHub); GitLab also reads a root, `docs/` or `.gitlab/` file |
| Patterns | like `.gitignore`; later lines override earlier ones, so put the broad rule first |
| Teams | owning with a *team* survives people leaving; owning with one person does not |
| Enforcement | listing owners only *requests* them; the "require review from Code Owners" branch setting turns it into a gate |
| Sensitive paths | own `.github/workflows/`, deploy configs, infrastructure code and the CODEOWNERS file itself: a PR can change the pipeline that checks it |
| Keep it small | a short list of people who know the area; ownership is stewardship, not a reward |
| Stale files | when someone leaves or a team changes, fix the file: a rule that points at nobody blocks every merge |

GitLab has the same idea with *Code Owners* and *approval rules*, and it can group paths into named sections (for example a "Docs" section with its own rule). Gerrit has a code-owners plugin that reads OWNERS files, close to Google's own.

## Rules that make it a gate

Settings on the protected branch (names differ slightly between hosts):

| Rule | Effect |
|---|---|
| **Require a pull request** | nobody pushes to main directly, administrators included if you choose |
| **Required approvals (N)** | one is usual; two for sensitive repositories; more mostly adds delay |
| **Dismiss stale approvals** or **approve the latest push** | a new commit after approval invalidates it, so nobody swaps the content after the LGTM |
| **Code owner approval** | the owners of the touched paths must approve |
| **Required status checks** | named CI jobs must pass; optionally the branch must be up to date with main |
| **Resolve conversations** | no unanswered thread at merge time |
| **Linear history / squash merge** | one commit per PR, so a revert is a single `git revert` |
| **Signed commits** (optional) | proves who authored, see the Version control section |

The author cannot count as their own approver. And with a **merge queue** the host tests the PR *as it will look after the changes queued ahead of it*, then merges it, so two individually-green PRs cannot combine into a red main. On GitHub the workflow must also listen to the merge-group event:

```yaml
on:
  pull_request:
  merge_group:
```

> **Note:** a required check that never reports blocks the PR forever. It happens when a workflow is skipped by a path filter, or a job is renamed. Make the required job always run (and exit fast), or use one final "all checks" job as the single required check.

## Do not over-gate

Every gate has a cost, and people route around costs. Two required approvals on every typo fix will push your best people to rubber-stamp. Match the rule to the risk: strict on payments, deploy config and the pipeline itself; light on docs and tests. Allow a **break-glass** path for a real incident (an admin bypass that is logged, and reviewed afterwards), because an outage is the worst moment to learn that nobody can merge.

> **Key idea:** make review a gate with branch protection: required approvals, code owners on the sensitive paths, required status checks and a merge queue; but scale the strictness to the risk and keep the owners file short and current.
