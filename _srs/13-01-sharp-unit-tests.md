---
title: "Sharp unit tests"
order: 1
level: testing-code
summary: "Unit tests as a security and reliability tool: test the hostile and extreme inputs, pin every bug with a regression test, make code testable, and check the tests with mutants."
topics: ["unit tests", "regression tests", "test vectors", "testability"]
takeaways:
  - "Happy-path tests prove the feature works; write the hostile cases too: zero, max, empty, wrong user, dependency timeout."
  - "`used+req > limit` wraps on huge values; write it as `req > limit-used` and test the overflow case."
  - "For access control, test every rule and every denial; letting the right person in says nothing about keeping the wrong one out."
  - "Every bug report gets a failing test first, then the fix, so the bug cannot return in a later refactor."
  - "Check that tests can fail: flip a condition to `true` or run mutation testing, and borrow expert suites like Wycheproof."
---

## Why tests belong in a security course

No team writes perfect code. A missed edge case is a data-corruption bug, an outage or a vulnerability, and often the same line is all three. Testing is the cheapest way to catch it before a release, and the only way to catch it in a system you cannot patch quickly (firmware, devices, signed releases).

The general craft of unit tests (size and scope, the test pyramid, doubles, coverage) is already covered in the CI/CD course: start with [Size and scope]({{ site.baseurl }}{% link _cicd/06-02-size-and-scope.md %}) and [Test doubles]({{ site.baseurl }}{% link _cicd/08-01-seams.md %}). This section adds the security and reliability angle: what to test, and which tools find what tests miss.

<figure class="flow" style="--w: 764px">
  <svg viewBox="0 0 764 200" role="img" aria-label="Five test techniques. Unit tests and integration tests check inputs a person chose. Sanitizers check hidden memory and thread errors while those tests run. Fuzzing invents inputs. Static analysis and formal methods reason about all inputs without running the program. Cost and depth grow from left to right.">
    <defs><marker id="sut-ladder" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M143 50H156" marker-end="url(#sut-ladder)" />
    <path class="edge" d="M298 50H311" marker-end="url(#sut-ladder)" />
    <path class="edge" d="M453 50H466" marker-end="url(#sut-ladder)" />
    <path class="edge" d="M608 50H621" marker-end="url(#sut-ladder)" />
    <g class="node node--proc"><rect x="2" y="26" width="140" height="48" rx="8" /><text x="72" y="50">unit tests</text></g>
    <text class="edge-label" x="72" y="100">inputs you chose</text>
    <g class="node node--proc"><rect x="157" y="26" width="140" height="48" rx="8" /><text x="227" y="50">integration</text></g>
    <text class="edge-label" x="227" y="100">real parts</text>
    <g class="node node--call"><rect x="312" y="26" width="140" height="48" rx="8" /><text x="382" y="50">sanitizers</text></g>
    <text class="edge-label" x="382" y="100">memory errors</text>
    <g class="node node--call"><rect x="467" y="26" width="140" height="48" rx="8" /><text x="537" y="50">fuzzing</text></g>
    <text class="edge-label" x="537" y="100">inputs it invents</text>
    <g class="node node--ok"><rect x="622" y="26" width="140" height="48" rx="8" /><text x="692" y="50">static, formal</text></g>
    <text class="edge-label" x="692" y="100">all inputs</text>
    <text class="edge-label" x="382" y="152">left: fast, run on every change</text>
    <text class="edge-label" x="382" y="178">right: slower and deeper, often nightly or continuous</text>
  </svg>
  <figcaption>This section, left to right: each technique sees something the previous one cannot</figcaption>
</figure>

## Test the hostile input

Happy-path tests prove the feature works. Security and reliability bugs live at the edges, so write cases an attacker or a bad day would produce:

| Class | Example cases |
|---|---|
| numbers | zero, negative, maximum value, one past the limit, sums that overflow |
| sizes | empty, one element, exactly at the limit, far over the limit |
| text | empty, very long, invalid UTF-8, embedded NUL, quotes and path separators |
| identity | the wrong user, the right user with the wrong role, no user at all |
| state | repeated request, request out of order, resource already gone |
| failure | the dependency returns an error or times out: does the code fail closed? |

A concrete case. A quota service grants storage to a team if `used + req <= limit`. The obvious tests (fits, exact, over) pass. The hostile one does not:

```go
func Grant(used, req, limit uint64) (uint64, error) {
	if used+req > limit { // wraps around when req is huge
		return used, errors.New("over quota")
	}
	return used + req, nil
}
```

The test case `{"wraps", 10, math.MaxUint64, 100, wantErr: true}` fails: the sum wraps to 9, which is under the limit, so a request for 18 quintillion bytes is granted. Fix by rearranging so nothing can overflow:

```go
if used > limit || req > limit-used {
	return used, errors.New("over quota")
}
```

Table-driven tests keep such cases cheap to add: one struct per case, one loop. Every framework has the idea (`t.Run` in Go, `@pytest.mark.parametrize`, JUnit `@ParameterizedTest`, `TEST_P` in GoogleTest).

> **Note:** access-control code is the best place to over-test. Write one test per rule ("only billing admins can request quota") **and** one per denial: a test that checks the right person is let in says nothing about whether the wrong one is kept out.

## Every bug leaves a test behind

When a bug report arrives, write the failing test first, then the fix. The test now guards against the bug returning during a later refactor, and the pair (test, fix) is the best documentation of what went wrong. This matters most for code that is hard to reason about and has security impact, such as permission checks with many cases. Test-driven development turns the same idea into a habit for all new code: requirement, failing test, implementation.

Writing tests after the code is fine too. What matters is that tests ship in the same change as the code, and that a reviewer reads them as carefully as the code.

## Check that the tests can fail

A test that passes whether or not the new code runs gives false comfort. Two ways to find them:

- **In review:** replace a condition with `true` or `false`, or delete the new block. If no test fails, a case is missing.
- **Automatically:** mutation testing does this at scale: a tool makes small changes (mutants) to the code and reports the ones no test noticed. The CI/CD course explains it in [Coverage]({{ site.baseurl }}{% link _cicd/06-05-coverage.md %}). Full coverage with surviving mutants means the tests execute code without checking it.

Even a perfect suite checks only the cases someone thought of. That is why the later modules add tools that invent cases.

## Make code testable

Hard-to-test code usually has hard dependencies: it calls the ticket system, the clock or the network directly. Put a small interface at that boundary, and tests can pass a replacement. The CI/CD course covers the choice between fakes, stubs and mocks; two extra points for this course:

- **Flaky tests are a security problem too.** If people learn to ignore red builds, the day a real security test fails nobody looks. Fix or quarantine flakes quickly ([Flaky tests]({{ site.baseurl }}{% link _cicd/11-07-flaky-tests.md %})).
- **Agree on vocabulary.** If "mock" means three things on three teams, reviews turn into arguments. Put the definitions in the style guide.

## Borrow tests written by experts

For well-specified components, other people have already written the nasty cases. Run them:

| Suite | What it checks |
|---|---|
| Project Wycheproof | test vectors for cryptographic implementations (AES-GCM, RSA, ECDSA and others) built from known attacks, usable from any language |
| language and compiler suites | corner cases of a language, such as GCC's torture tests or the test262 suite for JavaScript |
| format and RFC conformance suites | every rule of a parser's spec, which also lets you swap one parser for another and compare the output |

> **Key idea:** unit tests earn their place in a security programme by covering hostile and extreme inputs, by turning every bug into a permanent regression test, and by being checked themselves. They only ever cover cases a person thought of.
