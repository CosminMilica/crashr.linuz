---
title: "Update bots"
order: 4
level: dependencies
summary: "Renovate and Dependabot as the routine that keeps lockfiles moving: pull requests per update, grouping, schedules, auto-merge rules and the role of CI."
topics: ["Renovate", "Dependabot", "auto-merge", "update PRs"]
takeaways:
  - "An update bot turns a twice-a-year chore into a trickle of small pull requests, judged by your own CI."
  - "Dependabot is built into GitHub and zero setup; Renovate is more configurable and covers more file types."
  - "Group minor and patch updates, set a schedule, and use `cooldown` or `minimumReleaseAge` to let bad releases get pulled."
  - "Cap the queue and give failing bot PRs an owner; send security updates through without the schedule or cooldown."
  - "Auto-merge is a bet on your tests: required checks and one low-risk group first."
---

## Updates as pull requests

If updating is a chore somebody remembers twice a year, it will be big and painful. An **update bot** turns it into a steady trickle of small pull requests: one tool watches your manifests and lockfiles, notices new versions, edits the files and opens a PR with the release notes. The two common bots:

| | Dependabot | Renovate |
|---|---|---|
| Where | built into GitHub | open source; GitHub app, self-hosted, or on GitLab, Bitbucket, Gitea and others |
| Config | `.github/dependabot.yml` | `renovate.json` (or `.github/renovate.json5`) |
| Strength | zero setup, security alerts and fixes in the same place | very configurable: grouping, rules per package, dashboards, many more file types |
| Also does | version updates and **security updates** (a separate, alert-driven feature) | lockfile maintenance, Docker tags and digests, GitHub Actions, Terraform providers, Helm charts |

Both treat your CI as the judge. The bot's pull request runs the same pipeline as any other change. **A green pipeline is the only evidence that the update is safe**, so the bot is as good as your tests: see the Testing sections.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="An update bot opens a pull request, CI runs, and if it is green the change is merged and released. If CI is red, a person looks at it.">
    <defs><marker id="bot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 32H161" marker-end="url(#bot-head)" />
    <path class="edge" d="M273 32H323" marker-end="url(#bot-head)" />
    <path class="edge" d="M435 32H485" marker-end="url(#bot-head)" />
    <path class="edge" d="M597 32H647" marker-end="url(#bot-head)" />
    <path class="edge" d="M380 54V100" marker-end="url(#bot-head)" />
    <text class="edge-label" x="136" y="20">opens</text>
    <text class="edge-label" x="298" y="20">runs</text>
    <text class="edge-label" x="460" y="20">green</text>
    <text class="edge-label" x="622" y="20">ships</text>
    <text class="edge-label" x="408" y="82">red</text>
    <g class="node node--proc"><rect x="1" y="10" width="110" height="44" rx="8" /><text x="56" y="32">bot</text></g>
    <g class="node node--proc"><rect x="163" y="10" width="110" height="44" rx="8" /><text x="218" y="32">PR</text></g>
    <g class="node node--call"><rect x="325" y="10" width="110" height="44" rx="8" /><text x="380" y="32">CI</text></g>
    <g class="node node--ok"><rect x="487" y="10" width="110" height="44" rx="8" /><text x="542" y="32">merge</text></g>
    <g class="node node--ok"><rect x="649" y="10" width="110" height="44" rx="8" /><text x="704" y="32">release</text></g>
    <g class="node node--muted"><rect x="325" y="100" width="110" height="44" rx="8" /><text x="380" y="122">a person</text></g>
  </svg>
  <figcaption>The bot does the boring part; people only see the updates that CI cannot clear</figcaption>
</figure>

## A starting configuration

Dependabot, one file in the repository:

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5
    cooldown:
      default-days: 3
    groups:
      minor-and-patch:
        update-types: ["minor", "patch"]
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
```

Renovate, the same idea:

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended", "helpers:pinGitHubActionDigests"],
  "schedule": ["before 6am on monday"],
  "minimumReleaseAge": "3 days",
  "packageRules": [
    {
      "matchUpdateTypes": ["minor", "patch"],
      "matchDepTypes": ["devDependencies"],
      "groupName": "dev tooling",
      "automerge": true
    },
    { "matchUpdateTypes": ["major"], "dependencyDashboardApproval": true }
  ],
  "lockFileMaintenance": { "enabled": true, "schedule": ["before 6am on the first day of the month"] }
}
```

| Setting | What it does |
|---|---|
| `schedule` / `interval` | batch the noise into one weekday morning instead of PRs all day |
| `groups` / `groupName` | one PR for all minor and patch updates of a kind, so you review one diff and CI runs once |
| `cooldown` / `minimumReleaseAge` | ignore a release for a few days: bad releases are often yanked or fixed within hours, and a hijacked one is often caught fast |
| `automerge` | merge when required checks are green, for low-risk classes only |
| `dependencyDashboardApproval` | Renovate lists major updates in an issue and waits for you to tick them |
| `lockFileMaintenance` | refreshes transitive versions inside the existing ranges, which nobody asks for explicitly |
| `pinGitHubActionDigests` | rewrites `uses: org/action@v4` to a full commit SHA with the tag as a comment, and keeps it updated |

## Rules that make a bot useful

- **Set a policy by update type.** A typical split: patch and minor updates of development tools merge themselves when CI is green; runtime dependencies get a human glance; majors are scheduled work with a person assigned.
- **Cap the queue.** Twenty open PRs are ignored; five are read. Use `open-pull-requests-limit` or Renovate's `prConcurrentLimit`.
- **Do not let it rot.** A bot PR that fails for two weeks needs an owner, not a snooze. Failing updates are information: an upstream change broke your usage.
- **Treat security separately.** Security updates should open as soon as an advisory exists and skip the weekly schedule and the cooldown; the weekly rhythm is for routine versions.
- **Pin your pipeline too.** The same bot should update the actions, Docker base images and Terraform providers your pipeline uses (for providers it edits the constraint and the [lock file]({{ site.baseurl }}{% link _tf/03-06-lock-file.md %})).

> **Note:** auto-merge is a bet on your tests. Turn it on only for a class of updates you could not break without a failing test, make the relevant checks **required** (branch protection or a merge queue), and start with one low-risk group. A bot that merges into untested code is a faster way to ship breakage.

Cooldown and minimum-age settings are also a cheap supply-chain control: they give maintainers and scanners time to pull a hijacked release before you adopt it. The attacks themselves are in [Dependencies]({{ site.baseurl }}{% link _ctr/12-04-dependencies.md %}).

> **Key idea:** let a bot open one small, tested pull request for every dependency change, group and schedule them so people can keep up, and auto-merge only the classes of update your test suite would actually catch.
