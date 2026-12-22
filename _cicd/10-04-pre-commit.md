---
title: "pre-commit"
order: 4
level: static-analysis
summary: "A working .pre-commit-config.yaml: fast checks on the staged files before a commit exists. What belongs in the hook, what does not, and why CI must repeat it."
topics: ["pre-commit", "git hooks", "autoupdate", "--no-verify"]
takeaways:
  - "`.pre-commit-config.yaml` lives in the repo; run `pre-commit install` once per clone to activate it."
  - "Pin every `rev`: a hook is third-party code running on each developer machine."
  - "A hook that modifies files fails the first run on purpose; review the diff, `git add`, commit again."
  - "Keep commit hooks to seconds: format, fast lint, staged secret scan; put type checks on `pre-push`."
  - "A hook is client-side and skippable (`--no-verify`), so CI runs `pre-commit run --all-files` as the real rule."
---

## Why a hook

A pull request that fails on a missing newline costs the author a round trip: push, wait for CI, read the log, fix, push again. A **git hook** runs the same check in the seconds before the commit is created. The `pre-commit` tool (the name of both the tool and the hook it installs) makes hooks shareable: the list of checks lives in the repository, and each check comes from a versioned repository of its own.

Git itself only offers the raw mechanism, a script in `.git/hooks/` that is not part of the repository. `pre-commit` solves the distribution problem: a config file you commit, one install command per clone, and isolated environments for each tool, so the hook does not need the tool on your `PATH`. (Alternatives with the same job: Husky and lint-staged in JavaScript projects, Lefthook, or `core.hooksPath` with your own scripts.)

## A working config

This file sits at the root as `.pre-commit-config.yaml`. The tool names, hook ids and keys were checked; the `rev` values are examples, so let `pre-commit autoupdate` write the current ones.

```yaml
# .pre-commit-config.yaml
default_install_hook_types: [pre-commit, pre-push]
minimum_pre_commit_version: "4.0.0"

repos:
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v6.0.0
    hooks:
      - id: check-yaml
      - id: check-merge-conflict
      - id: check-added-large-files
      - id: detect-private-key
      - id: end-of-file-fixer
      - id: trailing-whitespace

  - repo: https://github.com/astral-sh/ruff-pre-commit
    rev: v0.17.8
    hooks:
      - id: ruff-check
        args: [--fix, --exit-non-zero-on-fix]
      - id: ruff-format

  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.30.1
    hooks:
      - id: gitleaks

  - repo: local
    hooks:
      - id: mypy
        name: mypy
        entry: mypy
        language: system
        types: [python]
        pass_filenames: false
        stages: [pre-push]
```

Read it top to bottom:

