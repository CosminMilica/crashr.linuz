---
title: "Apply & destroy"
order: 4
level: cli-workflow
summary: "What happens during apply, why a failed apply leaves a half-built world and no rollback, and how destroy removes everything in reverse order."
topics: ["apply", "partial failure", "destroy", "-destroy"]
takeaways:
  - "Apply writes each result to state as it goes and holds the state lock for the whole run."
  - "Terraform never rolls back: after a failure, fix the cause and apply again to create what is missing."
  - "Do not hard-kill a running apply or edit state by hand to help; it can leave a stale lock or a state behind reality."
  - "`terraform destroy` is `apply -destroy`, and removes things in reverse dependency order."
  - "Read the destroy plan: it removes only what is in this directory and workspace state."
---

## What apply does

`terraform apply` plans (unless you hand it a saved plan), asks for approval, and then carries out the actions. It walks the dependency graph, starts every resource whose dependencies are done, and writes each result into state as it goes. The state is locked for the whole run, so two applies cannot write to it at once.

A normal run prints a line when each action starts and when it ends, then the outputs:

```
local_file.motd: Creating...
local_file.motd: Creation complete after 0s [id=c2e6c76a8d443665358fddec0b9e70900dc4ee7f]

Apply complete! Resources: 1 added, 1 changed, 1 destroyed.

Outputs:

file = "./motd.txt"
pet = "allowed-deer"
```

The numbers in "Apply complete" can differ from the plan only if a resource failed. Read the line before you assume everything worked.

## When an apply fails

Real infrastructure fails in the middle: a quota, a typo in a name, a permission, a timeout. Terraform has no transaction around an apply. When one resource errors it does four things: logs the error, saves in state everything that succeeded so far, releases the lock and exits. It does not undo the resources that were already created.

Here is a configuration in which the second file is written under a path that is a file, not a directory:

```hcl
resource "local_file" "first" {
  filename = "${path.module}/out/first.txt"
  content  = "one\n"
}

resource "local_file" "second" {
  filename = "${local_file.first.filename}/second.txt"
  content  = "two\n"
}
```

```
$ terraform apply -auto-approve
local_file.first: Creating...
local_file.first: Creation complete after 0s [id=c7059bb19433cc3cabaa6236c83d56668a843dd2]
local_file.second: Creating...

Error: Create local file error

  with local_file.second,
  on main.tf line 15, in resource "local_file" "second":
  15: resource "local_file" "second" {

An unexpected error occurred while writing the file

+Original Error: open ./out/first.txt/second.txt: not a directory
```

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="A failed apply in four steps. Apply creates the first file, which succeeds. The second file fails, so apply stops with an error and no rollback. The state keeps the first file. After the code is fixed, the next apply creates only the second file.">
    <defs><marker id="apply-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H188" marker-end="url(#apply-head)" />
    <path class="edge" d="M392 40H448" marker-end="url(#apply-head)" />
    <path class="edge" d="M550 62V138" marker-end="url(#apply-head)" />
    <path class="edge" d="M448 160H362" marker-end="url(#apply-head)" />
    <text class="edge-label" x="608" y="106">no rollback</text>
    <text class="edge-label" x="405" y="144">fix code</text>
    <g class="node node--proc"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">apply</text></g>
    <g class="node node--ok"><rect x="190" y="20" width="200" height="40" rx="8" /><text x="290" y="40">first: created</text></g>
    <g class="node node--call"><rect x="450" y="20" width="200" height="40" rx="8" /><text x="550" y="40">second: error</text></g>
    <g class="node node--muted"><rect x="450" y="140" width="248" height="40" rx="8" /><text x="574" y="160">state keeps first</text></g>
    <g class="node node--ok"><rect x="100" y="140" width="260" height="40" rx="8" /><text x="230" y="160">next apply: second only</text></g>
  </svg>
  <figcaption>A failed apply keeps what succeeded; the next plan only contains the rest</figcaption>
</figure>

`terraform state list` now shows `local_file.first` only, and a new `plan` proposes `1 to add`. Fix the cause (here: give the second file its own path), run the plan again and apply: Terraform creates the missing resource and leaves the first alone. That is why re-running is the normal recovery, and why the code should always be safe to apply twice.

Habits that make failures cheap:

- Keep one state small enough that a broken apply is easy to reason about (the State and Backends sections come back to this).
- Look at the error first, then at `terraform state list`, then at the next plan. Do not edit state by hand to "help".
- If a resource was created but is half-configured, Terraform may mark it as tainted so that the next plan replaces it; the Refactoring section covers `taint` and `-replace`.
- On Ctrl-C, Terraform stops after the operations in progress finish. Do not kill the process: a hard kill can leave a stale lock and a state that is behind reality.

## Destroy

```
terraform destroy
```

is shorthand for `terraform apply -destroy`: a plan whose goal is to remove every object in this state, followed by an apply. The same two modes exist: automatic with a prompt, or `-auto-approve`. It destroys in the reverse order of creation. In the demo the file depends on the pet name, so the file goes first and the name last:

```
$ terraform destroy -auto-approve
terraform_data.note: Destroying... [id=3815aea1-a47e-4081-8303-49494dada5e2]
terraform_data.note: Destruction complete after 0s
local_file.motd: Destroying... [id=c2e6c76a8d443665358fddec0b9e70900dc4ee7f]
local_file.motd: Destruction complete after 0s
random_pet.name: Destroying... [id=allowed-deer]
random_pet.name: Destruction complete after 0s

Destroy complete! Resources: 3 destroyed.
```

| Command | Effect |
|---|---|
| `terraform plan -destroy` | preview of a destroy; changes nothing |
| `terraform destroy` | plan, prompt, destroy everything in state |
| `terraform apply -destroy` | the same thing |
| `terraform destroy -target=ADDR` | destroy one object and what depends on it |

Destroying is for things with a short life: preview environments, test stacks, a lab. Long-lived production objects are normally removed by deleting their blocks from the code and reviewing the plan, so the removal goes through the same review as every other change. Terraform will also refuse to destroy an object that carries `prevent_destroy` in its `lifecycle` block; the Resources section explains it.

> **Note:** destroy removes what is in the state of the current directory and workspace, nothing more. A resource that was never in this state, or that you removed from state, is not touched. Always read the destroy plan; "3 to destroy" should match what you expect to lose.

> **Key idea:** apply writes state as it goes and never rolls back, so after a failure you fix the cause and apply again; destroy is an apply in destroy mode that removes things in reverse dependency order.
