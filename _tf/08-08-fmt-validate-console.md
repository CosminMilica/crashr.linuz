---
title: "fmt, validate, console"
order: 8
level: cli-workflow
summary: "The cheap commands you run while writing code: format it, validate it offline, and try expressions in the console."
topics: ["fmt", "validate", "console", "-check"]
takeaways:
  - "Run the cheap commands first: `fmt`, `validate`, then `plan`."
  - "`terraform fmt -check -recursive` is the CI gate; it lists unformatted files and exits non-zero."
  - "`init -backend=false` then `validate` works in CI with no credentials or backend."
  - "`validate` cannot see API limits, taken names, credentials or variable values; only `plan` does."
  - "`terraform console` tests expressions against real state, and holds the lock while it is open."
---

## From cheap to expensive

Some commands need nothing and take milliseconds; others need credentials, a backend and a minute of API calls. Run the cheap ones first and often, so the expensive ones fail less.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 164" role="img" aria-label="Four checks from cheap to expensive. fmt needs only the files. validate needs an init without the backend. plan needs credentials, state and provider calls. apply changes real objects.">
    <defs><marker id="cheap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 40H178" marker-end="url(#cheap-head)" />
    <path class="edge" d="M326 40H354" marker-end="url(#cheap-head)" />
    <path class="edge" d="M502 40H530" marker-end="url(#cheap-head)" />
    <g class="node node--ok"><rect x="1" y="20" width="148" height="40" rx="8" /><text x="75" y="40">fmt</text></g>
    <g class="node node--ok"><rect x="180" y="20" width="145" height="40" rx="8" /><text x="252" y="40">validate</text></g>
    <g class="node node--proc"><rect x="356" y="20" width="145" height="40" rx="8" /><text x="428" y="40">plan</text></g>
    <g class="node node--call"><rect x="532" y="20" width="166" height="40" rx="8" /><text x="615" y="40">apply</text></g>
    <text class="edge-label" x="75" y="100">files only</text>
    <text class="edge-label" x="252" y="100">init -backend=false</text>
    <text class="edge-label" x="428" y="100">creds, state, APIs</text>
    <text class="edge-label" x="615" y="100">changes real things</text>
    <text class="edge-label" x="75" y="130">milliseconds</text>
    <text class="edge-label" x="252" y="130">seconds</text>
    <text class="edge-label" x="428" y="130">seconds to minutes</text>
    <text class="edge-label" x="615" y="130">minutes</text>
  </svg>
  <figcaption>Each step needs more access than the one before; catch mistakes as early as possible</figcaption>
</figure>

## fmt

`terraform fmt` rewrites `.tf` and `.tfvars` files into the canonical style: two-space indents, aligned `=` signs inside a block, tidy spacing. It has no options for style on purpose, so every Terraform codebase looks alike.

```
$ terraform fmt -check -diff
main.tf
--- old/main.tf
+++ new/main.tf
@@ -1,9 +1,9 @@
 variable "a" {
- type=string
-    default   = "x"
+  type    = string
+  default = "x"
 }
 
 locals {
-  one = 1
+  one        = 1
   three_long = 3
 }
```

| Flag | Effect |
|---|---|
| (none) | rewrite files in the current directory and print the names it changed |
| `-recursive` | include subdirectories (by default only the current one) |
| `-check` | change nothing, list unformatted files, exit non-zero if there are any |
| `-diff` | show what would change |
| `-write=false` | do not overwrite (implied by `-check` and by stdin) |
| `-list=false` | do not print file names |
| `-` as the target | read from standard input, write to standard output |

Two places for it: an editor or pre-commit hook that runs `terraform fmt -recursive`, and a CI check that runs `terraform fmt -check -recursive` and fails the job. The first keeps diffs small; the second makes the rule real. After a Terraform upgrade, run it once, because the canonical format can shift slightly between versions.

## validate

`terraform validate` checks that the configuration is well formed and consistent with itself, without talking to any remote service:

- the syntax parses;
- every argument exists, with the right type, for each resource and module;
- every reference points at something that exists;
- there are no dependency cycles.

It needs the provider schemas, so the directory must be initialised first. In CI, where credentials and a backend may not exist, skip the backend:

```
$ terraform init -backend=false
$ terraform validate
```

A file with a typo and a dangling reference:

```
$ terraform validate

Error: Unsupported argument

  on main.tf line 7, in resource "random_pet" "p":
   7:   prefx  = "x"

An argument named "prefx" is not expected here. Did you mean "prefix"?

Error: Reference to undeclared resource

  on main.tf line 11, in output "id":
  11:   value = random_pet.q.id

There is no managed resource "random_pet" "q" definition in the root module.
```

Without `init`, the same command stops earlier with "Missing required provider", because it cannot learn what arguments exist.

For tools, `-json` prints an object with `valid`, `error_count`, `warning_count` and a `diagnostics` list. Each diagnostic has a `severity`, a `summary`, a `detail` and often a `range` (file, line, column) and a `snippet`. That is what editor integrations and CI annotators read. Warnings do not make a configuration invalid.

What validate **cannot** see: whether a value is acceptable to the real API (an instance type that does not exist, a bucket name already taken), whether your credentials work, or what values your variables will have. `plan` does all of that, and it also validates first, so you never need `validate` as a separate step before it. Its value is speed, and the fact that it works without credentials.

## console

`terraform console` is a read-eval loop for expressions. It loads your configuration and the current state, so you can try a function or inspect a value before you put it into a resource:

```
$ terraform console
> upper(var.greeting)
"HELLO"
> random_pet.name.id
"humane-hookworm"
> length(random_pet.name.id)
15
> { for k, v in { a = 1, b = 2 } : k => v * 10 }
{
  "a" = 10
  "b" = 20
}
> exit
```

You can reach variables, locals, resources, data sources and outputs of the root module, and every built-in function. A resource that is not in state yet shows `(known after apply)`, which is itself a useful hint: such a value cannot feed anything that is needed while planning. Press Ctrl-D or type `exit` to leave.

It works without a terminal, too. Pipe an expression in and only the final result is printed, which suits scripts and quick checks:

```
$ echo 'cidrnetmask("172.16.0.0/12")' | terraform console
"255.240.0.0"

$ echo 'upper(var.greeting)' | terraform console -var greeting=yo
"YO"
```

| Option | Effect |
|---|---|
| `-var`, `-var-file` | give variables values for this session |
| `-scope=module.NAME` | evaluate inside a child module (`module.NAME[0]` or `module.NAME["key"]` for repeated ones) |
| `-plan` | evaluate against a fresh plan instead of the state, so new resources show their planned values |

`-scope` and `-plan` are in the current Terraform docs; OpenTofu 1.12 does not list them. Note that `-plan` really runs a plan, so a configuration that takes actions while planning (an `external` data source that runs a program, for instance) will run them. The console also holds the state lock while it is open, so close it before you apply.

> **Key idea:** run `fmt` and `validate` constantly because they are free and need no credentials; use `console` to test expressions against real state before they reach a resource.
