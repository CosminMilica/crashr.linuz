---
title: "Style"
order: 4
level: configuration
summary: "The formatting and naming conventions of Terraform code: terraform fmt, two-space indentation, aligned equals signs, naming, the order of arguments inside a block, and linting."
topics: ["terraform fmt", "naming", "argument order", "TFLint"]
takeaways:
  - "`terraform fmt` fixes indentation and alignment; `fmt -check` exits non-zero in CI, and `-recursive` covers subdirectories."
  - "`terraform validate` checks syntax and references without reading state, so run it on every save, pre-commit and CI."
  - "Name with descriptive underscore nouns and do not repeat the type: `aws_instance.web_api`, not `web_api_instance`."
  - "In a resource, meta-arguments come first, then arguments, then nested blocks, with blank lines between groups."
  - "Give every variable a `type` and `description`, comment why not what, and add TFLint since Terraform has no built-in linter."
---

## Why a style guide

The parser accepts many layouts, but code that every team formats the same way is easier to read, review and diff. Terraform ships a formatter, so the cheap rules are enforced by a command, and you only decide the rest once.

## Formatting: let fmt do it

The rules in short:

- indent **two spaces** per nesting level;
- align the `=` of consecutive single-line arguments;
- put arguments first, then a blank line, then nested blocks;
- separate groups of arguments, and top-level blocks, with one blank line;
- write comments with `#`.

`terraform fmt` applies most of them. Here is what it does to a messy file:

```
$ terraform fmt -diff
messy.tf
--- old/messy.tf
+++ new/messy.tf
@@ -1,6 +1,6 @@
-resource   "local_file" "note"   {
-    filename="${path.module}/note.txt"
-  content = "hi"
+resource "local_file" "note" {
+  filename = "${path.module}/note.txt"
+  content  = "hi"
   // slash comment
   file_permission = "0600"
 }
```

| Command | Effect |
|---|---|
| `terraform fmt` | rewrite the files in the current directory |
| `terraform fmt -recursive` | also rewrite files in subdirectories |
| `terraform fmt -check` | change nothing, exit non-zero if a file needs formatting (for CI) |
| `terraform fmt -diff` | show what would change |

The output above shows the limit of the tool: it fixed spaces and alignment but left the `//` comment alone. Style choices beyond layout are for you, or for a linter.

A second command goes with it: `terraform validate` checks that the configuration is syntactically valid and consistent, for example that every reference points to something that exists. It does not check whether a value is acceptable to a particular provider, only that it has the right type, and it does not read state. That makes it safe to run on every save, in a pre-commit hook and in CI. A common pre-commit pair is `fmt -check` plus `validate`.

## Naming

| Rule | Bad | Good |
|---|---|---|
| use descriptive **nouns** | `resource "aws_instance" "create_web"` | `resource "aws_instance" "web_api"` |
| do not repeat the type | `"web_api_instance"` | `"web_api"` |
| separate words with underscores | `webAPI-server` | `web_api` |
| quote the labels | `resource aws_instance web {}` | `resource "aws_instance" "web" {}` |

The type is already part of the address (`aws_instance.web_api`), so repeating it only makes names longer. Use the same noun-and-underscore rule for variables, outputs and locals.

If a resource is the only one of its kind in the module, many teams call it `this` or `main`. That is a habit, not a rule of the style guide.

## Order inside a block

Inside a `resource` block, use a fixed order so that meta-arguments (arguments Terraform itself handles, not the provider) are easy to find:

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 100" role="img" aria-label="The recommended order of the contents of a resource block, in five steps: first count or for_each, then the provider's plain arguments, then its nested blocks, then a lifecycle block, then depends_on.">
    <defs><marker id="style-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H161" marker-end="url(#style-head)" />
    <path class="edge" d="M301 40H321" marker-end="url(#style-head)" />
    <path class="edge" d="M461 40H481" marker-end="url(#style-head)" />
    <path class="edge" d="M621 40H641" marker-end="url(#style-head)" />
    <g class="node node--call"><rect x="1" y="10" width="140" height="60" rx="8" /><text x="71" y="30">count or</text><text x="71" y="52">for_each</text></g>
    <g class="node node--proc"><rect x="161" y="10" width="140" height="60" rx="8" /><text x="231" y="30">plain</text><text x="231" y="52">arguments</text></g>
    <g class="node node--proc"><rect x="321" y="10" width="140" height="60" rx="8" /><text x="391" y="30">nested</text><text x="391" y="52">blocks</text></g>
    <g class="node node--call"><rect x="481" y="10" width="140" height="60" rx="8" /><text x="551" y="30">lifecycle</text><text x="551" y="52">block</text></g>
    <g class="node node--call"><rect x="641" y="10" width="120" height="60" rx="8" /><text x="701" y="30">depends_on</text></g>
  </svg>
  <figcaption>Amber items are meta-arguments: they sit at the top and the bottom, the provider's own settings in the middle</figcaption>
</figure>

A block that follows the order, with a blank line between the groups:

```hcl
resource "local_file" "note" {
  for_each = toset(["alpha", "beta"])

  filename = "${path.module}/${each.key}.txt"
  content  = "note ${each.key}\n"

  lifecycle {
    prevent_destroy = false
  }
}
```

Variables and outputs have their own order. For a `variable`: `type`, `description`, `default`, `sensitive`, then `validation` blocks. For an `output`: `description`, `value`, `sensitive`.

```hcl
variable "retention_days" {
  type        = number
  description = "How long to keep the backups."
  default     = 30

  validation {
    condition     = var.retention_days >= 7
    error_message = "Keep backups for at least 7 days."
  }
}
```

Other habits from the guide:

- Give **every variable** a `type` and a `description`, and every output a `description`. They are the documentation of the module.
- Use variables for what changes between deployments, not for every setting: too many variables hide what the code does. Use `locals` sparingly for the same reason.
- Define things before the code that uses them ("build on itself"): a data source above the resource that reads it.
- Use `count` and `for_each` only where you need several instances of a resource.
- Always include a default `provider` configuration, with any aliased ones after it.
- Comment only what is not obvious. Say why, not what.

## Beyond fmt: linting

Terraform has no built-in linter. Teams add a tool such as TFLint, which applies rules like "no unused variables" or "invalid instance type for this provider". Run it next to `fmt -check` and `validate` in CI. How fast checks fit into a pipeline is explained in [Fast feedback]({{ site.baseurl }}{% link _cicd/01-02-fast-feedback.md %}); the Automation section of this course covers Terraform pipelines.

> **Key idea:** run `terraform fmt` and `terraform validate` before every commit, name things with underscore nouns, put every variable and output through `type` and `description`, and keep one fixed order inside each block so that anyone can find a setting at a glance.
