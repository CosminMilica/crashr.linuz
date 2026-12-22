---
title: "Static analysis"
order: 7
level: testing-code
summary: "Tools that find bugs by reading code without running it: pattern checkers, data-flow and taint analysis, abstract interpretation, and where in the workflow each belongs."
topics: ["static analysis", "linters", "abstract interpretation", "taint analysis"]
takeaways:
  - "Static analysis checks code without running it and finds bugs in untested paths; every tool trades false positives against misses."
  - "Linters match patterns on the AST and often offer an automatic fix."
  - "Taint analysis follows a value from a source like an HTTP parameter to a sink like a SQL call without a sanitizer."
  - "Abstract interpretation tracks all possible values, such as `[2, 20]`, and can prove an index is always in bounds."
  - "Run cheap checks on every edit, precise ones in review, deep ones nightly, and block merges only on rules developers trust."
---

## Reading code with a machine

**Static analysis** inspects the source (or the compiled program) without executing it. A tool parses the code, builds a model of it, and checks that model against rules. It finds bugs in paths no test has run, and it can run at the moment of writing, long before a merge.

The price is a hard limit: for any interesting property, no algorithm can decide perfectly whether an arbitrary program breaks it. So every tool chooses a side:

| Choice | Result |
|---|---|
| warn only when nearly certain | few false positives, some real bugs missed (false negatives) |
| warn on anything possible | few misses, but a flood of false alarms that people learn to ignore |

The CI/CD course covers running such tools and keeping developers' trust: [The toolbox]({{ site.baseurl }}{% link _cicd/10-01-the-toolbox.md %}), [Trust]({{ site.baseurl }}{% link _cicd/10-02-trust.md %}) and [SAST and secrets]({{ site.baseurl }}{% link _cicd/10-05-sast-and-secrets.md %}) (Semgrep, CodeQL, secret scanning). This module is about what the techniques can and cannot prove.

## A ladder of depth

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="Four kinds of static analysis from shallow and fast to deep and slow. Linters and compiler warnings match syntax patterns in seconds. Type and pattern checkers match structure in a build. Data-flow and taint analysis follow values across functions in minutes. Abstract interpretation and formal proof reason about all executions and take hours.">
    <defs><marker id="sa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M178 52H196" marker-end="url(#sa-head)" />
    <path class="edge" d="M364 52H382" marker-end="url(#sa-head)" />
    <path class="edge" d="M550 52H568" marker-end="url(#sa-head)" />
    <g class="node node--muted"><rect x="2" y="24" width="174" height="56" rx="8" /><text x="89" y="52">linters</text></g>
    <g class="node node--proc"><rect x="198" y="24" width="164" height="56" rx="8" /><text x="280" y="52">AST patterns</text></g>
    <g class="node node--call"><rect x="384" y="24" width="164" height="56" rx="8" /><text x="466" y="52">data flow, taint</text></g>
    <g class="node node--ok"><rect x="570" y="24" width="168" height="56" rx="8" /><text x="654" y="52">abstract interp.</text></g>
    <text class="edge-label" x="89" y="104">syntax, style</text>
    <text class="edge-label" x="280" y="104">one function</text>
    <text class="edge-label" x="466" y="104">across functions</text>
    <text class="edge-label" x="654" y="104">all executions</text>
    <text class="edge-label" x="89" y="148">seconds: editor</text>
    <text class="edge-label" x="280" y="148">a build: review</text>
    <text class="edge-label" x="466" y="148">minutes: PR</text>
    <text class="edge-label" x="654" y="148">hours: nightly</text>
    <text class="edge-label" x="370" y="206">more depth: more cost, more setup, more to tune</text>
  </svg>
  <figcaption>Shallow checks scale to any codebase and run constantly; deep checks find subtler bugs and run less often</figcaption>
</figure>

### Linters and pattern checkers

They match shapes in the **abstract syntax tree** (AST): the tree a compiler builds from the source. Rules are cheap to write, so teams add their own. Good examples are compiler warnings, `clang-tidy`, `go vet`, Clippy for Rust, `pylint` and `ruff`, Error Prone and SpotBugs for Java. `go vet` on a few lines:

```go
var mu sync.Mutex
copyMu := mu                          // go vet: assignment copies lock value
fmt.Printf("%d items\n", "three")     // go vet: format %d has arg of wrong type string
```

Many checkers attach a suggested **fix** (`clang-tidy --fix`, `ruff --fix`, `golangci-lint --fix`), which is how a codebase is migrated mechanically, for instance replacing `NULL` with `nullptr`. Most pattern findings are style, but the same machinery catches real bugs: `sizeof` of a pointer used as a buffer length, a lock copied by value, a wrong integer type compared with a constant.

### Data flow and taint analysis

These follow values across statements and function calls: "this string came from an HTTP parameter (a **source**) and reaches a SQL call (a **sink**) without passing a sanitizer". That finds injection, path traversal, use of freed or null pointers and unchecked errors. Examples: the Clang Static Analyzer, CodeQL, Semgrep (taint mode), Go's `govulncheck` for reachability of known vulnerable functions. They cost more time and need query tuning.

### Abstract interpretation

Instead of tracking one concrete value, track a **summary of all possible values** at each point of the program. With an *interval* summary, a variable that takes the values 2, 4, ... 20 is recorded as `[2, 20]`. The tool then proves things such as "this index is always inside the array" for every execution, with no test.

The summary is an over-approximation, so a question like "can this ever be 11?" gets a false alarm: `[2, 20]` contains 11 even though the program never produces it. More precise domains reduce false alarms and cost more time. The analysis works on the program's control-flow graph, which is also what coverage-guided fuzzers use to track coverage.

| Tool | Languages / use |
|---|---|
| Frama-C (with the Eva plug-in) | C: runtime errors, assertion violations |
| Infer | Java, C, C++, Objective-C: null dereference, leaks, resource misuse; built for diff-time analysis |
| Astrée, Polyspace | C/C++ in safety-critical embedded software (avionics, automotive) |

Deep analysers are slow, so teams run them nightly, before a release, or only on the changed functions in a review while reusing results for the rest.

## Where it runs

Put each tool where its speed and noise fit:

| Where | What | Rule of thumb |
|---|---|---|
| editor and pre-commit | formatters, fast linters | sub-second to seconds, no setup |
| code review | pattern checkers and fast taint checks on the **changed lines** | precise: a warning must be likely and easy to fix |
| main branch, nightly | deeper analysis, full-repo taint queries | tolerate more noise, triage once a day |
| release gate | the strictest analysis for safety-critical or high-risk code | slowest, may need a human to sign off |

Developers accept a check that is usually right. Surface the findings during review, where people already judge suggestions, and give reviewers a "not useful" button so the noisiest rules can be switched off. Block the merge only on rules you trust: a failure the developer cannot fix is a failure they will route around.

## Two related ideas

- **Symbolic and concolic execution** run the program on a real input and, in parallel, collect the conditions along the path as a formula. A solver then asks "what input takes the other branch?" and produces it, so the tool systematically covers paths that random mutation would not reach. KLEE is the best-known tool; it works best on small programs. Hybrid fuzzers use the idea to get past hard checks.
- **Reverse engineering**: analysis also works on binaries with no source. A disassembler (machine code to assembly) and a decompiler (to C-like source) such as Ghidra help a security engineer understand a suspicious or closed-source program.

> **Key idea:** static analysis trades certainty for reach. Cheap pattern checkers run on every edit, deeper data-flow and abstract-interpretation tools run less often, and each placement is chosen so the warnings stay precise enough to be believed.
