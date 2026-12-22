---
title: "Inspecting"
order: 6
level: cli-workflow
summary: "Read state, plan files and outputs from the command line: show, output (-raw and -json), state list and state show."
topics: ["show", "output", "state list", "-json"]
takeaways:
  - "`output`, `show` and `state list/show` only read what Terraform believes; only a plan checks the real world."
  - "Use `terraform output -raw NAME` for shell variables and `-json` for tools."
  - "Only root-module outputs are readable; expose a child value with an output in the root."
  - "`sensitive = true` hides a value on screen only; `output -raw` and the state still show it."
  - "`terraform state list` gives the exact address to use in `-replace` and `-target`."
---

## Look before you touch

After an apply you often need a value (an address, a bucket name) or a check on what Terraform believes exists. A family of read-only commands answers that. None of them changes infrastructure, and none of them needs more than the state or a plan file.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 224" role="img" aria-label="Three sources and the read-only commands that use them. The state is read by output, state list, state show and show. A saved plan file is read by show. The configuration is read by graph and console.">
    <defs><marker id="insp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 40H238" marker-end="url(#insp-head)" />
    <path class="edge" d="M170 110H238" marker-end="url(#insp-head)" />
    <path class="edge" d="M170 180H238" marker-end="url(#insp-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="168" height="40" rx="8" /><text x="85" y="40">state</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="168" height="40" rx="8" /><text x="85" y="110">plan file</text></g>
    <g class="node node--proc"><rect x="1" y="160" width="168" height="40" rx="8" /><text x="85" y="180">configuration</text></g>
    <g class="node node--ok"><rect x="240" y="20" width="458" height="40" rx="8" /><text x="469" y="40">output · state list · state show · show</text></g>
    <g class="node node--call"><rect x="240" y="90" width="458" height="40" rx="8" /><text x="469" y="110">show tfplan · show -json tfplan</text></g>
    <g class="node node--call"><rect x="240" y="160" width="458" height="40" rx="8" /><text x="469" y="180">graph · console (with state, if any)</text></g>
  </svg>
  <figcaption>Each command reads one of three sources; the graph and console commands come in the next modules</figcaption>
</figure>

| Command | Shows | Typical use |
|---|---|---|
| `terraform output` | root-module output values | get a value for a script or a person |
| `terraform show` | the whole state, human readable | "what does Terraform think exists?" |
| `terraform show FILE` | a saved plan | review before apply |
| `terraform show -json [FILE]` | state or plan as JSON | tools, policy checks |
| `terraform state list` | addresses of everything in state | find the exact address for `-replace` or `-target` |
| `terraform state show ADDR` | every attribute of one object | read generated values such as IDs |
| `terraform state identities -json` | the identity of each object, as JSON (objects whose provider defines no identity are left out) | matching state to real objects, for example before an import |

All of these look at the current workspace and backend. With a remote backend they read the remote state first, so they need the same credentials as `plan`.

## Outputs

Outputs are what a configuration chooses to publish. `terraform output` reads them from the state without planning anything.

```
$ terraform output
file = "./motd.txt"
pet = "humane-hookworm"

$ terraform output pet
"humane-hookworm"

$ terraform output -raw pet
humane-hookworm

$ terraform output -json file
"./motd.txt"
```

Three formats cover three audiences:

| Format | Output | For |
|---|---|---|
| default | human, can change between versions | reading |
| `-raw` | the bare string, number or bool, no quotes or newline | shell variables: `HOST=$(terraform output -raw host)` |
| `-json` | stable JSON, a key per output with `value`, `type` and `sensitive` | `jq` and other tools, lists and objects |

Only outputs of the **root module** exist for this command. To expose a value from a child module, add an `output` in the root that references it.

### Sensitive outputs are only hidden on screen

Marking an output `sensitive = true` keeps it out of plan and list output. It does not protect it:

```
$ terraform output
db_password = <sensitive>
db_user = "app"

$ terraform output -raw db_password
IYUp9ol3yqMS
```

Asking for one output by name, or using `-raw` or `-json`, prints the real value, and it is also in the state file. Anyone who may run `terraform output` or read the state can read it. An *ephemeral* value is different: it is never stored and `terraform output` leaves it out completely. Both ideas are the subject of the Secrets section.

## Show

`terraform show` with no argument prints the state, grouped by resource:

```
$ terraform show
# local_file.motd:
resource "local_file" "motd" {
    content              = <<-EOT
        hello from humane-hookworm
    EOT
    ...
    filename             = "./motd.txt"
    id                   = "0da1a7ec9ffd11f415ba064703db0a802be6813a"
}
```

With a path, it reads a saved plan (see the Saved plans module). `-json` produces a structured document for either. The JSON of a plan has the resource changes, the planned output changes, the configuration and the prior state. The format is versioned and meant for automation; a script should check the `format_version` field before relying on the layout.

> **Note:** `show -json` prints sensitive values in clear text, like `output -json`. Do not let CI print it into a public log.

## State, read only

Two subcommands of `terraform state` are safe to run any time:

```
$ terraform state list
local_file.motd
random_pet.name
terraform_data.note

$ terraform state show random_pet.name
# random_pet.name:
resource "random_pet" "name" {
    id        = "humane-hookworm"
    length    = 2
    separator = "-"
}
```

`state list` gives you the **address** of each object, in the form `type.name`, with `[0]` or `["key"]` for repeated resources and a `module.NAME.` prefix inside modules. Use that string exactly in `-replace` and `-target`. Add an address prefix to filter: `terraform state list module.network`. The other state subcommands, the ones that move or remove objects, change state and are covered in the State section.

## A few habits

- Run `terraform output -json` rather than scraping the default output.
- Prefer a data source or a remote state reference over copying an output into another tool by hand; the Backends section shows how stacks read each other's outputs.
- Keep secrets out of outputs. If you must output one, still treat the state as a secret store.
- Remember that all of these show Terraform's *belief*. Only a plan refreshes it against the real world.

> **Key idea:** `output`, `show` and `state list/show` read what Terraform knows without changing anything; use `-raw` for shell, `-json` for tools, and remember that sensitive outputs are hidden only on screen.
