---
title: "SAST & secrets"
order: 5
level: static-analysis
summary: "Security-focused static analysis: pattern rules and taint tracking with Semgrep, deep queries with CodeQL, and scanning files and history for secrets with gitleaks and trufflehog."
topics: ["SAST", "Semgrep", "CodeQL", "gitleaks"]
takeaways:
  - "SAST follows data from a source to a sink; a sanitizer on the path breaks the finding."
  - "Semgrep is fast with short YAML rules; a plain pattern misses split statements, taint mode catches them."
  - "CodeQL builds a database first: slower, but deeper cross-file dataflow and native GitHub alerts."
  - "Scan secrets at three layers: hook, CI and the server with push protection."
  - "A pushed secret is burned: revoke and rotate first; deleting the commit does not help."
---

## From lint to SAST

A linter looks at one line or one function and asks "is this a known bad shape?" A **SAST** tool (static application security testing) goes further: it follows **data**. The classic question is: can a value from outside the program (a request parameter, a file, an environment variable) reach a dangerous call (a SQL query, a shell command, a file path) without being cleaned on the way?

Terms you will meet:

| Term | Meaning |
|---|---|
| **Source** | where untrusted data enters (`request.args.get(...)`) |
| **Sink** | a call where untrusted data does harm (`conn.execute(...)`, `os.system(...)`) |
| **Sanitizer** | a step that makes the data safe for that sink (`int(...)`, a query parameter binding) |
| **Taint tracking** | following data from sources to sinks, through assignments and calls |
| **Finding** | a path from source to sink that no sanitizer breaks |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 138" role="img" aria-label="Top row: a source box request.args.get passes through a variable name and a build SQL string step to a sink box conn.execute. These are the steps of a tainted flow that is reported. Bottom row: a box saying int in between, no finding, reached by a dashed arrow from the source and a dashed arrow to the sink: a sanitizer ends the flow.">
    <defs><marker id="sa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 22H235" marker-end="url(#sa-head)" />
    <path class="edge" d="M325 22H379" marker-end="url(#sa-head)" />
    <path class="edge" d="M559 22H613" marker-end="url(#sa-head)" />
    <path class="edge" d="M91 42V112H235" stroke-dasharray="6 5" marker-end="url(#sa-head)" />
    <path class="edge" d="M559 112H687V42" stroke-dasharray="6 5" marker-end="url(#sa-head)" />
    <g class="node node--call"><rect x="1" y="2" width="180" height="40" rx="8" /><text x="91" y="22">request.args.get</text></g>
    <g class="node node--muted"><rect x="235" y="2" width="90" height="40" rx="8" /><text x="280" y="22">name</text></g>
    <g class="node node--muted"><rect x="379" y="2" width="180" height="40" rx="8" /><text x="469" y="22">build SQL string</text></g>
    <g class="node node--call"><rect x="613" y="2" width="148" height="40" rx="8" /><text x="687" y="22">conn.execute</text></g>
    <g class="node node--ok"><rect x="235" y="92" width="324" height="40" rx="8" /><text x="397" y="112">int(...) in between: no finding</text></g>
  </svg>
  <figcaption>Top: untrusted data reaches a sink, so the tool reports it. Bottom: a sanitizer on the path ends the flow</figcaption>
</figure>

Tools differ in how deep they look:

- **Pattern matching** (the simplest): a code shape, like "a call to `execute` whose argument is built with `%`". Fast, easy to write, misses anything split over several statements.
- **Taint analysis**: follows data inside a function and, in stronger tools, across functions and files. More findings that matter, slower, more tuning.

## Semgrep

**Semgrep** reads code with patterns that look like the code itself, and runs in seconds. Rules are YAML, so a team can write one after a bug. A pattern rule:

```yaml
# rules/sql.yml
rules:
  - id: sqlite-string-format
    languages: [python]
    severity: ERROR
    message: Build SQL with query parameters, not string formatting.
    pattern: $CONN.execute($Q % $X)
```

It flags `conn.execute("... %s" % x)`. It does **not** flag code that first builds the string in a variable and then passes it: the pattern sees one expression only. For that, use taint mode:

```yaml
# rules/sql-taint.yml
rules:
  - id: sql-injection-from-request
    mode: taint
    languages: [python]
    severity: ERROR
    message: User input reaches a SQL query without parameters.
    pattern-sources:
      - pattern: request.args.get(...)
    pattern-sinks:
      - pattern: $CONN.execute($Q)
    pattern-sanitizers:
      - pattern: int(...)
```

