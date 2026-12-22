---
title: "In the pipeline"
order: 6
level: static-analysis
summary: "One GitHub Actions workflow that runs linters, a type checker, Semgrep, CodeQL and a secret scan on every pull request, and how to manage baselines, suppressions and required checks."
topics: ["GitHub Actions", "SARIF", "baseline", "required checks"]
takeaways:
  - "Each check is its own job, listed as a required status check in branch protection."
  - "Give the workflow `contents: read` and widen rights only on jobs that upload SARIF."
  - "Semgrep with `--baseline-commit` reports only what the PR introduced; the weekly run scans everything."
  - "A required check must always report; a path filter that skips it leaves the PR waiting forever."
  - "Handle old debt with baselines and reasoned inline suppressions, and review the suppression count."
---

## The gate

The pull request is where static analysis becomes policy. The checks run in parallel, each as its own **job**, and the branch protection rule lists them as **required status checks**. The merge button stays grey until all are green.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 196" role="img" aria-label="A pull request box on the left feeds four parallel jobs: lint, format and types; Semgrep; CodeQL; gitleaks. All four feed a merge allowed box on the right.">
    <defs><marker id="ip-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 97H221V22H281" marker-end="url(#ip-head)" />
    <path class="edge" d="M161 97H221V72H281" marker-end="url(#ip-head)" />
    <path class="edge" d="M161 97H221V122H281" marker-end="url(#ip-head)" />
    <path class="edge" d="M161 97H221V172H281" marker-end="url(#ip-head)" />
    <path class="edge" d="M481 22H521V97H561" marker-end="url(#ip-head)" />
    <path class="edge" d="M481 72H521V97H561" marker-end="url(#ip-head)" />
    <path class="edge" d="M481 122H521V97H561" marker-end="url(#ip-head)" />
    <path class="edge" d="M481 172H521V97H561" marker-end="url(#ip-head)" />
    <g class="node node--muted"><rect x="1" y="77" width="160" height="40" rx="8" /><text x="81" y="97">pull request</text></g>
    <g class="node node--proc"><rect x="281" y="2" width="200" height="40" rx="8" /><text x="381" y="22">lint, format, types</text></g>
    <g class="node node--proc"><rect x="281" y="52" width="200" height="40" rx="8" /><text x="381" y="72">Semgrep</text></g>
    <g class="node node--proc"><rect x="281" y="102" width="200" height="40" rx="8" /><text x="381" y="122">CodeQL</text></g>
    <g class="node node--proc"><rect x="281" y="152" width="200" height="40" rx="8" /><text x="381" y="172">gitleaks</text></g>
    <g class="node node--ok"><rect x="561" y="77" width="200" height="40" rx="8" /><text x="661" y="97">merge allowed</text></g>
  </svg>
  <figcaption>Four independent jobs; the merge waits for all of them</figcaption>
</figure>

## The workflow

Everything in one file, `.github/workflows/static-analysis.yml`. It builds on the tools of the earlier modules. Replace each `<full-40-char-sha>` with the commit SHA of the release you reviewed (the version stays in the comment), as the CI hardening in [the container course]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}) explains. The file passes `actionlint`.

{% raw %}
```yaml
name: static-analysis

on:
  pull_request:
  push:
    branches: [main]
  schedule:
    - cron: "17 3 * * 1"          # weekly: whole repository, newest rules

permissions:
  contents: read

concurrency:
  group: static-analysis-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint-and-types:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@<full-40-char-sha>   # v7
        with:
          persist-credentials: false
      - uses: actions/setup-python@<full-40-char-sha>   # v7
        with:
          python-version: "3.12"
          cache: pip
      - run: pip install -r requirements-dev.txt    # pins ruff, mypy, pre-commit and the app's libraries
      - name: format, lint, hygiene (the same hooks as on the laptop)
        run: SKIP=gitleaks pre-commit run --all-files --show-diff-on-failure
      - name: types
        run: mypy

  semgrep:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    container:
      image: semgrep/semgrep:1.190.0                 # better: pin the digest
    permissions:
      contents: read
      security-events: write
    steps:
      - uses: actions/checkout@<full-40-char-sha>   # v7
        with:
          fetch-depth: 0
          persist-credentials: false
      - name: scan
        env:
          EVENT: ${{ github.event_name }}
          BASE_SHA: ${{ github.event.pull_request.base.sha }}
        run: |
          git config --global --add safe.directory "$GITHUB_WORKSPACE"
          if [ "$EVENT" = pull_request ]; then
            semgrep scan --metrics=off --config rules/ --config p/python --error \
              --sarif-output=semgrep.sarif --baseline-commit "$BASE_SHA"
          else
            semgrep scan --metrics=off --config rules/ --config p/python --error \
              --sarif-output=semgrep.sarif
          fi
      - uses: github/codeql-action/upload-sarif@<full-40-char-sha>   # v4
        if: always() && hashFiles('semgrep.sarif') != ''
        with:
          sarif_file: semgrep.sarif
          category: semgrep

  codeql:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    permissions:
      contents: read
      actions: read
      security-events: write
    steps:
      - uses: actions/checkout@<full-40-char-sha>   # v7
        with:
          persist-credentials: false
      - uses: github/codeql-action/init@<full-40-char-sha>   # v4
        with:
          languages: python
          build-mode: none
          queries: security-extended
      - uses: github/codeql-action/analyze@<full-40-char-sha>   # v4
        with:
          category: "/language:python"

  secrets:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@<full-40-char-sha>   # v7
        with:
          fetch-depth: 0
          persist-credentials: false
      - name: gitleaks
        env:
          EVENT: ${{ github.event_name }}
          BASE_SHA: ${{ github.event.pull_request.base.sha }}
          HEAD_SHA: ${{ github.event.pull_request.head.sha }}
        run: |
          opts=()
          if [ "$EVENT" = pull_request ]; then opts=(--log-opts="$BASE_SHA..$HEAD_SHA"); fi
          docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:v8.30.1 \
            git /repo --redact --no-banner "${opts[@]}"
```
{% endraw %}

