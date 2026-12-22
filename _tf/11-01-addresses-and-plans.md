---
title: "Addresses & plans"
order: 1
level: refactoring
summary: "Why renaming a resource block destroys it, and the map of tools that change code without touching infrastructure: moved, removed, import, replace and state commands."
topics: ["address", "moved", "removed", "import"]
takeaways:
  - "Terraform links code to state by address alone, so a pure rename plans a destroy and a create."
  - "Moving into a module, adding `count` or `for_each`, or renaming a module call all change the address too."
  - "Prefer blocks (`moved`, `removed`, `import`) over `state mv`, `state rm` and `import`, because blocks show in the plan and review."
  - "After a refactor the plan must show no real creates, updates or destroys; only `has moved to`, `to import` and `to forget`."
  - "Back up with `state pull` first, then apply from the normal pipeline, not a laptop."
---

## The address is the link

Terraform ties three things together:

- a **block** in your code, such as `resource "local_file" "motd"`;
- an **entry in the state**, stored under the address `local_file.motd`;
- the **real object** that entry points to, here a file on disk.

The link between block and state entry is the address and nothing else. Terraform does not look at what the resource contains. It asks one question: "for every address in the code, is there an entry in the state?" This is why a pure rename is not harmless. Take a working configuration and rename the label from `motd` to `banner`:

```hcl
resource "local_file" "banner" {
  filename = "${path.module}/out/motd.txt"
  content  = "welcome\n"
}
```

```
$ terraform plan
  # local_file.banner will be created
  # local_file.motd will be destroyed
  # (because local_file.motd is not in configuration)

Plan: 1 to add, 0 to change, 1 to destroy.
```

The new address has no state entry, so it is created. The old entry has no block, so its object is destroyed. For a file that is a nuisance. For a database it is data loss. The same happens when you move a resource into a module, add `count` or `for_each`, or rename a module call: the address changes, so the plan replaces the object.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Two rows. Before the rename, the block local_file.motd matches the state entry local_file.motd, which points to the real file. After renaming the block to local_file.banner, the block has no state entry, so Terraform plans to create it, and the old state entry has no block, so Terraform plans to destroy its file.">
    <defs><marker id="addr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="40" y="14">before</text>
    <path class="edge" d="M170 50H270" marker-end="url(#addr-head)" />
    <path class="edge" d="M430 50H530" marker-end="url(#addr-head)" />
    <text class="edge-label" x="220" y="40">same address</text>
    <text class="edge-label" x="480" y="40">points to</text>
    <g class="node node--proc"><rect x="10" y="25" width="160" height="50" rx="8" /><text x="90" y="50">block motd</text></g>
    <g class="node node--muted"><rect x="270" y="25" width="160" height="50" rx="8" /><text x="350" y="50">state motd</text></g>
    <g class="node node--ok"><rect x="530" y="25" width="160" height="50" rx="8" /><text x="610" y="50">the file</text></g>
    <text class="edge-label" x="60" y="124">after renaming</text>
    <path class="edge" d="M90 190V210" marker-end="url(#addr-head)" />
    <path class="edge" d="M350 190V210" marker-end="url(#addr-head)" />
    <g class="node node--proc"><rect x="10" y="140" width="160" height="50" rx="8" /><text x="90" y="165">block banner</text></g>
    <g class="node node--muted"><rect x="270" y="140" width="160" height="50" rx="8" /><text x="350" y="165">state motd</text></g>
    <g class="node node--call"><rect x="10" y="210" width="160" height="36" rx="8" /><text x="90" y="228">create new</text></g>
    <g class="node node--call"><rect x="270" y="210" width="160" height="36" rx="8" /><text x="350" y="228">destroy file</text></g>
  </svg>
  <figcaption>Block and state entry match by address only: after a rename each side is an orphan</figcaption>
</figure>

## The tools

Every refactoring tool answers one question: how do I tell Terraform that the address changed, or that the object should leave or enter the state, without touching the real object?

| You want to | Tool | Lives in | Module |
|---|---|---|---|
| rename, add `count`/`for_each`, move into or between modules | `moved` block | code | Moved blocks |
| stop managing an object, keep it alive (or destroy it on purpose) | `removed` block | code | Removed blocks |
| move an object from one state to another | `removed` + `import` blocks | code, two configurations | Removed blocks |
| bring an existing object under management | `import` block | code | Import blocks |
| write the `resource` block for an import | `-generate-config-out` | CLI flag | Generated configuration |
| find unmanaged objects first | `list` blocks and `terraform query` | `.tfquery.hcl` files | Searching |
| rebuild a healthy object on purpose | `-replace` | CLI flag | Replacing |
| anything above, by hand, with no preview | `terraform state mv`, `state rm`, `import` | CLI commands | Removed blocks, Import blocks |

The block-based tools are **configuration-driven**: they are blocks in your code, so they show up in `terraform plan`, go through code review, run in CI and leave a record in Git. The CLI commands change the state immediately, with no plan and no review. Prefer the blocks; keep the commands for emergencies and for the few jobs that have no block.

## One rule for every refactoring

A refactoring changes how the code is written, not what exists. So the plan after the change must show **no** creates, updates or destroys of real objects. Moves show as `has moved to`, imports as `to import`, removals as `to forget`; anything else is a sign that the code and the state still disagree.

1. Back up the state first (`terraform state pull > backup.tfstate`; the State section explains state commands).
2. Change the code and add the block that records the change.
3. Run `terraform plan` and read it. Expect only moves, imports and forgets.
4. Apply from your normal pipeline, not from a laptop.

> **Note:** The version that introduced each tool matters when a team mixes versions: `moved` needs Terraform 1.1, `import` blocks 1.5 (with `for_each` from 1.7), `removed` blocks 1.7, and `-generate-config-out` is also 1.5. OpenTofu 1.12 runs all of these except `terraform query` and `list` blocks.

> **Key idea:** Terraform matches code to state by address alone, so any rename without a recorded move is a destroy and a create; use a block that records the change and check that the plan shows no real changes.
