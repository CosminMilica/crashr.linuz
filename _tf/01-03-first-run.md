---
title: "First run"
order: 3
level: what-is-terraform
summary: "Install Terraform, write a two-resource configuration that touches only your disk, and run init, plan, apply and destroy end to end."
topics: ["install", "init", "plan", "apply"]
takeaways:
  - "`init` downloads providers into `.terraform/` and writes `.terraform.lock.hcl`; repeat it after adding a provider or module."
  - "`plan` changes nothing; `(known after apply)` marks a value that does not exist yet."
  - "`apply` shows the plan and waits for `yes`; `-auto-approve` is for automation only."
  - "Plan symbols: `+` create, `-` destroy, `~` update in place, `-/+` replace."
  - "Commit `*.tf` and `.terraform.lock.hcl`; never commit `.terraform/` or `terraform.tfstate`, which may hold secrets."
---

## Install

Terraform is a single static binary. Use whichever route fits your machine:

| Route | Command or action |
|---|---|
| macOS (Homebrew) | `brew tap hashicorp/tap` then `brew install hashicorp/tap/terraform` |
| Debian, Ubuntu, Fedora, RHEL | add HashiCorp's package repository, then install the `terraform` package |
| Any OS | download the zip for your platform, unpack it, put `terraform` on your `PATH` |
| Version manager | `tfenv` or `tenv` install several versions side by side and pick one per project |

A version manager earns its place in a team: different projects pin different versions, and a configuration written for a newer release cannot be run by an older one. Check the install with:

```
$ terraform version
```

> **Note:** the commands in this course work the same with OpenTofu, the open-source fork described later in this section: replace `terraform` with `tofu`.

## A configuration that is safe to run

The first example needs no cloud account. It uses two providers that only work inside your directory: `random` (makes random values) and `local` (writes files). Create an empty directory and put this in `main.tf`:

```hcl
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
  }
}

resource "random_pet" "server" {
  length = 2
}

resource "local_file" "motd" {
  filename = "${path.module}/motd.txt"
  content  = "Welcome to ${random_pet.server.id}\n"
}

output "server_name" {
  value = random_pet.server.id
}
```

Three kinds of block appear here:

| Block | Purpose |
|---|---|
| `terraform { required_providers }` | which plugins this configuration needs, where to get them and which versions are acceptable |
| `resource "type" "name"` | an object to manage; `random_pet.server` is how the rest of the file refers to it |
| `output` | a value printed at the end and stored for later use |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 184" role="img" aria-label="The four commands of a first run in order: init, plan, apply, destroy. Under each is what it produces. init downloads plugins and writes a lock file. plan shows a preview and changes nothing. apply creates the real objects and writes the state file. destroy removes the objects and empties the state.">
    <defs><marker id="run-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 35H201" marker-end="url(#run-head)" />
    <path class="edge" d="M361 35H401" marker-end="url(#run-head)" />
    <path class="edge" d="M561 35H601" marker-end="url(#run-head)" />
    <path class="edge" d="M81 60V110" marker-end="url(#run-head)" />
    <path class="edge" d="M281 60V110" marker-end="url(#run-head)" />
    <path class="edge" d="M481 60V110" marker-end="url(#run-head)" />
    <path class="edge" d="M681 60V110" marker-end="url(#run-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="160" height="50" rx="8" /><text x="81" y="35">init</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="160" height="50" rx="8" /><text x="281" y="35">plan</text></g>
    <g class="node node--call"><rect x="401" y="10" width="160" height="50" rx="8" /><text x="481" y="35">apply</text></g>
    <g class="node node--muted"><rect x="601" y="10" width="160" height="50" rx="8" /><text x="681" y="35">destroy</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="160" height="60" rx="8" /><text x="81" y="132">plugins and</text><text x="81" y="154">lock file</text></g>
    <g class="node node--muted"><rect x="201" y="110" width="160" height="60" rx="8" /><text x="281" y="132">a preview,</text><text x="281" y="154">nothing changes</text></g>
    <g class="node node--ok"><rect x="401" y="110" width="160" height="60" rx="8" /><text x="481" y="132">real objects</text><text x="481" y="154">and state file</text></g>
    <g class="node node--muted"><rect x="601" y="110" width="160" height="60" rx="8" /><text x="681" y="132">objects gone,</text><text x="681" y="154">state emptied</text></g>
  </svg>
  <figcaption>Each command has one job; only apply and destroy change anything</figcaption>
