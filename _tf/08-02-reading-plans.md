---
title: "Reading plans"
order: 2
level: cli-workflow
summary: "How terraform plan works out a change, what the symbols and annotations in its output mean and how to review a plan quickly."
topics: ["plan", "diff symbols", "forces replacement", "-detailed-exitcode"]
takeaways:
  - "Plan refreshes state, compares it with your code, then proposes actions; it changes nothing."
  - "Symbols: `+` create, `-` destroy, `~` update in place, `-/+` replace, `<=` read."
  - "A replacement counts twice in the summary: `1 to add, 1 to destroy` is often one replace."
  - "Search the plan for `forces replacement` and check the destroy count before approving."
  - "`-detailed-exitcode` returns 2 when changes exist, which makes a simple drift check."
---

## What plan does

`terraform plan` answers one question: what would Terraform do right now to make reality match the code? It changes nothing. It compares three things.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 224" role="img" aria-label="Terraform plan compares three inputs: the configuration, the state, and the real objects it refreshes through the providers. The comparison produces a list of actions: create, update, replace or destroy.">
    <defs><marker id="plan-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M232 40L328 98" marker-end="url(#plan-head)" />
    <path class="edge" d="M232 110H328" marker-end="url(#plan-head)" />
    <path class="edge" d="M232 180L328 122" marker-end="url(#plan-head)" />
    <path class="edge" d="M482 110H538" marker-end="url(#plan-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="230" height="40" rx="8" /><text x="116" y="40">configuration: wanted</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="230" height="40" rx="8" /><text x="116" y="110">state: last known</text></g>
    <g class="node node--muted"><rect x="1" y="160" width="230" height="40" rx="8" /><text x="116" y="180">real objects: refreshed</text></g>
    <g class="node node--call"><rect x="330" y="90" width="150" height="40" rx="8" /><text x="405" y="110">plan: compare</text></g>
    <g class="node node--ok"><rect x="540" y="90" width="158" height="40" rx="8" /><text x="619" y="110">list of actions</text></g>
  </svg>
  <figcaption>Plan reads the code, the state and (through the providers) the real objects, then proposes the actions that close the gap</figcaption>
</figure>

1. **Refresh.** For every object in state it asks the provider for the current values, so changes made outside Terraform show up.
2. **Compare.** It evaluates the configuration into the wanted values and diffs them against the refreshed state.
3. **Propose.** It lists create, update, replace and destroy actions, in dependency order.

A plan that is shown but not saved is a **speculative plan**: a preview. Use it in code review ("what will this pull request do?"). It can be out of date by the time you apply, so the plan you trust is the one produced right before the apply (or the saved one, see the next module).

## The symbols

Terraform puts one symbol at the start of every line it will change:

| Symbol | Action | Typical cause |
|---|---|---|
| `+` | create | a new resource block, or a new nested attribute |
| `-` | destroy | the block was deleted from the code, or `terraform destroy` |
| `~` | update in place | a changeable argument has a new value |
| `-/+` | replace: destroy, then create | an argument that cannot change in place; the line says `# forces replacement` |
| `<=` | read | a data source that has to be read during apply |

Here is a real plan from the demo, after changing the `greeting` variable from `hello` to `hi`. The `local_file` content cannot be edited in place, so it is replaced:

```
$ terraform plan -var 'greeting=hi'

Terraform will perform the following actions:

  # local_file.motd must be replaced
-/+ resource "local_file" "motd" {
      ~ content              = <<-EOT # forces replacement
          - hello from allowed-deer
          + hi from allowed-deer
        EOT
      ~ content_md5          = "508b74841298fe2925f80d4b516df2f3" -> (known after apply)
      ~ id                   = "254a056d40c9a963fd55fccd0e249785a4e11ed7" -> (known after apply)
        # (3 unchanged attributes hidden)
    }

  # terraform_data.note will be updated in-place
  ~ resource "terraform_data" "note" {
        id     = "3815aea1-a47e-4081-8303-49494dada5e2"
      ~ input  = "hello" -> "hi"
      ~ output = "hello" -> (known after apply)
    }

Plan: 1 to add, 1 to change, 1 to destroy.
```