Why it looks like this:

| Choice | Reason |
|---|---|
| `permissions: contents: read` at the top, wider rights only on the jobs that upload results | a static check needs to read code, nothing more |
| `SKIP=gitleaks pre-commit run --all-files` | the **same** hooks as the laptop. The gitleaks hook looks only at *staged* changes, and in a fresh CI checkout nothing is staged, so it would find nothing. The `secrets` job does the real scan |
| `mypy` as its own step, with the app's dependencies installed | the type checker needs the libraries; the hook version is `pre-push` only |
| Semgrep: `--baseline-commit` on pull requests | report only findings the PR **introduced**; the push and weekly runs scan everything |
| `fetch-depth: 0` | `--baseline-commit` and the history scan need git history, not a one-commit checkout |
| CodeQL `build-mode: none` and `security-extended` | no build for Python; a wider query set than the default |
| `upload-sarif` with a `category` | results appear in the repository's code scanning alerts and as PR annotations. **SARIF** is the standard JSON format for static analysis results |
| `persist-credentials: false`, `timeout-minutes`, `concurrency` | no token left in the checkout, no hung job, no wasted run on a superseded push |
| gitleaks in Docker with a pinned tag | no third-party action to trust; on a PR it scans only the PR's commits |

> **Note:** a pull request from a fork gets a read-only token, so the SARIF upload cannot write alerts for it. Let the check still fail or pass from its exit code, and accept that code scanning annotations may be missing on fork PRs. Do not "fix" this with `pull_request_target`: the Securing pipelines section explains why that is dangerous.

> **Note:** a required check must always report. If a path filter or a skipped job means the check never runs, the PR waits forever. Keep the workflow unfiltered and make the work cheap, or add a final "all green" job that depends on the others and require only that one.

On GitLab CI the same pieces exist: a `.gitlab-ci.yml` job running `pre-commit run --all-files`, and the **SAST** templates (`include: template: Jobs/SAST.gitlab-ci.yml`) that run language-specific analyzers (with Semgrep-based ones among them). On Jenkins, the same commands in a `sh` step plus the Warnings Next Generation plugin to show findings.

## Living with the results

Findings arrive on day one, and the old ones will not all be fixed. Decide the policy before the first red build.

| Situation | Tool | How |
|---|---|---|
| Hundreds of old violations | **baseline** | Semgrep `--baseline-commit`; gitleaks `--baseline-path report.json` (a JSON report of known findings); ruff `--add-noqa`; mypy `ignore_errors` per module. Only new problems count, and the list can only shrink |
| One real false positive | **inline suppression with a reason** | `# noqa: S608  parameters are static`, `# nosemgrep: rule-id`, `# type: ignore[code]`, `# gitleaks:allow` |
| A rule that is always wrong | **tune or disable** the rule, in the config, in a reviewed PR | do not make everyone suppress it one line at a time |
| A new tool or rule pack | **report only** first | see the Trust module: count, tune, clean, then enforce |
| New rules, old code | **scheduled full scan** | the weekly job; findings become tickets, not red PRs |

Make suppressions visible and checkable: mypy's `strict` already reports a `# type: ignore` that no longer hides anything (`warn_unused_ignores`); in ruff, enabling the `PGH` and `RUF100` rule families flags blanket and stale `noqa` comments. Review the **suppression count** like any other metric.

Close the loop from the Trust module: once a month, read what was dismissed, what was ignored and what took the longest, and change a rule, a message or a threshold.

> **Key idea:** run each static check as its own required job in the pull request: same config as the hook, new findings only, results as annotations. Handle old debt with baselines and reasoned suppressions, and review the tool's dismissals regularly so the gate stays trusted.
