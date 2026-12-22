---
title: "Simple code"
order: 5
level: writing-code
summary: "Why simple code is safer code: flat control flow, no code for imagined futures, paying down debt, and refactoring without mixing in behavior changes."
topics: ["simplicity", "nesting", "YAGNI", "technical debt", "refactoring"]
takeaways:
  - "Bugs hide in rarely run paths like error branches, so simple code is a security tool, not only style."
  - "Guard clauses put each error next to its check and make a swapped error return impossible to hide."
  - "YAGNI: unused options like `Close(force bool)` bring untested paths and attack surface; generalize from two real cases."
  - "Keep technical debt visible and repaid with dashboards, linters and a regular cleanup slot."
  - "Never mix a refactoring and a functional change in one commit, and measure coverage before you refactor."
---

## Less code, fewer bugs

Every line is a place for a bug, and complex code hides bugs from reviewers and from tests. The bugs that cause outages and breaches often sit in rarely run paths: an error branch, an odd authorization case, a "temporary" workaround. Simplicity is a security and reliability tool, not only a style preference. The Understandability section looks at simple *designs*; this module is about everyday code.

## Flatten the nesting

Deep nesting pushes each `else` far from its `if`. Tests cover the happy path, and the error branches at the bottom get little attention. Can you spot the bug here?

```go
func handle(r *Request) error {
    if r.Encoding == "utf-8" {
        if r.User.Allowed("write") {
            return save(r)
        } else {
            return ErrWrongEncoding
        }
    } else {
        return ErrUnauthorized
    }
}
```

The two errors are swapped, so a caller who may not write is told the encoding is wrong, and a caller with bad encoding is told they are unauthorized. With **guard clauses** the error sits next to its check and the swap cannot hide:

```go
func handle(r *Request) error {
    if r.Encoding != "utf-8" {
        return ErrWrongEncoding
    }
    if !r.User.Allowed("write") {
        return ErrUnauthorized
    }
    return save(r)
}
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 290" role="img" aria-label="Left, nested code: a box for the encoding check contains a box for the permission check, which contains the save step. The else branch for the permission check sits inside the outer box and the else branch for the encoding check sits at the very bottom, both far from the check they belong to. Right, flat code: three stacked steps in order, reject bad encoding, reject unauthorized, save, each error next to its check.">
    <defs><marker id="simple-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M585 84V110" marker-end="url(#simple-head)" />
    <path class="edge" d="M585 154V180" marker-end="url(#simple-head)" />
    <text class="edge-label" x="185" y="272">nested: else far from its if</text>
    <text class="edge-label" x="585" y="272">flat: error next to check</text>
    <g class="node node--proc"><rect x="10" y="10" width="350" height="240" rx="10" /><text x="185" y="28">if encoding is utf-8</text></g>
    <g class="node node--call"><rect x="30" y="44" width="310" height="150" rx="10" /><text x="185" y="62">if user may write</text></g>
    <g class="node node--ok"><rect x="50" y="78" width="270" height="36" rx="8" /><text x="185" y="96">save</text></g>
    <g class="node node--muted"><rect x="50" y="130" width="270" height="36" rx="8" /><text x="185" y="148">else: wrong encoding</text></g>
    <g class="node node--muted"><rect x="30" y="206" width="310" height="34" rx="8" /><text x="185" y="223">else: unauthorized</text></g>
    <g class="node node--proc"><rect x="420" y="40" width="330" height="44" rx="8" /><text x="585" y="62">reject bad encoding</text></g>
    <g class="node node--call"><rect x="420" y="110" width="330" height="44" rx="8" /><text x="585" y="132">reject unauthorized</text></g>
    <g class="node node--ok"><rect x="420" y="180" width="330" height="44" rx="8" /><text x="585" y="202">save</text></g>
  </svg>
  <figcaption>In nested code the reader must keep every open condition in mind. In flat code each check is read once and then forgotten</figcaption>
</figure>

Other ways to flatten: return early, extract a well-named function from an inner block, and use a `switch` or lookup table instead of an `if` ladder.

## YAGNI: you are not going to need it

Developers often add options for a future that never comes. Say a `Close(force bool) error` method whose callers all pass `false` and ignore the result. The `force` path is untested and the error is never read, but they still have to be maintained, documented and secured. Until a second real use shows up, write `Close()` and leave out the rest.

Code added "just in case" brings:

- paths that nobody runs, so nobody tests,
- extra permissions and extra inputs for an attacker to reach,
- a design shaped by a guess. When the real second use arrives, you can generalize from two real cases instead.

## Pay down technical debt

`TODO` and `FIXME` comments are fine when they buy speed on a deadline, as long as there is a **process and time** to pay them back. Debt in error handling or in workarounds around other debt is the kind that turns into incidents. Ways to keep it visible:

| Tool | What it shows |
|---|---|
| dashboard of code-health numbers | count and age of TODOs, test coverage, complexity of the worst functions |
| linters | dead code, unused dependencies, language gotchas, often with auto-fix |
| alerts on thresholds | the dashboard moved to the wrong side |
| a regular slot for cleanup | fix-it weeks, or a fixed share of each sprint |
| recognition | cleanup work counted as real work in reviews |

## Refactor with a net

Refactoring is the main way to keep code simple, and it is most valuable for inherited code. Rules for doing it safely:

1. **Measure coverage first** and raise it where you will change code. High coverage raises confidence, but ran is not tested (see [Coverage]({{ site.baseurl }}{% link _cicd/06-05-coverage.md %}), including mutation testing). Fuzzing, covered in the Testing code section, helps with the paths your tests do not think of.
2. **Never mix a refactoring and a functional change in one commit.** Refactoring diffs are large and hard to read. If behavior also changes, a reviewer can easily miss the bug.
3. Prefer **mechanical, tool-driven** changes (rename, extract, codemod) and check the diff with the tests.
4. Land changes in small steps so each one can be reverted alone.

> **Key idea:** simple code has fewer places for bugs to hide. Flatten nesting, build only what you need now, keep technical debt visible and repaid, and keep refactoring commits free of behavior changes.
