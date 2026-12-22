---
title: "Addresses & inspection"
order: 2
level: state
summary: "How a resource instance address is built, how to quote it in a shell, and the read-only state commands: list, show, pull, identities and JSON output."
topics: ["resource address", "state list", "state show", "state pull"]
takeaways:
  - "An address is module path, `TYPE.NAME` and instance key: `module.app[1].random_pet.name[\"api\"]`."
  - "Leave out the key to mean all instances; a module path alone means everything in that module."
  - "Single-quote addresses in the shell: `terraform state show 'random_pet.name[\"api\"]'`."
  - "`state list -id=ID` finds which block owns a real object you saw in the console."
  - "`state pull > before.json` takes a safe copy before any change."
---

## The address

Every state command, and plenty of others (`-target`, `-replace`, `moved` blocks), points at objects with a **resource address**. It has up to three parts:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>module.app[1]</code><small>module path</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--2"><code>random_pet.name</code><small>resource: type, name</small></span>
    <span class="part part--3"><code>["api"]</code><small>instance key</small></span>
  </div>
  <figcaption>An address selects one instance of one resource inside one module instance</figcaption>
</figure>

| Part | Form | If you leave it out |
|---|---|---|
| Module path | `module.NAME`, repeated for nesting: `module.a.module.b`; add `[0]` or `["key"]` when the module call uses `count` or `for_each` | the root module |
| Resource | `TYPE.NAME` | a module path alone means "everything in that module" |
| Instance key | `[0]` for `count`, `["key"]` for `for_each` | all instances of the resource |

So `random_pet.name` is every instance, `random_pet.name["api"]` is one, `module.app` is every resource in every instance of the module and `module.app[1]` is only the second instance. A resource without `count` or `for_each` has exactly one instance and its address has no key. Data sources are addressed with a `data.` prefix: `data.local_file.motd`.

> **Note:** The shell sees `[`, `]` and `"` before Terraform does. On Linux and macOS put the whole address in single quotes: `terraform state show 'random_pet.name["api"]'`. In PowerShell and `cmd.exe` the quoting rules differ (escape the inner double quotes with a backslash); test with a read-only command such as `state show` first.

## Read-only commands

These never change anything, take no backup and are safe in any state.

| Command | Shows | Use it to |
|---|---|---|
| `terraform state list [address...]` | one address per line, root module first, then deeper modules | see what Terraform manages; filter with a partial address |
| `terraform state list -id=ID` | the address whose `id` attribute equals `ID` | find which block owns a real object |
| `terraform state show ADDRESS` | the attributes of one resource instance, in HCL-like form | check what Terraform believes about an object |
| `terraform state show -json ADDRESS` | the same as JSON (Terraform 1.16 and later) | feed it to `jq` or a script |
| `terraform state identities -json [address...]` | the identity of each instance that has one | see the typed identity used to import objects (Terraform only; OpenTofu 1.12 has no such command) |
| `terraform state pull` | the raw state JSON of the current workspace on stdout | take a snapshot; read values with `jq` |
| `terraform show` / `terraform show -json` | the whole state, human or machine readable | reports and automation |
| `terraform output [-json]` | the root module outputs | scripts that need one value |

A configuration with `for_each` and one local file, applied once:

```
$ terraform state list
local_file.note
random_pet.name["api"]
random_pet.name["web"]
$ terraform state list -id=web-feasible-cub
random_pet.name["web"]
$ terraform state show 'random_pet.name["api"]'
# random_pet.name["api"]:
resource "random_pet" "name" {
    id        = "api-enabled-eft"
    length    = 2
    prefix    = "api"
    separator = "-"
}
```

A filter by module lists that module and everything below it:

```
$ terraform state list 'module.app[1]'
module.app[1].random_pet.this
```

The output is one item per line on purpose: `terraform state list | grep aws_iam | wc -l` or `| xargs` into a loop are the normal way to work on many objects. For a bulk change, review the list first and run the change with `-dry-run` where the command has it.

## Which command for which question

| Question | Command |
|---|---|
| "Is this resource under Terraform's control?" | `state list` with a filter |
| "Which block created this ID I found in the console?" | `state list -id=...` |
| "What attributes does Terraform remember?" | `state show` |
| "What would a script see?" | `show -json`, `output -json`, `state show -json` |
| "I need a copy before I change anything" | `state pull > before.json` |

`state pull` also upgrades the copy to the format of your installed Terraform before printing it, so it cannot tell you which version last wrote the state in a remote backend.

> **Key idea:** An address is module path, resource and instance key, quoted for the shell; `state list`, `state show` and `state pull` read the record without touching it, and their line-oriented output is built for `grep` and `jq`.
