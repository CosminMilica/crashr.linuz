---
title: "Safety layers"
order: 1
level: testing
summary: "The checks Terraform gives you, from formatting and validate to conditions, checks and tests: when each one runs and what it can catch."
topics: ["validate", "fmt", "order of validation", "linters"]
takeaways:
  - "Put each check at the earliest moment that can see the problem: `fmt` and `validate`, then conditions, then checks."
  - "`validate` needs `init -backend=false` but no credentials, and cannot see variable values or API limits."
  - "Variable `validation` and `precondition` stop the run; `postcondition` fails after the object exists; `check` only warns."
  - "`terraform test` proves a module's logic still holds after a change."
  - "TFLint, Trivy, Checkov and OPA cover what Terraform cannot know, such as company policy."
---

## Catch mistakes early

A wrong value costs little on your laptop and a lot in production. Terraform gives you checks that run at different moments, from before a plan exists to after the infrastructure is built. The earlier a check runs, the cheaper the failure.

| Layer | What it is | Runs | Stops the run? |
|---|---|---|---|
| format and syntax | `terraform fmt -check`, `terraform validate` | on demand, no credentials | exit code 1 |
| input validation | `validation` block in a variable | when the plan starts | yes |
| preconditions | `precondition` in a resource, data source or output | during the plan, before that object is built | yes |
| postconditions | `postcondition` in a resource or data source | after the object is created or read | yes |
| checks | the `check` block | at the end of plan and apply | no, a warning |
| tests | `.tftest.hcl` files | only when you run `terraform test` | exit code 1 |
| outside tools | linters, policy and security scanners | in your editor and in CI | depends on the tool |

The first five are part of the configuration, so they protect everyone who runs it. Tests are separate: they live next to the module and prove that the module still does what you promised.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="A timeline of checks. Before the plan: fmt, validate and linters. At the start of the plan: variable validation. During the plan and apply: preconditions before an object, postconditions after it. At the very end: check blocks. Tests run separately and drive the whole cycle.">
    <defs><marker id="sl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="140" height="40" rx="6" /><text x="70" y="40">fmt, validate</text></g>
    <g class="node node--proc"><rect x="160" y="20" width="110" height="40" rx="6" /><text x="215" y="40">variables</text></g>
    <g class="node node--proc"><rect x="290" y="20" width="150" height="40" rx="6" /><text x="365" y="40">preconditions</text></g>
    <g class="node node--proc"><rect x="460" y="20" width="160" height="40" rx="6" /><text x="540" y="40">postconditions</text></g>
    <g class="node node--call"><rect x="640" y="20" width="96" height="40" rx="6" /><text x="688" y="40">checks</text></g>
    <g class="node node--ok"><rect x="140" y="110" width="440" height="40" rx="6" /><text x="360" y="130">terraform test: its own plan or apply</text></g>
    <path class="edge" d="M140 40H160" marker-end="url(#sl-head)" />
    <path class="edge" d="M270 40H290" marker-end="url(#sl-head)" />
    <path class="edge" d="M440 40H460" marker-end="url(#sl-head)" />
    <path class="edge" d="M620 40H640" marker-end="url(#sl-head)" />
    <path class="edge" d="M365 110V60" marker-end="url(#sl-head)" />
    <text class="edge-label" x="70" y="84">before a plan</text>
    <text class="edge-label" x="215" y="84">plan starts</text>
    <text class="edge-label" x="540" y="84">after each object</text>
    <text class="edge-label" x="688" y="84">last step</text>
    <text class="edge-label" x="460" y="100">triggers all of them</text>
  </svg>
  <figcaption>The checks in the order they run during one plan and apply; a test drives the same cycle</figcaption>
</figure>

When Terraform already knows a value during the plan, it runs the matching condition then. When the value is only known after the apply (an ID the cloud assigns), the condition waits for the apply. The next two modules show the details.

## terraform validate

`terraform validate` reads the configuration and reports mistakes that need no outside information: a reference to something that does not exist, a wrong argument name, a value of the wrong type, a missing required argument.

```hcl
variable "replicas" {
  type = number
}

resource "terraform_data" "app" {
  input = {
    replicas = var.replica
    name     = local.name
  }
}
```

```
$ terraform validate
Error: Reference to undeclared input variable

  on main.tf line 7, in resource "terraform_data" "app":
   7:     replicas = var.replica

An input variable with the name "replica" has not been declared. Did you mean
"replicas"?

Error: Reference to undeclared local value

  on main.tf line 8, in resource "terraform_data" "app":
   8:     name     = local.name

A local value with the name "name" has not been declared.
```

The command exits with status 1 on errors, and `terraform validate -json` prints the same diagnostics as JSON with file, line and column, which editors and CI annotations can read.

What it needs and what it does not do:

| Question | Answer |
|---|---|
| Does it need `init`? | Yes, to know each provider's schema. In CI run `terraform init -backend=false` first: it installs providers and skips the backend, so no state access or credentials are needed. |
| Does it call any API or read state? | No. |
| Does it check your variable values? | No. A value that breaks a `validation` rule passes `validate` and fails at `plan`. |
| Does it check that the plan will work? | No. A name that is already taken or a missing permission only show up at plan or apply. |

The companion for style is `terraform fmt -check -recursive`, which exits non-zero when a file is not formatted. Together they make the cheapest CI job you can write.

> **Note:** `init` and `validate` also load test files. A syntax error in a `.tftest.hcl` file is reported there, before any test runs.

## Tools outside Terraform

Terraform checks that your configuration is well formed. It does not know that an instance type does not exist in a region, or that your company forbids public buckets. Other tools fill the gap:

| Tool | Kind | Example finding |
|---|---|---|
| TFLint | linter with provider rule sets | an instance type that the provider does not accept, an unused variable |
| Trivy (`trivy config`) and Checkov | misconfiguration scanners | a storage bucket open to the world, a security group open on port 22 |
| Open Policy Agent with Conftest | your own rules in Rego, run on the JSON form of a plan | "every resource must carry an `owner` tag" |

The first two read the `.tf` files. The policy engine usually reads the output of `terraform show -json plan.out` (see the CLI workflow and Terraform in automation sections), so it judges what will really change. The container course has a page on [static analysis]({{ site.baseurl }}{% link _ctr/15-04-static-analysis.md %}) that covers Trivy, Checkov and Conftest for Kubernetes files; the same tools handle Terraform.

## What goes where

Use the cheapest layer that can catch the problem:

| The problem | Best layer |
|---|---|
| typo, wrong type, unformatted file | `fmt`, `validate` |
| a caller passed a value outside the allowed set | variable `validation` |
| an assumption about another resource or data source | `precondition` |
| a guarantee about what you built or read | `postcondition` |
| something outside Terraform might be broken now | `check` |
| the module's logic must keep working after a change | `terraform test` |
| a company rule must hold for every configuration | policy scanner in CI |

The same split of many cheap checks and few expensive ones is the test pyramid; the CI/CD course explains it in [the pyramid]({{ site.baseurl }}{% link _cicd/06-03-test-pyramid.md %}).

> **Key idea:** put each check at the earliest moment that can see the problem: `fmt` and `validate` before a plan, conditions during it, checks at its end, `terraform test` for the logic of a module, and external scanners for company rules.
