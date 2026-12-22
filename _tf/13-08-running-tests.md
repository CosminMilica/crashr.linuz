---
title: "Running tests"
order: 8
level: testing
summary: "The terraform test command and its flags, a test stage for CI, what to run on every commit and what to run rarely, and how to keep real-infrastructure tests from leaking."
topics: ["terraform test", "-filter", "-junit-xml", "CI stage"]
takeaways:
  - "`terraform test` runs from the module root and exits non-zero on any failure; `-filter` picks files, `-verbose` shows values."
  - "`-junit-xml=report.xml` feeds CI test reports (OpenTofu has `-json-into` instead)."
  - "The credential-free CI stage: `fmt -check -recursive`, `init -backend=false`, `validate`, `terraform test`."
  - "Run mock and plan tests on every commit; run cloud apply tests nightly in a throwaway account."
  - "Check the end of the log: a passing test can still leave resources if the cleanup failed."
---

## The command

`terraform test` runs from the module root, finds the test files, runs them, and exits with a non-zero status when anything failed. It does not need a saved plan or a backend, because every test file works on its own in-memory state.

| Flag | Effect | Use it when |
|---|---|---|
| `-filter=tests/a.tftest.hcl` | run only that file; repeat the flag for several | you are fixing one test |
| `-verbose` | print the plan or state of every run | an assertion fails and you need to see the values |
| `-json` | machine-readable events instead of text | a script or a CI annotator reads the result |
| `-junit-xml=report.xml` | also write a JUnit XML report | the CI system shows test results in its UI |
| `-var`, `-var-file` | set input variables for all files | a secret or an account id comes from CI |
| `-test-directory=dir` | load tests from another folder under the module | you inherited a module with its own folder (the default `tests` is better) |
| `-parallelism=n` | plans and applies in parallel inside one run (default 10) | tune load on a provider |
| `-run-parallelism=n` | run blocks in parallel in one file (default 10) | only has an effect with `parallel` runs |
| `-cloud-run=source` | run the tests remotely in HCP Terraform, for a private-registry module | the module is published there |

In the JUnit report a test directory is a `testsuites` element, a test file is a `testsuite`, and each `run` block a `testcase`; a failed run carries a `failure` element with the same diagnostics as the console. Assertions inside a run do not get an element of their own.

```
terraform test -verbose -filter=tests/naming.tftest.hcl
```

> **Note:** OpenTofu 1.12 has no `-junit-xml` flag (it has `-json-into` to save the JSON stream to a file instead).

Variables set in the test file beat `-var` and variable files, and automatic variable files inside the test directory apply only to the tests in that directory. So keep secrets and account-specific values out of the test file and pass them from the CI environment.

## A stage for CI

The cheapest checks go first, so a typo fails in seconds and never reaches the slow tests:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 134" role="img" aria-label="A CI test stage in order: fmt check, init and validate, terraform test with plan runs and mocks on every commit, scanners such as Trivy or Checkov on every pull request, and finally a nightly job with apply tests against a throwaway account. Cost and time increase from left to right.">
    <defs><marker id="rt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="20" width="110" height="40" rx="6" /><text x="56" y="40">fmt -check</text></g>
    <g class="node node--muted"><rect x="133" y="20" width="150" height="40" rx="6" /><text x="208" y="40">init, validate</text></g>
    <g class="node node--proc"><rect x="305" y="20" width="190" height="40" rx="6" /><text x="400" y="40">test: plan, mocks</text></g>
    <g class="node node--proc"><rect x="517" y="20" width="110" height="40" rx="6" /><text x="572" y="40">scanners</text></g>
    <g class="node node--call"><rect x="649" y="20" width="110" height="40" rx="6" /><text x="704" y="40">test: apply</text></g>
    <path class="edge" d="M111 40H133" marker-end="url(#rt-head)" />
    <path class="edge" d="M283 40H305" marker-end="url(#rt-head)" />
    <path class="edge" d="M495 40H517" marker-end="url(#rt-head)" />
    <path class="edge" d="M627 40H649" marker-end="url(#rt-head)" />
    <text class="edge-label" x="208" y="88">every commit, no credentials</text>
    <text class="edge-label" x="572" y="88">every pull request</text>
    <text class="edge-label" x="704" y="88">nightly</text>
    <text class="edge-label" x="380" y="120">cost and time grow to the right</text>
  </svg>
  <figcaption>Fast, free, credential-less checks first; real-infrastructure tests rarely and last</figcaption>
</figure>

The first four steps need no cloud account:

```
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
terraform test -junit-xml=test-report.xml
```

`init -backend=false` skips the backend, so these steps never touch real state. If most of your tests use plan runs and mocks, this whole stage runs in seconds, and it is safe to give it to every pull request, including those from forks, because it holds no secrets. How to write the job, cache the providers and keep secrets away from untrusted code is in the CI/CD course, for instance [hermetic tests]({{ site.baseurl }}{% link _cicd/11-01-hermetic-tests.md %}); the Terraform in automation section covers the plan and apply side.

## What to run where

| Test kind | Provider | Cost | Run |
|---|---|---|---|
| plan run, mocks | mocked | none | every commit |
| plan run, real provider with read-only credentials | real | none, but needs credentials | pull requests, if the module needs lookups |
| apply run, local providers (`local`, `random`, `null`) | real, harmless | none | every commit |
| apply run, cloud | real | real money | nightly, or on a release branch, in a throwaway account |

Rules that keep cloud apply tests under control:

- **Use a dedicated account** or project for tests, with budgets and a regular purge. The documentation recommends this itself: if a destroy fails, Terraform prints what is left, but cleaning it up is on you.
- **Avoid name clashes.** Two pipelines running the same test at once need different resource names; add a random suffix from the `random` provider.
- **Watch the end of the log.** A passing test with a failed cleanup still leaves resources.
- **Keep the tests few.** One apply test that creates, updates and reads back a typical setup is worth more than twenty that each build a database.

Together with conditions and checks inside the module, scanners in CI and the policy tools from the first module of this section, this forms a pyramid like the one in [the test pyramid]({{ site.baseurl }}{% link _cicd/06-03-test-pyramid.md %}): many small plan tests, a few apply tests.

## What a module test should cover

A good first set for a shared module:

1. the defaults produce a plan with the expected names and counts;
2. each input validation and each precondition rejects its bad value (`expect_failures`);
3. each conditional branch (`count = var.enabled ? 1 : 0`) appears and disappears;
4. each output has the shape callers rely on;
5. one apply run that creates, changes and reads the result.

> **Key idea:** run `fmt`, `validate` and plan-and-mock tests on every commit because they are free and need no credentials; keep apply tests against real infrastructure few, in a throwaway account, and check that the cleanup at the end of the log really succeeded.
