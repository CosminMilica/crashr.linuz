---
title: "Editing state"
order: 4
level: state
summary: "The low-level state surgery tools: state mv to rename or move, state rm to forget an object, replace-provider, backups and a safe workflow."
topics: ["state mv", "state rm", "replace-provider", "-dry-run"]
takeaways:
  - "Renaming a block looks like destroy plus create; `state mv OLD NEW` rebinds the object without touching it."
  - "After any state edit, run `plan`: if it is not empty, you moved to the wrong address."
  - "`state rm` makes Terraform forget an object; if the code still declares it, the next plan creates a second one."
  - "Prefer `moved` and `removed` blocks, which are reviewed and replayed for everyone, over manual commands."
  - "Writing commands make a backup, but take your own with `state pull > before.json` first; `-dry-run` previews."
---

## When you need it

The state binds an address to an object. If you change the address in your code (rename a block, move it into a module, change `count` to `for_each`), Terraform sees the old address vanish and a new one appear. Its plan is: destroy the old object, create a new one. For a random name that is harmless. For a database it is a disaster.

There are three honest ways out. This module covers the manual one, the `state` commands. The Refactoring section covers the better one: `moved` and `removed` blocks in the code, which are reviewed in the plan, replayed by everyone who uses the module and need no coordination. **Prefer those.** Keep `state mv` and `state rm` for what code cannot express, or for a quick one-off in a state only you use.

| You want to | Config-driven (preferred) | Manual command |
|---|---|---|
| rename or move an object to another address | `moved` block | `state mv` |
| stop managing an object but keep it alive | `removed` block with `destroy = false` | `state rm` |
| switch the provider that owns existing objects | (none) | `state replace-provider` |
| recreate an object | (none) | `apply -replace=ADDRESS` (Recovery module) |

## state mv

`terraform state mv SOURCE DESTINATION` re-binds the object that SOURCE points at to DESTINATION. The object is not touched; only the record changes. The standard flow for a rename:

1. Change the code (`worker` becomes `helper`).
2. Run `plan`. It proposes a destroy and a create:

```
$ terraform plan
  # random_pet.helper will be created
  # random_pet.worker will be destroyed
  # (because random_pet.worker is not in configuration)
Plan: 1 to add, 0 to change, 1 to destroy.
```

3. Run the move, then plan again:

```
$ terraform state mv random_pet.worker random_pet.helper
Move "random_pet.worker" to "random_pet.helper"
Successfully moved 1 object(s).
$ terraform plan
No changes. Your infrastructure matches the configuration.
```

The plan after the move is the check: if it is not empty, you moved to the wrong address.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="Before the move, the address random_pet.worker points at a real object with id healthy-herring. After state mv, the address random_pet.helper points at the same object and the old address is gone. The object itself does not change.">
    <defs><marker id="mv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 30H351" stroke-dasharray="6 5" marker-end="url(#mv-head)" />
    <path class="edge" d="M141 52V140" stroke-dasharray="6 5" marker-end="url(#mv-head)" />
    <path class="edge" d="M531 52V140" marker-end="url(#mv-head)" />
    <text class="edge-label" x="286" y="20">state mv</text>
    <text class="edge-label" x="95" y="100">before</text>
    <text class="edge-label" x="575" y="100">after</text>
    <g class="node node--muted"><rect x="1" y="10" width="220" height="40" rx="8" /><text x="111" y="30">random_pet.worker</text></g>
    <g class="node node--ok"><rect x="351" y="10" width="220" height="40" rx="8" /><text x="461" y="30">random_pet.helper</text></g>
    <g class="node node--call"><rect x="171" y="140" width="400" height="50" rx="8" /><text x="371" y="165">object  id = healthy-herring</text></g>
  </svg>
  <figcaption>Only the label on the record moves; the real object stays where it is</figcaption>
</figure>

More forms (quote addresses, see the Addresses module):

| Goal | Command |
|---|---|
| one `count` instance | `terraform state mv 'random_integer.port[0]' 'random_integer.listen[0]'` |
| one `for_each` instance | `terraform state mv 'random_pet.name["api"]' 'random_pet.name["gateway"]'` |
| into a module | `terraform state mv random_pet.worker module.worker.random_pet.worker` |
| a whole module into another | `terraform state mv module.app module.parent.module.app` |
| from no key to a key | `terraform state mv random_pet.main 'random_pet.all[0]'` |

Rules: source and destination must be the same kind (instance to instance, module to module), and a resource can only move to an address with the **same resource type**. Add `-dry-run` to see what would move:

```
$ terraform state mv -dry-run 'random_pet.name["api"]' 'random_pet.name["gateway"]'
Would move "random_pet.name[\"api\"]" to "random_pet.name[\"gateway\"]"
```

> **Note:** In a team, a rename has two halves: the code change and the state move. Between them, anyone else's plan proposes to destroy the object. Agree on who runs the move, run it right after the merge and stop other applies meanwhile (the lock helps only while the command runs). This coordination cost is the main reason to prefer `moved` blocks.

## state rm

`terraform state rm ADDRESS...` makes Terraform **forget** objects. They keep existing; the state just no longer lists them.

```
$ terraform state rm -dry-run 'random_integer.port[1]'
Would remove random_integer.port[1]
$ terraform state rm 'random_integer.port[1]'
Removed random_integer.port[1]
Successfully removed 1 resource instance(s).
$ terraform plan
  # random_integer.port[1] will be created
Plan: 1 to add, 0 to change, 0 to destroy.
```

That last plan is the thing to understand: if the code still declares the resource, Terraform will try to create a **second** object. Remove the block from the code too, or the next apply may fail on a name clash or leave you with a duplicate. A module address (`module.app`) forgets everything inside it.

Typical uses: handing an object to another configuration (then import it there), or detaching something that must outlive its Terraform stack. A forgotten object is yours to clean up or re-import by hand.

## state replace-provider

State records the full source address of each provider. If you move to a fork or a private mirror of a provider, or the provider's namespace changes, the old objects still point at the old source. This rewrites it everywhere, without recreating anything:

```
$ terraform state replace-provider hashicorp/aws registry.acme.corp/acme/aws
```

It asks for approval (`-auto-approve` skips it). Change `required_providers` in the code to match, then run `terraform init -upgrade`.

## Backups and safety

- Every command that **writes** state also writes a timestamped backup file (`terraform.tfstate.1797939003.backup`). You cannot turn it off; delete the files yourself when you are done. Read-only commands write none.
- State commands work on remote state in the same way (just slower, one round trip per read and write), and they take the lock.
- Take your own snapshot first: `terraform state pull > before.json`. A backup next to the code is no help in CI, where the working directory disappears.
- Work one object at a time and run `plan` after each step. A plan with unexpected creates or destroys means stop.

> **Key idea:** `state mv` rebinds an object to a new address, `state rm` makes Terraform forget it and `state replace-provider` rewrites the provider source; all three change only the record, so check each with a plan, and prefer `moved` and `removed` blocks when a reviewable change will do.