| Key | Meaning |
|---|---|
| `repos` | list of hook sources. Each has a `repo` URL and a `rev` (a tag or commit) |
| `rev` | the exact version of that hook repository. **Pin it**: the hook is code that runs on every developer's machine |
| `hooks: - id:` | which hooks to use from that repository |
| `args` | extra command-line options for the tool. `--fix` lets ruff repair what it can; `--exit-non-zero-on-fix` still fails the commit, so you review the change |
| `repo: local` | a hook defined here, not downloaded. `entry` is the command, `language: system` means "run what is on my `PATH`" (here mypy from the project's own environment, so it sees the installed libraries) |
| `types: [python]` | only run on staged Python files (other filters: `files:` and `exclude:` regexes) |
| `pass_filenames: false` | the checker wants the whole project, not a file list (type checkers do) |
| `stages: [pre-push]` | run on `git push` instead of `git commit`, for checks that take a bit longer |
| `default_install_hook_types` | which git hooks `pre-commit install` sets up: with both listed, one command installs the commit and the push hook |

## Daily use

```
pip install pre-commit        # or: uv tool install pre-commit, brew install pre-commit
pre-commit install            # once per clone: writes the git hooks
git commit -m "..."           # hooks run on the staged files
pre-commit run --all-files    # every file, not just staged ones (first adoption, CI)
pre-commit run ruff-check --files app/db.py   # one hook, one file
pre-commit autoupdate         # bump every rev to the latest tag
pre-commit autoupdate --freeze   # write commit SHAs instead of tags
```

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 138" role="img" aria-label="Five boxes left to right: git commit, hooks, commit, git push, same hooks again in CI. Under the hooks box, a box says fix and retry: a solid arrow goes down from hooks labelled fails, and a dashed arrow goes from fix and retry back to git commit.">
    <defs><marker id="pc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M133 22H158" marker-end="url(#pc-head)" />
    <path class="edge" d="M290 22H315" marker-end="url(#pc-head)" />
    <path class="edge" d="M447 22H472" marker-end="url(#pc-head)" />
    <path class="edge" d="M604 22H629" marker-end="url(#pc-head)" />
    <path class="edge" d="M224 42V92" marker-end="url(#pc-head)" />
    <path class="edge" d="M158 112H67V42" stroke-dasharray="6 5" marker-end="url(#pc-head)" />
    <text class="edge-label" x="262" y="72">fails</text>
    <g class="node node--muted"><rect x="1" y="2" width="132" height="40" rx="8" /><text x="67" y="22">git commit</text></g>
    <g class="node node--proc"><rect x="158" y="2" width="132" height="40" rx="8" /><text x="224" y="22">hooks</text></g>
    <g class="node node--proc"><rect x="315" y="2" width="132" height="40" rx="8" /><text x="381" y="22">commit</text></g>
    <g class="node node--muted"><rect x="472" y="2" width="132" height="40" rx="8" /><text x="538" y="22">git push</text></g>
    <g class="node node--ok"><rect x="629" y="2" width="132" height="40" rx="8" /><text x="695" y="22">same in CI</text></g>
    <g class="node node--call"><rect x="158" y="92" width="132" height="40" rx="8" /><text x="224" y="112">fix, re-add</text></g>
  </svg>
  <figcaption>A failed hook stops the commit; CI runs the same hooks as the backstop</figcaption>
</figure>

What a failing commit looks like (ruff fixed two things and the formatter rewrote the file, so the commit stops):

```
$ git commit -m first
ruff check...............................................................Failed
- hook id: ruff-check
- exit code: 1
- files were modified by this hook

Found 2 errors (2 fixed, 0 remaining).

ruff format..............................................................Failed
- hook id: ruff-format
- files were modified by this hook

1 file reformatted, 1 file left unchanged
$ git add -A && git commit -m first     # second try: both hooks Passed
```

A hook that **modifies** files always fails the first run on purpose: what you commit must be what the hook saw. Look at the diff, `git add`, commit again.

## What belongs in a hook

| Put it in the hook | Keep it out |
|---|---|
| formatter, fast lint, whitespace and merge-marker checks | a full test suite |
| secret scan of the **staged** changes | whole-history scans, SAST over the repository |
| checks on files only (YAML, JSON, TOML syntax) | anything that needs network, a database or a running service |
| a type check, but on `pre-push` | anything over about ten seconds on commit |

Rule of thumb: if developers start typing `--no-verify`, the hook is too slow or too noisy. Fix the hook, do not argue with the people.

## The hook is a convenience, CI is the rule

A hook is **client-side**. It exists only after `pre-commit install`, and anyone can bypass it for one commit with `git commit --no-verify` or `SKIP=mypy git commit`. A new clone, a web-editor commit or a bot never runs it. So never rely on it for security or policy. Run the same config in CI, where nobody can skip it:

```
pre-commit run --all-files --show-diff-on-failure
```

That is one source of truth for "what is checked". (The hosted service pre-commit.ci does the same and can push the fixes back to a pull request.)

> **Note:** hooks are third-party code on your developers' laptops. Pin each `rev`, prefer well-known publishers, and use `pre-commit autoupdate --freeze` if you want commit SHAs instead of tags that can move. Review the update PR like any dependency bump.

> **Key idea:** put cheap, deterministic checks in `.pre-commit-config.yaml` so mistakes die in seconds on the laptop, and run the same file in CI as the check nobody can skip. Pin every `rev`; keep slow checks out of the commit hook.
