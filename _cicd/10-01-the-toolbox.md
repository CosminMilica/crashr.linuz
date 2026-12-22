---
title: "The toolbox"
order: 1
level: static-analysis
summary: "Static analysis reads code without running it. The kinds of tool (formatter, linter, type checker, SAST, secret scanner) and the points in the workflow where each one runs."
topics: ["linter", "type checker", "SAST", "shift left"]
takeaways:
  - "Static analysis checks what code could do on every path, including paths no test reaches."
  - "Five kinds: formatter, linter, type checker, SAST, secret scanner; a leaked secret is an incident, not a warning."
  - "Run each check at the earliest point where it is fast and reliable: editor, pre-commit, PR, main, schedule."
  - "The PR check is the gate nobody can skip; pre-commit is only a convenience."
  - "Whole-repo SAST and full-history secret scans belong in the scheduled run, where an hour is fine."
---

## What static analysis is

**Static analysis** is a program that reads your source code, or its configuration, and reports problems **without running it**. Tests run the code and check what it did. A static tool checks what the code could do on every path, including paths no test reaches.

It finds more than bugs. A good set of checks also:

- keeps one style, so reviewers stop arguing about it;
- flags deprecated APIs, and stops people sliding back to an API you are migrating away from;
- spots known dangerous patterns (SQL built from strings, a disabled TLS check);
- catches secrets before they leave the laptop.

Google's chapter on this topic (the book *Software Engineering at Google*) describes its internal platform, Tricorder, as the example. The ideas travel: outside Google you assemble the same thing from open tools.

## Five kinds of tool

| Kind | Question it answers | Typical tools | Findings are... |
|---|---|---|---|
| **Formatter** | Is the layout the standard one? | `gofmt`, `ruff format`, `black`, `prettier`, `rustfmt` | rewritten, not reported |
| **Linter** | Does the code have a smell, an unused import, a likely bug? | `ruff`, `flake8`, `eslint`, `golangci-lint`, `clippy`, `shellcheck`, `hadolint` | mostly auto-fixable |
| **Type checker** | Do the values fit the types? | `mypy`, `pyright`, `tsc --noEmit`, the compiler itself | errors; strong signal |
| **SAST** (static application security testing) | Does untrusted input reach a dangerous call? | CodeQL, Semgrep, Bandit, SonarQube | alerts; need triage |
| **Secret scanner** | Is there a key or token in the files or the history? | gitleaks, trufflehog, GitHub secret scanning | alerts; each one is an incident |

Two more families live next door and are covered elsewhere: dependency scanners (the Dependencies section, and [the container course]({{ site.baseurl }}{% link _ctr/12-04-dependencies.md %})) and image scanners ([Scanning & patching]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %})). Config files get linted too: `actionlint` for GitHub workflows, `yamllint`, `kube-linter` for Kubernetes manifests, `tflint` for Terraform (where it fits among Terraform's own checks: [Running tests]({{ site.baseurl }}{% link _tf/13-08-running-tests.md %})).

> **Note:** a security tool is not a different species. A SAST rule is a lint rule with a security reason. What changes is the cost of a wrong answer: a missed finding can be a breach, so teams accept more noise there (see the next module).

## Where it runs

The earlier a check runs, the cheaper the fix, but the less it can see. Put each check at the earliest point where it is fast and reliable enough, and repeat the important ones later.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 138" role="img" aria-label="Five stages left to right: editor, pre-commit, pull request, main branch, nightly scan. Arrows connect them. A long arrow below runs left to right: the left end is fast with a small scope, the right end is slow with the full scope. The pull request stage is highlighted as the gate.">
    <defs><marker id="tb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M133 22H158" marker-end="url(#tb-head)" />
    <path class="edge" d="M290 22H315" marker-end="url(#tb-head)" />
    <path class="edge" d="M447 22H472" marker-end="url(#tb-head)" />
    <path class="edge" d="M604 22H629" marker-end="url(#tb-head)" />
    <path class="edge" d="M1 92H761" marker-end="url(#tb-head)" />
    <text class="edge-label" x="130" y="80">fast, small scope</text>
    <text class="edge-label" x="630" y="80">slow, full scope</text>
    <text class="edge-label" x="380" y="122">cost of a late fix grows</text>
    <g class="node node--muted"><rect x="1" y="2" width="132" height="40" rx="8" /><text x="67" y="22">editor</text></g>
    <g class="node node--proc"><rect x="158" y="2" width="132" height="40" rx="8" /><text x="224" y="22">pre-commit</text></g>
    <g class="node node--ok"><rect x="315" y="2" width="132" height="40" rx="8" /><text x="381" y="22">pull request</text></g>
    <g class="node node--proc"><rect x="472" y="2" width="132" height="40" rx="8" /><text x="538" y="22">main branch</text></g>
    <g class="node node--proc"><rect x="629" y="2" width="132" height="40" rx="8" /><text x="695" y="22">nightly scan</text></g>
  </svg>
  <figcaption>The same code meets the checks at five points, from the editor to a full scheduled scan</figcaption>
</figure>

| Point | Budget | What belongs there |
|---|---|---|
| **Editor** | under a second | formatter on save, type errors, linter squiggles. Not enforced: it depends on each person's setup |
| **pre-commit** | a few seconds | format, fast lint, secret scan of the staged diff |
| **Pull request** (CI) | minutes | the whole lint set, types, SAST on the change, secret scan. **This is the gate**: a required status check that nobody can skip |
| **Main branch** | minutes | the same checks again after merge, plus uploading results so the dashboard stays current |
| **Scheduled** | an hour is fine | whole-repo SAST, deep queries, new rules run over old code, a full secret scan of the history |

Google's own habit is worth copying: the main integration point is **code review**, because the author is already thinking about the change and the reviewer is waiting anyway. In a pull request that means check results next to the diff, ideally as annotations on the changed lines. The pre-commit step is a convenience; CI is the enforcement. The modules that follow take each tool in turn.

> **Key idea:** static analysis is a family of cheap, tireless reviewers: formatter, linter, type checker, SAST, secret scanner. Run the fast ones early for the author and the full set in CI as the gate nobody can skip.
