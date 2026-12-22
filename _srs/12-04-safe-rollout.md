---
title: "Safe rollout"
order: 4
level: writing-code
summary: "How to build safe libraries developers adopt: fast compile-time feedback, small APIs, reviewed exemptions, and a step-by-step migration of legacy code."
topics: ["adoption", "static checks", "migration", "exemptions"]
takeaways:
  - "Ban risky patterns with compiler plug-ins, linters or Semgrep rules, and make them fire while the developer is typing."
  - "Prefer simple, explainable checks and offer an automatic fix, since findings needing long data-flow study get argued with."
  - "Keep the safe library small and easy for common cases; repeated exemptions are the roadmap for the next feature."
  - "Migrate legacy code in steps: tolerate old callers, block new ones, and delete the old API at the end."
  - "One legacy conversion function per type like `fromLegacyString(s)` gives one thing to watch instead of every old API."
---

## Feedback must be fast

Not every property fits in an API. You cannot change the browser's DOM, and some risks (a call to a banned function) have no type to hang on. For these, add **checks that ban risky patterns**: compiler plug-ins such as Error Prone (Java), linter rules (ESLint `no-restricted-syntax`, `forbidigo` for Go, `clippy::disallowed_methods` for Rust) or custom Semgrep and CodeQL rules. See [Linters and types]({{ site.baseurl }}{% link _cicd/10-03-linters-and-types.md %}) and [SAST and secrets]({{ site.baseurl }}{% link _cicd/10-05-sast-and-secrets.md %}) for running them.

When the check fires matters as much as what it checks:

| Where the check fires | Developer reaction |
|---|---|
| compiler error or editor underline | fixes it now, with full context, like a typo |
| pre-commit hook or CI job | annoyed but still close to the code |
| code review | "now I must redesign my finished change" |
| a report weeks later | ignored or argued with |

Prefer simple, explainable checks (a banned call, a wrong type) over clever whole-program analyses. A finding that needs ten minutes of data-flow study to understand will be argued with. A type error that says "use `Bind`, not string concatenation" gets fixed. If you can, ship an **automatic fix** as a starting point: even if the result does not compile yet, the developer sees what to do.

## Libraries people choose

A safe library only works if developers use it. Keep it small:

- Start with the common use cases and make them easy. A simple library is easy to document, explain and use.
- Offer several tools if the jobs differ. A full template engine for pages and a small builder for short snippets are both fine, if they enforce the same contract.
- Route rare cases through the reviewed escape hatch from the last module, and watch what people ask for. Repeated exemptions are the roadmap for the next feature.
- Count exemptions. A shrinking list means the library is working.

> **Note:** the strongest evidence is for new code. A framework designed from day one around safe HTML types reported about a hundred times fewer XSS bugs than apps without them, and the few bugs that remained came from parts that bypassed the types. Retrofitting old code is harder, so plan the migration.

## Migrating legacy code

You often cannot fix a whole codebase at once: code lives in several repositories, owners have other work, and one change touching ten apps is brittle. Do it in steps and let new code lead:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 110" role="img" aria-label="Four migration steps in a row. One: add the safe API next to the old one. Two: tag every legacy caller of the unsafe API. Three: block new uses of the unsafe API in the build. Four: migrate the remaining callers one team at a time and delete the old API.">
    <defs><marker id="rollout-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 40H200" marker-end="url(#rollout-head)" />
    <path class="edge" d="M370 40H390" marker-end="url(#rollout-head)" />
    <path class="edge" d="M560 40H580" marker-end="url(#rollout-head)" />
    <text class="edge-label" x="95" y="100">overload or new type</text>
    <text class="edge-label" x="285" y="100">allow-list or annotation</text>
    <text class="edge-label" x="475" y="100">CI check or lint</text>
    <text class="edge-label" x="665" y="100">one team at a time</text>
    <g class="node node--proc"><rect x="10" y="10" width="170" height="60" rx="8" /><text x="95" y="30">add safe</text><text x="95" y="52">API</text></g>
    <g class="node node--proc"><rect x="200" y="10" width="170" height="60" rx="8" /><text x="285" y="30">tag legacy</text><text x="285" y="52">callers</text></g>
    <g class="node node--call"><rect x="390" y="10" width="170" height="60" rx="8" /><text x="475" y="30">block new</text><text x="475" y="52">unsafe uses</text></g>
    <g class="node node--ok"><rect x="580" y="10" width="170" height="60" rx="8" /><text x="665" y="30">migrate and</text><text x="665" y="52">delete old</text></g>
  </svg>
  <figcaption>Old callers are tolerated, new ones are blocked, so the codebase drifts to the safe API on its own</figcaption>
</figure>

For example, given `doQuery(String sql)`, add an overload `doQuery(SafeQuery q)`. Mark the old one restricted so only callers carrying a `LegacyUnsafeAllowed` annotation may use it, and annotate all existing callers in one mechanical commit. A CI check then rejects any new call. When only a few callers are left, clean them by hand. At that point the codebase is immune to that bug class by design.

A second trick is **one legacy conversion function** per type, for example `fromLegacyString(s)` that turns any string into the safe type. Replace every unsafe call with it. There are far fewer types than functions that consume them, so you only have to restrict and watch one function per type, instead of every old API. Later, remove the conversion function as callers are fixed.

These steps need broad agreement. In a large organization, build it first: code owners are far more willing to accept a tool-made change when they were part of the plan. A mono-repository and automated refactoring tools (Clang-based tools, OpenRewrite, `gofmt -r`, `codemod`) make wide changes cheaper. Without them, rely on staged rollout and owners.

> **Key idea:** a safe API wins when its errors show up while typing, it covers the common cases simply, exceptions are reviewed, and old code is migrated in steps: tolerate old callers, block new ones, delete the old API at the end.
