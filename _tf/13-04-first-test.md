---
title: "First test"
order: 4
level: testing
summary: "terraform test from scratch: test files, run blocks, assert, plan versus apply runs, variables and where Terraform keeps the state."
topics: ["terraform test", "run", "assert", "command = plan"]
takeaways:
  - "`terraform test` runs `.tftest.hcl` files from the module root or `tests/`, and each file's `run` blocks go in order."
  - "Each run is one plan or apply followed by `assert` blocks; `apply` is the default."
  - "Use `command = plan` for fast logic tests, and `apply` for integration, as it builds real objects."
  - "Each test file has its own in-memory state, so it never touches live infrastructure."
  - "At the end of a file, everything it created is destroyed in reverse order; use a dedicated test account for cloud applies."
---

## A test is a script of runs

`terraform test` looks for files ending in `.tftest.hcl` (or `.tftest.json`), and for each file runs its `run` blocks **in order**. A run block is one `plan` or one `apply` of your configuration, followed by `assert` blocks that check the result. If every assertion holds, the run passes. Tests arrived in Terraform 1.6.

The module under test makes a config file whose name comes from a service and an environment:

```hcl
terraform {
  required_providers {
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
  }
}

variable "service" {
  type = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,20}$", var.service))
    error_message = "service must be 3 to 21 characters: lower case letters, digits and dashes, starting with a letter."
  }
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "replicas" {
  type    = number
  default = 1
}

variable "file_mode" {
  type    = string
  default = "0644"
}

locals {
  name = "${var.service}-${var.environment}"
}

resource "local_file" "config" {
  filename        = "${path.module}/out/${local.name}.json"
  file_permission = var.file_mode
  content         = jsonencode({ name = local.name, replicas = var.replicas })

  lifecycle {
    precondition {
      condition     = var.environment != "prod" || var.replicas >= 2
      error_message = "prod needs at least 2 replicas, got ${var.replicas}."
    }

    postcondition {
      condition     = self.file_permission != "0777"
      error_message = "The config file must not be world-writable."
    }
  }
}

output "config_path" {
  value = local_file.config.filename
}
```

A test file for it, kept in a `tests/` directory next to the module:

```
module/
├── main.tf
└── tests/
    ├── naming.tftest.hcl
    └── write.tftest.hcl
```

```hcl
variables {
  service = "shop"
}

run "name_from_service_and_environment" {
  command = plan

  assert {
    condition     = local_file.config.filename == "./out/shop-dev.json"
    error_message = "unexpected file name ${local_file.config.filename}"
  }
}
```

```
$ terraform test
tests/naming.tftest.hcl... pass
  run "name_from_service_and_environment"... pass

Success! 1 passed, 0 failed.
```

Terraform reads the test files from the module directory itself and from `tests/`. Always call the command from the module root. Everything a test file mentions (paths, `module` sources) is relative to that root, not to the `tests/` folder. You can point at another folder with `-test-directory`, but the default is the convention.

## Anatomy of a test file

| Piece | Purpose |
|---|---|
| `variables { ... }` at the top | input values for every run in the file |
| `run "name" { ... }` | one step; the name shows up in the report |
| `command = plan` or `apply` | what the run does; `apply` is the default |
| `variables { ... }` inside a run | values for this run only, which override the file level |
| `assert { condition, error_message }` | one claim about the result; a run can have many |
| `expect_failures = [...]` | the run passes only if these objects fail their rules (next module) |
| `module { source = "..." }` | run a different module, such as a setup module (the module after next) |
| `provider`, `mock_provider` | configure or fake providers for the file |

Inside an `assert` you can refer to anything the configuration itself can: resources, data sources, locals, variables, module outputs. You can also read the outputs of the current run and of earlier ones as `output.name` and `run.run_name.output_name`.

Variable values from the test file beat everything else: environment variables, `-var` and `.tfvars` files. Variables set at the file level can only refer to other global values; variables inside a run can refer to earlier run outputs.

## Unit style and integration style

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="Two kinds of run block. A plan run evaluates the configuration without creating anything, so it is quick and free: a unit test. An apply run really creates the objects, checks them, and Terraform destroys them at the end of the file: an integration test.">
    <defs><marker id="ft-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="40" rx="6" /><text x="85" y="30">command = plan</text></g>
    <g class="node node--ok"><rect x="230" y="10" width="200" height="40" rx="6" /><text x="330" y="30">logic is evaluated</text></g>
    <g class="node node--muted"><rect x="490" y="10" width="200" height="40" rx="6" /><text x="590" y="30">nothing is created</text></g>
    <g class="node node--call"><rect x="0" y="95" width="170" height="40" rx="6" /><text x="85" y="115">command = apply</text></g>
    <g class="node node--ok"><rect x="230" y="95" width="200" height="40" rx="6" /><text x="330" y="115">objects are created</text></g>
    <g class="node node--muted"><rect x="490" y="95" width="200" height="40" rx="6" /><text x="590" y="115">destroyed at the end</text></g>
    <path class="edge" d="M170 30H230" marker-end="url(#ft-head)" />
    <path class="edge" d="M430 30H490" marker-end="url(#ft-head)" />
    <path class="edge" d="M170 115H230" marker-end="url(#ft-head)" />
    <path class="edge" d="M430 115H490" marker-end="url(#ft-head)" />
  </svg>
  <figcaption>A plan run is a quick unit test; an apply run is an integration test that builds and removes real objects</figcaption>
</figure>

| | `command = plan` | `command = apply` (default) |
|---|---|---|
| Creates objects | no | yes, and removes them afterwards |
| Sees computed values | only those known at plan time | everything, including IDs and defaults |
| Speed and cost | seconds, free | as slow and as costly as a real apply |
| Tests | names, `for_each` keys, conditionals, validation rules | that the provider accepts it, that updates work, real behaviour |

Plan runs are the workhorse: cheap enough to run on every commit. A second run with `command = apply` in the same file proves the module really works. The file `write.tftest.hcl` does that, and its second run updates the object created by the first:

```hcl
variables {
  service = "shop"
}

run "creates_the_file" {
  assert {
    condition     = fileexists(output.config_path)
    error_message = "the config file was not written"
  }
}

run "scales_up_in_place" {
  variables {
    replicas = 3
  }

  assert {
    condition     = jsondecode(file(output.config_path)).replicas == 3
    error_message = "replicas did not change to 3"
  }
}
```

`plan_options` give a run the same switches as the CLI: `mode` (`normal` or `refresh-only`), `refresh`, `replace` and `target`.

## State and cleanup

Each test file keeps its own state in memory, starting empty. It is separate from any real state of the module, so `terraform test` cannot touch your live infrastructure, and the run blocks of a file build on each other: the second run above updates what the first created.

When the last run of a file ends, Terraform destroys everything the file created, in reverse order of the runs. The default `apply` command creates **real** objects with the provider you configured: a test that applies against a cloud account costs money and can leave debris if the destroy fails. Terraform lists any leftovers; use a dedicated test account that you can empty regularly, or keep apply runs for local-only providers and mocks (see the Mocks module).

> **Note:** a failed `assert` marks the run as failed, but the next runs still execute. An error (a provider failure, or a condition you did not expect to fail) stops the file: the remaining runs show as skipped. Failures are covered in the next module.

> **Key idea:** a test file is an ordered list of `run` blocks, each one a plan or an apply with its assertions; use `command = plan` for fast logic tests, `apply` for integration, and remember that apply runs build real objects and destroy them at the end of the file.
