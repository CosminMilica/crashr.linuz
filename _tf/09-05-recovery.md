---
title: "Recovery"
order: 5
level: state
summary: "When state goes wrong: backups, state pull and push with their serial and lineage checks, tainted objects and apply -replace."
topics: ["state push", "serial", "lineage", "-replace"]
takeaways:
  - "Damaged record: restore with `state pull` and `state push`; damaged object: `apply -replace`."
  - "`state push` refuses an older serial or an unrelated lineage; `-force` overrides, so read the next plan carefully."
  - "A restored state can miss new objects and list destroyed ones; bring missing ones back with `import` blocks."
  - "A half-failed create leaves the object tainted and the next plan replaces it; `untaint` clears the mark."
  - "Turn on versioning for remote state before you need it; it is the backup that survives a lost runner."
---

## Two kinds of trouble

State problems come in two shapes, and they need different tools.

| Shape | Example | Tool |
|---|---|---|
| **The record is damaged** | a bad `state mv`, a lost or overwritten file, a half-finished apply | restore a backup with `state pull` and `state push` |
| **The object is damaged** | a server that boots but whose software crashed, a resource that Terraform marked as failed | replace the object: `apply -replace` |

A third case, a stuck lock, is in the Locking module.

## Where backups come from

| Source | What it holds |
|---|---|
| `terraform.tfstate.backup` | the previous snapshot of a local state, written by each apply |
| `terraform.tfstate.TIMESTAMP.backup` | one per `state mv`, `rm` or `replace-provider` run on local state |
| versioning on the state bucket | every past version of a remote state (the Backends section covers turning it on) |
| your own `state pull > before.json` | the snapshot you took before starting |

Turn on versioning for every remote state store before you need it; it is the only backup that survives a lost workstation or CI runner.

## Pull, fix, push

`state pull` prints the current state; `state push FILE` replaces the stored state with a file (`-` reads stdin). Together they let you restore an older snapshot or apply a repair that no command offers.

```
$ terraform state pull > current.json
$ cp terraform.tfstate.1797939003.backup good.json
$ terraform state push good.json
```

Terraform will not push blindly. It checks the two identifiers from the first module of this section:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="The checks of state push. The file is read and then compared with the stored state. If the lineage differs, the push is refused because the states are unrelated. If the stored serial is higher than the file's serial, the push is refused because it would lose newer changes. Only if both checks pass is the state written. The force flag skips both checks.">
    <defs><marker id="rec-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H231" marker-end="url(#rec-head)" />
    <path class="edge" d="M401 30H461" marker-end="url(#rec-head)" />
    <path class="edge" d="M631 30H661" marker-end="url(#rec-head)" />
    <path class="edge" d="M316 52V130" marker-end="url(#rec-head)" />
    <path class="edge" d="M556 52V130" marker-end="url(#rec-head)" />
    <text class="edge-label" x="360" y="95">differs</text>
    <text class="edge-label" x="640" y="95">stored is higher</text>
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">state push</text></g>
    <g class="node node--call"><rect x="231" y="10" width="170" height="40" rx="8" /><text x="316" y="30">same lineage?</text></g>
    <g class="node node--call"><rect x="461" y="10" width="170" height="40" rx="8" /><text x="546" y="30">serial ok?</text></g>
    <g class="node node--ok"><rect x="661" y="10" width="80" height="40" rx="8" /><text x="701" y="30">write</text></g>
    <g class="node node--muted"><rect x="216" y="130" width="200" height="40" rx="8" /><text x="316" y="150">refused: unrelated</text></g>
    <g class="node node--muted"><rect x="456" y="130" width="200" height="40" rx="8" /><text x="556" y="150">refused: older</text></g>
  </svg>
  <figcaption>-force skips both checks, and then the destination is simply overwritten</figcaption>
</figure>

```
$ terraform state push old.json
Error: Failed to write the imported state

cannot import state with serial 4 over newer state with serial 5

$ terraform state push other.json
Error: Failed to write the imported state

cannot import state with lineage "00000000-0000-0000-0000-000000000000" over
unrelated state with lineage "87e7083c-dadf-8244-1e42-97348aa83359"
```

The first refusal is the useful one in a restore. An older snapshot has a lower serial, so the push stops: Terraform assumes you would lose changes. When you really mean to go back, add `-force` and read the next plan with care, because everything built after the snapshot is now unknown to Terraform:

```
$ terraform state push -force old.json
$ terraform plan
  # random_integer.extra will be created
Plan: 1 to add, 0 to change, 0 to destroy.
```

> **Note:** A restored state can be wrong in both directions: objects destroyed after the snapshot are still listed, and objects created after it are missing, so a plan wants to create them again (and may clash with what exists). Bring the missing ones back with `import` blocks (Refactoring section) before you apply.

The file must be UTF-8 without a byte order mark. In PowerShell, redirect with `Set-Content` rather than `>` to get that.

## Tainted: Terraform's own "this is broken"

When an apply fails part-way through creating a resource (a provisioner that exits non-zero, a call that errors after the object exists), Terraform keeps the object and marks it **tainted**. The next plan replaces it:

```
$ terraform plan
  # terraform_data.setup is tainted, so it must be replaced
Plan: 1 to add, 0 to change, 1 to destroy.
$ terraform state show terraform_data.setup
# terraform_data.setup: (tainted)
resource "terraform_data" "setup" {
    id = "389827c6-11f6-fb08-5a1b-64ed7f27a1e5"
}
```

If you inspect the object and decide it is fine, `terraform untaint ADDRESS` clears the mark.

## Replace on demand

Sometimes Terraform cannot know an object is bad: the VM is up but the software inside crashed. Ask for a replacement in the plan itself:

```
$ terraform apply -replace=random_pet.helper
  # random_pet.helper will be replaced, as requested
Plan: 2 to add, 0 to change, 1 to destroy.
```

The flag works on `plan` too, so a reviewer sees the replacement before it happens, and it takes the same quoted addresses as the state commands. The older `terraform taint ADDRESS` marks an object in a separate step and is deprecated: it writes a tainted snapshot that anyone's plan would act on in between. Use `-replace`.

## A recovery checklist

1. Stop other runs. Check the lock, do not break it blindly.
2. Make a copy of the **current** state (`state pull`) even if it looks broken.
3. Find the last good snapshot: backup file, bucket version, your own copy.
4. Push it (`-force` if it is older), then `terraform plan` and read every line.
5. Fix the differences with `import`, `state rm` or `state mv`, one at a time, planning after each.

> **Key idea:** A backup or a `state pull` snapshot restores a damaged record through `state push`, which refuses unrelated or older states unless you force it; for a damaged object, use `apply -replace` instead of touching the record.