The header of each block says why: "will be created", "will be updated in-place", "must be replaced" (an argument forced it), "will be replaced, as requested" (you used `-replace`, see the Modes module), and for deletions "will be destroyed" with the reason `(because random_password.db is not in configuration)`.

## Annotations you will see

| Text | Meaning |
|---|---|
| `(known after apply)` | the value does not exist yet; the provider will fill it in during apply |
| `# forces replacement` | this change is the reason the object is rebuilt |
| `# (3 unchanged attributes hidden)` | Terraform shows only what changes |
| `(sensitive value)` | marked sensitive; hidden in the display, not in state |
| `-> null` | the attribute goes away with the object |
| `will be read during apply` | a data source that depends on something not built yet |

A data source whose inputs are not known yet is read late, and the plan shows it with the `<=` symbol:

```
  # data.local_file.cfg will be read during apply
  # (depends on a resource or a module with changes pending)
 <= data "local_file" "cfg" {
      + content  = (known after apply)
      + filename = "./cfg.txt"
        ...
    }
```

### The summary line

```
Plan: 1 to add, 1 to change, 1 to destroy.
```

A replacement counts twice: once as an add and once as a destroy. So `Plan: 1 to add, 0 to change, 1 to destroy` is often **one replacement**, not a create and an unrelated delete. Below it, `Changes to Outputs:` lists output values that will change, even if no resource does.

### Changes made outside Terraform

If an object differs from state, plan starts with a note ("Objects have changed outside of Terraform") that lists what it found during refresh, then plans against the new reality. Edit the demo's `motd.txt` by hand and the local provider sees a file that no longer matches, so the next plan recreates it: `local_file.motd will be created`, 1 to add. That is drift being corrected, and the note at the top tells you it happened.

## Reviewing a plan

Read a plan from the bottom up: first the summary, then the risky lines.

1. Look at the destroy count. Any `-` or `-/+` on a database, a bucket, a disk or an IP address needs a human reason.
2. Search for `forces replacement` and find the argument. Often a tag or a name change nobody meant to be destructive.
3. Check that the number of changes matches the size of your edit. A one-line change with 40 resources in the plan means a shared value (a provider setting, a `locals` entry) moved.
4. Unexpected `-> null` or "changed outside of Terraform" means a teammate or a console edit, not your code.

## Options that shape the plan

| Option | Effect |
|---|---|
| `-var 'name=value'` | set one input variable (quote it for your shell; no spaces around `=`) |
| `-var-file=FILE` | set many variables from a file; better than `-var` for lists and maps |
| `-out=FILE` | save the plan (next module) |
| `-detailed-exitcode` | exit 0 = no changes, 1 = error, 2 = changes present |
| `-lock-timeout=DUR` | wait for a held state lock; `-lock=false` skips locking and is dangerous when others work on the same state |
| `-compact-warnings` | warnings as one line each |
| `-no-color` | plain text for logs |
| `-parallelism=N` | concurrent operations (graph module) |
| `-input=false` | fail instead of prompting for a missing variable |

`-var 'greeting = x'` fails with an "Invalid -var option" error because of the spaces around the equals sign. For anything beyond a string or number, a variable file avoids all shell quoting:

```
$ terraform plan -var-file=prod.tfvars
```

`-detailed-exitcode` is the simplest drift check for a scheduled job: exit 2 means the real world and the code disagree. Pipelines that run plan on pull requests usually use it, and the Automation section shows how.

> **Note:** the plan file, state and `-json` output can contain secret values in clear text even where the screen shows `(sensitive value)`. The Secrets section explains how to keep them out.

> **Key idea:** a plan is a diff between your code and a refreshed state; read the symbols (`+ - ~ -/+ <=`), the `forces replacement` notes and the summary line before anything is applied.
