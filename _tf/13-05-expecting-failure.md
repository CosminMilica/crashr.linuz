---
title: "Expecting failure"
order: 5
level: testing
summary: "Testing the unhappy path: expect_failures for variables, conditions and checks, how a failing run is reported and the plan-versus-apply trap."
topics: ["expect_failures", "negative tests", "failed run", "skipped"]
takeaways:
  - "`expect_failures = [var.service]` makes a run pass only when that rule fails, proving the rule still exists."
  - "Only your own conditions count; type and provider errors are not expected failures."
  - "Prefer `command = plan` for negative tests, and list one object per run (checks excepted)."
  - "In a test, an unexpected false `check` assert fails the run; list the check in `expect_failures` to prove the warning."
  - "An unexpected error ends the file and skips the remaining runs; a false assertion lets later runs continue."
---

## The unhappy path is the feature

A validation rule that never fires is worth nothing, and the only way to know it fires is to give it a bad value. That is a **negative test**: the run passes only when the rule fails. In a test file you write it with `expect_failures`, a list of the objects that must report a failed custom condition.

```hcl
variables {
  service = "shop"
}

run "uppercase_service_is_rejected" {
  command = plan

  variables {
    service = "Shop"
  }

  expect_failures = [var.service]
}

run "prod_with_one_replica_is_rejected" {
  command = plan

  variables {
    environment = "prod"
    replicas    = 1
  }

  expect_failures = [local_file.config]
}

run "world_writable_file_is_rejected" {
  command = plan

  variables {
    file_mode = "0777"
  }

  expect_failures = [local_file.config]
}
```

These runs use the module from the previous module. All three pass: the first because `var.service` fails its `validation`, the others because the resource fails its precondition and postcondition.

What you may list in `expect_failures`:

| Object | Written as | Fails through |
|---|---|---|
| input variable | `var.service` | its `validation` block |
| resource or data source | `local_file.config`, `data.x.y` | `precondition` or `postcondition` |
| output | `output.config_path` | its `precondition` |
| check | `check.replica_budget` | a false `assert` |

If the listed object does **not** fail, the run fails with "Missing expected failure". So the test also catches the day somebody deletes the rule.

## Rules of the game

- **Only your own conditions count.** A type error, a provider error or a missing file is not an expected failure, even for a listed object. Give `replicas = "many"` to the module and the run fails with the type error, plus "Missing expected failure": Terraform enforces types itself and you need not test it.
- **Prefer `command = plan`.** Failures are only expected in the operation the run performs. A precondition on a known value fails during the plan, so an `apply` run that expects the failure never gets to apply and is reported as failed with the very error you expected. Use `apply` only when the condition depends on a value that is unknown until apply.
- **One object per run, in practice.** Most conditions stop the operation at once, so a second listed object may never be evaluated. The exception is `check` blocks, which never stop anything, and so several can be listed together.
- **Assertions beside `expect_failures`** may only use values that exist before the failure happens.
- **A failing check in a test is a failure.** Even though it only warns in a normal run, an unexpected false `assert` in a `check` block fails the run in a test. List it in `expect_failures` when the warning is what you want to prove. Checks that read the resources the run creates are unknown during a plan, so such runs are applies:

```hcl
run "over_budget_is_reported" {
  variables {
    replicas = 8
  }

  expect_failures = [check.replica_budget]
}
```

## Reading a failed run

Two things can go wrong in a run, and the report treats them differently.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 194" role="img" aria-label="Outcome of a run block. If the plan or apply succeeds, each assertion is evaluated: all true gives pass, any false gives fail and the next run still executes. If the plan or apply itself errors without being expected, the run fails and every later run in the file is skipped. A listed expected failure that happens counts as a pass.">
    <defs><marker id="ef-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="2" y="75" width="150" height="40" rx="6" /><text x="77" y="95">run block</text></g>
    <g class="node node--proc"><rect x="232" y="20" width="210" height="40" rx="6" /><text x="337" y="40">assertions</text></g>
    <g class="node node--call"><rect x="232" y="130" width="210" height="40" rx="6" /><text x="337" y="150">error, not expected</text></g>
    <g class="node node--ok"><rect x="502" y="0" width="140" height="36" rx="6" /><text x="572" y="18">pass</text></g>
    <g class="node node--call"><rect x="482" y="54" width="236" height="36" rx="6" /><text x="600" y="72">fail, next run goes on</text></g>
    <g class="node node--call"><rect x="482" y="130" width="236" height="40" rx="6" /><text x="600" y="150">fail, rest is skipped</text></g>
    <path class="edge" d="M152 85L232 45" marker-end="url(#ef-head)" />
    <path class="edge" d="M152 105L232 145" marker-end="url(#ef-head)" />
    <path class="edge" d="M442 33L502 20" marker-end="url(#ef-head)" />
    <path class="edge" d="M442 47L482 68" marker-end="url(#ef-head)" />
    <path class="edge" d="M442 150H482" marker-end="url(#ef-head)" />
    <text class="edge-label" x="170" y="52">ran</text>
    <text class="edge-label" x="180" y="140">stopped</text>
  </svg>
  <figcaption>A false assertion fails only its own run; an unexpected error also skips every later run of the file</figcaption>
</figure>

A false assertion prints the condition, the values it used, and your message:

```
tests/failing.tftest.hcl... fail
  run "wrong_expectation"... fail

Error: Test assertion failed

  on tests/failing.tftest.hcl line 9, in run "wrong_expectation":
   9:     condition     = local_file.config.filename == "./out/shop-prod.json"
    ├────────────────
    │ local_file.config.filename is "./out/shop-dev.json"
    ├────────────────
    │ Diff: 
    │     "./out/shop-dev.json" -> "./out/shop-prod.json"

file name should end in -prod
  run "still_runs"... pass
```

An unexpected error, here a precondition that failed because the run did not list it in `expect_failures`, ends the file:

```
tests/unexpected.tftest.hcl... fail
  run "forgot_expect_failures"... fail

Error: Resource precondition failed

  on main.tf line 45, in resource "local_file" "config":
  45:       condition     = var.environment != "prod" || var.replicas >= 2
    ├────────────────
    │ var.environment is "prod"
    │ var.replicas is 1

prod needs at least 2 replicas, got 1.
  run "never_reached"... skip

Failure! 1 passed, 2 failed, 1 skipped.
```

The command exits with status 1 whenever any run failed, so CI needs no extra logic. Write `error_message` in assertions as you would for conditions: the first thing the reader sees in a failed pipeline.

> **Note:** a test that names every failure case also documents the module. `uppercase_service_is_rejected` tells a future maintainer what the rule is for, better than a comment.

> **Key idea:** `expect_failures` makes a rule failing the success condition of a run, so a negative test proves the rule exists; keep it in `command = plan` runs, list one object per run (checks excepted), and remember that an unexpected error skips the rest of the file.