</figure>

## init

`terraform init` prepares the directory. It reads `required_providers`, downloads the plugins into a hidden `.terraform/` directory and writes `.terraform.lock.hcl`, which records the exact versions and checksums chosen:

```
$ terraform init
Initializing the backend...
Initializing provider plugins...
- Finding hashicorp/local versions matching "~> 2.5"...
- Finding hashicorp/random versions matching "~> 3.6"...
- Installing hashicorp/random v3.9.1...
- Installing hashicorp/local v2.9.1...
...
Terraform has been successfully initialized!
```

Run `init` once per new directory, and again whenever you add a provider or module or change the backend. It is safe to repeat.

## plan

`terraform plan` compares your files with reality and prints what it would do. It changes nothing:

```
$ terraform plan
Terraform will perform the following actions:

  # local_file.motd will be created
  + resource "local_file" "motd" {
      + content  = (known after apply)
      + filename = "./motd.txt"
      ...
    }

  # random_pet.server will be created
  + resource "random_pet" "server" {
      + id        = (known after apply)
      + length    = 2
      + separator = "-"
    }

Plan: 2 to add, 0 to change, 0 to destroy.

Changes to Outputs:
  + server_name = (known after apply)
```

Two things are worth noticing. The `+` marks a resource that will be created. And `(known after apply)` marks a value that does not exist yet: the pet name is chosen during the apply, so the file content, which depends on it, cannot be shown yet either.

## apply

`terraform apply` makes a plan, shows it and waits for you to type `yes`. (Add `-auto-approve` to skip the question; only automation should.) Then it executes in graph order:

```
$ terraform apply
...
random_pet.server: Creating...
random_pet.server: Creation complete after 0s [id=witty-koi]
local_file.motd: Creating...
local_file.motd: Creation complete after 0s [id=c50b9d78ab6a154f3e70dfaa29e2ac375fd9206b]

Apply complete! Resources: 2 added, 0 changed, 0 destroyed.

Outputs:

server_name = "witty-koi"
```

The pet was created first because the file refers to it. Your directory now holds `motd.txt` and a new `terraform.tfstate`. Run `terraform plan` again:

```
$ terraform plan
No changes. Your infrastructure matches the configuration.
```

That is the declarative model at work: nothing to do, so nothing is done.

## Change something

Edit `random_pet` to `length = 3` and plan again. The pet name cannot be changed in place, so Terraform shows a replacement:

```
$ terraform plan
  # random_pet.server must be replaced
-/+ resource "random_pet" "server" {
      ~ id        = "witty-koi" -> (known after apply)
      ~ length    = 2 -> 3 # forces replacement
        # (1 unchanged attribute hidden)
    }
...
Plan: 2 to add, 0 to change, 2 to destroy.
```

The file is replaced too, because its content depends on the pet name. A change in one place spread along the dependency graph, and the plan showed it all before anything happened. The symbols are:

| Symbol | Meaning |
|---|---|
| `+` | create |
| `-` | destroy |
| `~` | update in place |
| `-/+` | destroy and create again (replace) |

You can also try drift. Change `motd.txt` by hand and plan: Terraform notices the file no longer holds the content it wrote, and plans to create it again as declared.

## destroy

`terraform destroy` plans the removal of everything in the state, asks for confirmation and deletes in reverse order:

```
$ terraform destroy -auto-approve
...
Destroy complete! Resources: 2 destroyed.
```

## What to commit

| File or directory | Commit it? | Why |
|---|---|---|
| `*.tf` | yes | the configuration is the product |
| `.terraform.lock.hcl` | yes | pins provider versions for everyone, including CI |
| `.terraform/` | no | downloaded plugins, recreated by `init` |
| `terraform.tfstate`, `*.tfstate.backup` | no | may hold secrets; later you move it to a shared remote backend |

> **Key idea:** `init` fetches the plugins, `plan` shows the difference without touching anything, `apply` executes the reviewed plan and records the result in state, and `destroy` removes it all; always read the plan.