Run on a test file with two functions (one builds the query by string concatenation from `request.args`, the other passes the value through `int(...)` first), it reports only the first one. That is the whole point of a sanitizer.

```
semgrep scan --config rules/ --error app/          # local rules, exit 1 on findings
semgrep scan --config p/python --error app/        # a ruleset from the public registry
semgrep scan --metrics=off ...                     # no usage data sent
semgrep scan --sarif-output=semgrep.sarif ...      # file that GitHub can show as alerts
```

The `p/...` names are rule packs from Semgrep's registry (for example `p/default` and `p/security-audit`; list them on semgrep.dev). Read the licence terms of the packs you use before putting them into commercial CI. Writing your own rules for your own APIs ("never call `legacy_auth()`", "always use our HTTP client wrapper") is where a pattern tool pays off most.

## CodeQL

**CodeQL** (GitHub) first builds a **database** that represents the code as relational data, then runs **queries** written in the QL language against it. The queries come in packs; the usual choices are the default suite, `security-extended` (more rules, more noise) and `security-and-quality`. Compared with Semgrep: slower (minutes), deeper dataflow across files, a larger set of ready-made security queries, and harder to write your own.

| | Semgrep | CodeQL |
|---|---|---|
| Speed | seconds | minutes (builds a database) |
| Custom rules | short YAML, readable by anyone | QL queries: a learning curve |
| Depth | patterns, taint (depth depends on edition) | strong cross-file dataflow |
| Results in GitHub | upload SARIF | native code scanning alerts |
| Cost | open-source engine; paid platform | free for public repositories; private repositories need GitHub Code Security |

Two ways to switch it on in GitHub: **default setup** (a repository setting; GitHub picks languages and runs it on pull requests, pushes and a schedule) or an **advanced workflow** file you own (the next module has one). A language like Python or JavaScript needs no build. Compiled ones need a build step, or a no-build mode where the tool supports it.

Other names, same family: Bandit (Python), gosec (Go), SonarQube, and commercial products (Snyk Code, Checkmarx and others). Choose by language coverage, how the results reach reviewers, and cost, not by feature lists.

> **Note:** SAST output is a list of leads, not verdicts. Triage each new rule: true and fixed, true but accepted (suppress with a reason), or false (fix or drop the rule). Block merges only on high-severity, high-confidence findings and report the rest on a dashboard.

## Secrets in the code

A key in a repository is a vulnerability that anyone with read access (and, for a public repo, the whole internet) can use at once. Three layers:

| Layer | Tool | What it does |
|---|---|---|
| **Staged diff** | gitleaks in `pre-commit` | stops the key before it is in history |
| **Every pull request, plus history** | gitleaks or trufflehog in CI | catches what the hook missed |
| **The server** | GitHub secret scanning with **push protection** | rejects a push that contains a known token format; also scans the existing history of a repository it is enabled for |

**gitleaks** matches rules (regular expressions plus an entropy check) against files or git history:

```
gitleaks git .                    # scan the commit history of the repo in .
gitleaks git --staged .           # only what is staged (what the hook does)
gitleaks dir ./config             # plain files, no git needed
gitleaks git . --redact           # print the finding without printing the secret
```

It exits with code 1 when it finds something, which fails the job. For a deliberate false alarm (an example key in documentation), put a `gitleaks:allow` comment on that line, or list the finding's fingerprint in a `.gitleaksignore` file. A `.gitleaks.toml` adds your own rules and allowlists. (Older articles show `gitleaks detect` and `gitleaks protect`: those are the old command names for `git`.)

**trufflehog** goes one step further: for many token types it **verifies** the secret by calling the provider's API to see whether it is still live. A verified finding is an emergency; an unverified one may be an old, revoked key. In CI you can fail only on verified (and unknown) results:

```
trufflehog git file://. --since-commit main --results=verified,unknown --fail
```

> **Note:** a secret that was pushed is **burned**. Deleting it in the next commit does not help: it is in history, forks, clones and CI caches. Order of work: **revoke and rotate** the credential, check the provider's logs for use, and only then (optional) rewrite history. How to avoid having long-lived secrets in the first place (OIDC, a secrets manager) belongs to the Securing pipelines section.

> **Key idea:** SAST follows data from sources to sinks: Semgrep for fast, writable rules, CodeQL for deep dataflow in GitHub. Block only on findings you trust, and scan for secrets at three layers: the hook, CI and the server. A leaked secret means rotate first.
