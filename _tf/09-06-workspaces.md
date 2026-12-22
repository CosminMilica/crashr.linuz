---
title: "Workspaces"
order: 6
level: state
summary: "CLI workspaces as several states for one configuration: the commands, terraform.workspace, where the states live, and when separate directories are the better choice."
topics: ["workspace", "terraform.workspace", "default", "isolation"]
takeaways:
  - "A workspace is another state for the same code and backend; every directory starts with `default`."
  - "A new workspace is empty, so a plan there wants to create everything."
  - "`terraform.workspace` gives the name in code, but prefer variables over scattered conditions."
  - "Deleting a non-empty workspace is blocked; `-force` orphans the real objects, so run `destroy` first."
  - "Workspaces share one backend and credentials, so use separate directories for dev, staging and prod."
---

## Many states, one configuration

A **workspace** is a named state that belongs to a working directory. Every directory starts with one, called `default`. Create more and the same code can run several times, each run with its own state and so its own, separate set of objects.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="One configuration directory with one backend contains three workspaces, each with its own state: default, staging and qa. Only the selected workspace, staging, is used by plan and apply. The other two are untouched.">
    <defs><marker id="ws-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 105H371" stroke-dasharray="6 5" marker-end="url(#ws-head)" />
    <path class="edge" d="M241 105H311V35H371" stroke-dasharray="6 5" marker-end="url(#ws-head)" />
    <path class="edge" d="M241 105H311V175H371" stroke-dasharray="6 5" marker-end="url(#ws-head)" />
    <path class="edge" d="M581 105H651" marker-end="url(#ws-head)" />
    <text class="edge-label" x="476" y="76">selected</text>
    <g class="node node--proc"><rect x="1" y="75" width="240" height="60" rx="8" /><text x="121" y="105">one configuration</text></g>
    <g class="node node--muted"><rect x="371" y="15" width="210" height="40" rx="8" /><text x="476" y="35">state: default</text></g>
    <g class="node node--ok"><rect x="371" y="85" width="210" height="40" rx="8" /><text x="476" y="105">state: staging</text></g>
    <g class="node node--muted"><rect x="371" y="155" width="210" height="40" rx="8" /><text x="476" y="175">state: qa</text></g>
    <g class="node node--call"><rect x="651" y="85" width="90" height="40" rx="8" /><text x="696" y="105">apply</text></g>
  </svg>
  <figcaption>Commands act on the selected workspace only; switching changes which state they read and write</figcaption>
</figure>

| Command | Does |
|---|---|
| `terraform workspace list` | list them; `*` marks the current one |
| `terraform workspace show` | print the current name |
| `terraform workspace new NAME` | create and switch; `-state=FILE` starts it from an existing state file |
| `terraform workspace select NAME` | switch; `-or-create` makes it if missing |
| `terraform workspace delete NAME` | delete; refuses if it still tracks resources, unless `-force` |

A new workspace is **empty**: a plan there wants to create everything, whatever exists in the others.

## terraform.workspace

The name is available in code as `terraform.workspace`, so one configuration can name or size things per workspace:

```hcl
resource "random_pet" "name" {
  for_each = toset(["api", "web"])
  prefix   = each.key
}

resource "local_file" "note" {
  filename = "${path.module}/out/${terraform.workspace}.txt"
  content  = join(",", [for p in random_pet.name : p.id])
}
```

```
$ terraform workspace new staging
Created and switched to workspace "staging"!

You're now on a new, empty workspace. Workspaces isolate their state,
so if you run "terraform plan" Terraform will not see any existing state
for this configuration.
$ terraform apply -auto-approve
Apply complete! Resources: 3 added, 0 changed, 0 destroyed.
$ ls out
default.txt  staging.txt
```

Common uses are a name suffix, a smaller instance size outside `default`, and a tag. Prefer values from variables over `terraform.workspace == "default" ? ...` conditions scattered through the code: the conditions hide what each environment gets.

## Where the states live

| Item | Place |
|---|---|
| local backend: each non-default state | `terraform.tfstate.d/NAME/terraform.tfstate` (default stays `terraform.tfstate`) |
| remote backends | stored by the backend, with the name added to the state path or key |
| which workspace you have selected | `.terraform/environment` in your working directory, so two people on one backend can work in different workspaces |

The name must be safe to use in a URL path (letters, digits, dashes and the like). Workspaces are shared with everyone who uses the backend: they are not private.

Deleting a workspace that still tracks resources is blocked, for good reason:

```
$ terraform workspace delete staging
Error: Workspace is not empty

Workspace "staging" is currently tracking the following resource instances:
  - local_file.note
  - random_pet.name["api"]
  - random_pet.name["web"]
```

`-force` deletes the state and leaves the objects behind, unmanaged. Run `terraform destroy` in the workspace first. The `default` workspace cannot be deleted at all.

> **Note:** These CLI workspaces are not the workspaces of HCP Terraform. There a workspace is a whole unit with its own code, variables, state and run history, closer to a separate directory than to this feature.

## Workspaces or directories?

All workspaces of a directory use the **same backend and the same credentials**. That one fact decides most cases.

| Situation | Workspaces | Separate directories (or repositories) |
|---|---|---|
| a throwaway copy to test a change, destroyed afterwards | good fit | more work |
| per-branch preview environments | good fit | more work |
| dev, staging and prod with different accounts or access rules | **no**: one backend, one credential set | yes: each has its own backend and role |
| parts of a system owned by different teams | no | yes: split along ownership |
| environments that must differ in structure, not just in size | awkward: `count` and conditions everywhere | yes |
| you want a prod state that nobody can reach by typing the wrong `select` | no: one command switches | yes |

The usual layout for permanent environments is one thin root module per environment (a backend block plus a few `module` calls with different arguments) over shared modules. Terragrunt, later in this course, automates exactly that layout. Workspaces stay useful for short-lived copies of one thing.

> **Key idea:** A workspace is another state file for the same code and the same backend; use it for temporary copies, and use separate directories with their own backends where environments need different credentials, structure or owners.
