---
title: "Checks & bots"
order: 6
level: code-review
summary: "Let machines do the mechanical part of review: CI checks before a human looks, dependency bots, and where AI reviewers fit."
topics: ["presubmit", "status checks", "Renovate", "AI review"]
takeaways:
  - "Anything a program can decide should be decided before a human opens the PR."
  - "Checks must be fast and trusted, and only checks marked required in branch protection actually block."
  - "A PR can edit the workflow that checks it, so review `.github/workflows/` like production code."
  - "Bot PRs get the same gates: auto-merge patches only if tests are strong, and a human reads major updates."
  - "An AI reviewer is a first pass and never counts as the approval; the author owns every line."
---

## Machines first, people second

Reviewers are expensive and tired by the fifth comment about spaces. Anything a program can decide should be decided by a program **before** a human opens the PR. This is the presubmit idea: checks run when the change is proposed, they fail it early and quietly, and the reviewer only sees changes that already passed.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="A pull request goes first through automatic checks in blue: format and lint, build and tests, security scans. Only if they pass does it reach the human reviewer, shown in teal, who judges design, intent and risk. Failing checks send the change back to the author without disturbing anyone.">
    <defs><marker id="bot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 50H141" marker-end="url(#bot-head)" />
    <path class="edge" d="M301 50H331" marker-end="url(#bot-head)" />
    <path class="edge" d="M491 50H521" marker-end="url(#bot-head)" />
    <path class="edge" d="M411 70V140H56V70" marker-end="url(#bot-head)" />
    <g class="node node--call"><rect x="1" y="30" width="110" height="40" rx="8" /><text x="56" y="50">PR</text></g>
    <g class="node node--proc"><rect x="141" y="30" width="160" height="40" rx="8" /><text x="221" y="50">format, lint</text></g>
    <g class="node node--proc"><rect x="331" y="30" width="160" height="40" rx="8" /><text x="411" y="50">build, test</text></g>
    <g class="node node--ok"><rect x="521" y="30" width="178" height="40" rx="8" /><text x="610" y="50">human review</text></g>
    <text class="edge-label" x="236" y="130">any failure goes back to the author</text>
  </svg>
  <figcaption>The cheapest feedback comes first, the most expensive last</figcaption>
</figure>

## What belongs in the checks

| Check | Catches | Section that goes deeper |
|---|---|---|
| Formatter (`gofmt`, `prettier`, `black`, `rustfmt`) | style arguments: the tool decides, nobody comments | Static analysis |
| Linters and type checkers | likely bugs, unused code, wrong types | Static analysis |
| Build and unit tests | "does it work at all?" | Testing basics, Unit tests |
| Integration tests, preview environment | what unit tests miss | Larger tests |
| Dependency and secret scanning | known-vulnerable libraries, committed keys | Static analysis, Securing pipelines |
| Commit and title lint, size labels, "tests changed?" checks | process rules, cheaply | this module |

Two properties make checks worth having. They must be **fast**, or authors stop waiting for them (see the CI at scale section), and they must be **trusted**: a flaky or noisy check teaches everyone to click "merge anyway" or to ignore the findings. A check with many false positives is worse than none; fix or remove it.

Where possible, show findings **inside the review**, on the line they apply to, rather than in a log far away. Annotations from linters and scanners appear as inline comments on the diff in the common hosts, and the reviewer does not have to repeat what a tool already said.

Every check you want to rely on must be marked **required** in branch protection (see "Owners & rules"). A check that can fail without blocking is only advice.

```yaml
name: pr
on:
  pull_request:
permissions:
  contents: read
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-commit-sha>   # pin by SHA, see the Securing pipelines section
        with:
          persist-credentials: false
      - run: make lint test
```

> **Note:** a PR can edit the very workflow that checks it, and a PR from a fork must not get your secrets. Review changes to `.github/workflows/` as carefully as production code (own them in CODEOWNERS), and see the Pipeline threats section for `pull_request_target`.

## Bots that open pull requests

Some of the busiest authors in your repository are not people. **Renovate** and **Dependabot** open PRs that bump dependencies; formatters and code generators can open PRs that refresh files. They deserve the same gates as any author, with one adjustment: the reviewer's job is to check that the *tests pass and the update is plausible*, not to read the library's diff line by line.

```json
{
  "extends": ["config:recommended"],
  "packageRules": [
    { "matchUpdateTypes": ["patch"], "automerge": true },
    { "matchUpdateTypes": ["major"], "reviewers": ["team:platform"] }
  ]
}
```

| Bot PR | Suggested policy |
|---|---|
| Patch update of a dependency, tests green | auto-merge is fine if required checks are strict and you have good tests |
| Minor update | group them (weekly, one PR), reviewed by one person |
| Major update | a human reads the changelog and decides |
| Security fix | prioritise, same gates, fast merge |

Never auto-merge on a repository where "tests green" means little. Auto-merge is only as safe as your test suite. The Dependencies section covers update cadence and lockfiles.

## AI reviewers

LLM-based reviewers (for example GitHub Copilot's code review, or bots you wire up to a model yourself) can read a diff and leave comments. They are useful as a **first pass**: they notice missing null checks, unclear names, forgotten tests and copy-paste slips, and they never get tired. Use them with limits:

- They **do not replace** the human approval, and should not count as one in branch protection.
- They are probabilistic: some comments are wrong, some miss real bugs. A person must judge each finding, like any other tool's output.
- Keep their comments few and concrete; an assistant that comments on everything trains people to ignore it.
- Do not paste secrets or private code into a service you have not approved for it.
- If the **author** used an AI assistant, the review matters more, not less: generated code arrives faster than anyone can read it, tends to be large and looks plausible. Ask for small changes anyway, ask the author to explain any part they do not understand, and demand tests. The author is accountable for every line.

> **Key idea:** give the mechanical part of review to required, fast and trusted checks, let bots handle routine updates under the same gates, treat AI comments as an assistant's first pass, and keep human attention for design, intent and risk.
