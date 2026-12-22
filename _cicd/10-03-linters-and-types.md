---
title: "Linters & types"
order: 3
level: static-analysis
summary: "Formatter, linter and type checker with one config file: ruff and mypy as the worked example, adopting strict types on old code, and treating compiler warnings."
topics: ["ruff", "mypy", "formatter", "-Werror"]
takeaways:
  - "One config file in the repo feeds the editor, the hook and CI, so they never disagree."
  - "A formatter has no opinions to argue about: `ruff format` locally, `ruff format --check` in CI."
  - "Start the linter with rules that find real bugs; `--fix` applies only the safe fixes."
  - "Pin the linter version, or a CI that was green yesterday goes red with no code change."
  - "Tighten types with a ratchet: `strict = true` plus an override list you may shrink but never grow."
---

## One config, many callers

The fastest way to lose trust is two places that disagree: the editor says fine, the hook says no, CI says something else. So the rules live in **one file in the repository**, and every caller reads it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="A box on the left named pyproject.toml feeds three boxes on the right: the editor on save, the pre-commit hook and the CI job. All three read the same rules.">
    <defs><marker id="lt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 70H351V22H471" marker-end="url(#lt-head)" />
    <path class="edge" d="M251 70H471" marker-end="url(#lt-head)" />
    <path class="edge" d="M251 70H351V122H471" marker-end="url(#lt-head)" />
    <g class="node node--ok"><rect x="1" y="45" width="250" height="50" rx="8" /><text x="126" y="70">pyproject.toml</text></g>
    <g class="node node--proc"><rect x="471" y="2" width="290" height="40" rx="8" /><text x="616" y="22">editor, on save</text></g>
    <g class="node node--proc"><rect x="471" y="50" width="290" height="40" rx="8" /><text x="616" y="70">pre-commit hook</text></g>
    <g class="node node--proc"><rect x="471" y="102" width="290" height="40" rx="8" /><text x="616" y="122">CI job (the gate)</text></g>
  </svg>
  <figcaption>The config is the contract; editor, hook and CI are only ways to run it</figcaption>
</figure>

The examples use Python, with **ruff** (linter and formatter in one fast binary) and **mypy** (type checker). Other languages have the same trio: `gofmt` + `go vet` + `golangci-lint` for Go, `prettier` + `eslint` + `tsc --noEmit` for TypeScript, `rustfmt` + `clippy` for Rust.

```toml
# pyproject.toml
[tool.ruff]
line-length = 100
target-version = "py312"

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP", "S"]   # style, pyflakes, imports, bugbear, upgrades, security

[tool.ruff.lint.per-file-ignores]
"tests/**" = ["S101"]                       # asserts are fine in tests

[tool.mypy]
python_version = "3.12"
strict = true
files = ["app"]
```

## Formatter: no opinions allowed

A formatter has (almost) no options on purpose. Layout is decided by the tool, so it is never decided in a review. Run it on save and in the hook, and in CI only **check**:

```
ruff format .            # rewrites files (editor, hook)
ruff format --check .    # CI: exit 1 if any file would change
```

Do formatting changes in their **own commit** when you first adopt a formatter. Then add that commit's hash to a file named `.git-blame-ignore-revs` and run `git config blame.ignoreRevsFile .git-blame-ignore-revs`, so `git blame` skips it.

## Linter: pick rule sets, not everything

A linter has hundreds of rules. Turning on all of them is the noise problem from the last module. Start with the set that finds real bugs (unused names, undefined variables, bug patterns) and add families when the team asks for them.

```
$ ruff check --output-format=concise app/
app/db.py:1:1: I001 [*] Import block is un-sorted or un-formatted
app/db.py:2:1: E401 [*] Multiple imports on one line
app/db.py:2:8: F401 [*] `os` imported but unused
app/db.py:2:12: F401 [*] `sys` imported but unused
app/db.py:6:13: UP031 Use format specifiers instead of percent format
app/db.py:6:13: S608 Possible SQL injection vector through string-based query construction
Found 6 errors.
[*] 4 fixable with `--fix` (1 unsafe fix available with `--fix --unsafe-fixes`).
```

The `[*]` marks a finding with an automatic fix. The default output is longer and shows the code around each finding.

| Flag | Use |
|---|---|
| `--fix` | apply the **safe** automatic fixes (hook, local). "Unsafe" fixes may change behavior, so they need `--unsafe-fixes` and a review of the diff |
| `--output-format=github` | print findings as GitHub annotations on the changed lines |
| `--statistics` | count findings per rule: the numbers for a rollout |
| `--add-noqa` | add a `# noqa: RULE` to every current violation: the quick baseline for old code |

> **Note:** a linter version is part of your build. A new release adds rules and a CI that was green yesterday goes red with no code change. Pin the tool (a lockfile, or `rev:` in the hook file) and upgrade on purpose, in a pull request, with Renovate or Dependabot.

## Type checker: the strongest cheap check

Types catch whole bug classes with almost no false positives, because the code itself states what it means. On the sample file:

```
$ mypy
app/db.py:5: error: Function is missing a return type annotation  [no-untyped-def]
app/db.py:5: error: Function is missing a type annotation for one or more parameters  [no-untyped-def]
app/db.py:11: error: Unsupported operand types for + ("int" and "str")  [operator]
Found 3 errors in 1 file (checked 2 source files)
```

`strict = true` is the goal, but an old codebase cannot meet it overnight. Adopt in a **ratchet**: strict for everything new, a list of exceptions that only shrinks.

```toml
[tool.mypy]
strict = true

[[tool.mypy.overrides]]
module = "app.legacy.*"      # remove a module from this list when it is clean
ignore_errors = true
```

Review rule: you may delete lines from the override list, never add one. The same trick exists elsewhere: TypeScript's `strict` flag plus a few `// @ts-expect-error` lines; `pyright` can be set per-directory (`strict = ["app/new"]`). Typed third-party libraries and stubs are part of the setup: install the project's dependencies in the job that runs the checker, or it will report missing imports.

## The compiler is a static analyzer too

Compiled languages already analyze your code on every build. Use it:

- **Warnings are for a clean build.** Pick a policy. Either a check breaks the build or it is silent; a screenful of warnings nobody reads is worse than none. Go does this by design: an unused variable or import is a compile error.
- **Make warnings errors in CI, not on every laptop.** `-Werror` (C and C++), `cargo clippy -- -D warnings`, `go vet ./...`. A new compiler version adds warnings, and you do not want it to block someone who just updated their toolchain; in CI you control the version.
- **Enable a new compiler check only after the cleanup**, so you never break builds for code that was fine yesterday.

> **Key idea:** keep one config file that the editor, the hook and CI all read, a formatter that decides layout, a short linter rule set that finds real bugs, and a type checker you tighten step by step with a ratchet that only moves one way. Pin the tool versions.
