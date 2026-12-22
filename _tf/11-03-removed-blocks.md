---
title: "Removed blocks"
order: 3
level: refactoring
summary: "Delete a resource block without deleting the infrastructure: the removed block, state rm, and the remove-then-import way of moving an object to another configuration."
topics: ["removed", "destroy = false", "state rm", "state mv"]
takeaways:
  - "Deleting a `resource` block destroys the object; a `removed` block with `destroy = false` forgets it and leaves it running."
  - "`from` is a whole resource with no instance key, and `lifecycle { destroy = ... }` is required."
  - "`removed` with `destroy = true` is the only way to run a destroy-time provisioner for a resource whose block is gone."
  - "To hand an object to another configuration: `removed` in the old one, then `resource` plus `import` in the new one."
  - "Do the two applies close together, since nobody manages the object between them; `state rm` does the same with no review."
---

## Deleting code deletes things

When you delete a `resource` block, the next plan destroys the object, because Terraform sees a state entry with no code. That is right when you want the object gone. It is wrong when you want to hand the object to another team, another configuration or another tool, and keep it running.

A `removed` block replaces the deleted resource block and says which of the two you mean:

```hcl
removed {
  from = terraform_data.db

  lifecycle {
    destroy = false
  }
}
```

```
  # terraform_data.db will no longer be managed by Terraform, but will not be destroyed
  # (destroy = false is set in the configuration)
```

With `destroy = false` Terraform drops the entry from the state and leaves the real object alone, and the plan says so in words. Because it is a plan, you can read it before anything happens. Apply it, and the resource is gone from `terraform state list` while the object still exists.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 230" role="img" aria-label="You delete a resource block and add a removed block. If destroy is false, Terraform forgets the state entry and the real object lives on. If destroy is true, or if you simply delete the block with no removed block, Terraform destroys the real object and the state entry.">
    <defs><marker id="rm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 115H215" />
    <path class="edge" d="M215 115V50H330" marker-end="url(#rm-head)" />
    <path class="edge" d="M215 115V180H330" marker-end="url(#rm-head)" />
    <path class="edge" d="M520 50H560" marker-end="url(#rm-head)" />
    <path class="edge" d="M520 180H560" marker-end="url(#rm-head)" />
    <text class="edge-label" x="272" y="38">false</text>
    <text class="edge-label" x="272" y="168">true / none</text>
    <g class="node node--proc"><rect x="10" y="90" width="170" height="50" rx="8" /><text x="95" y="115">resource gone</text></g>
    <g class="node node--call"><rect x="330" y="25" width="190" height="50" rx="8" /><text x="425" y="50">forget the entry</text></g>
    <g class="node node--call"><rect x="330" y="155" width="190" height="50" rx="8" /><text x="425" y="180">destroy the object</text></g>
    <g class="node node--ok"><rect x="560" y="25" width="130" height="50" rx="8" /><text x="625" y="50">lives on</text></g>
    <g class="node node--muted"><rect x="560" y="155" width="130" height="50" rx="8" /><text x="625" y="180">gone</text></g>
  </svg>
  <figcaption>The removed block decides what happens to the object; the default is to destroy it</figcaption>
</figure>

## Rules for removed blocks

| Rule | Detail |
|---|---|
| `from` is a whole resource | no instance key: `terraform_data.cache["a"]` is rejected, so a `for_each` resource is removed with all its instances |
| `lifecycle` is required | its only argument is `destroy`; `true` removes the entry and destroys the object, `false` keeps the object |
| delete references first | other blocks must not use the resource's attributes any more; `terraform validate` finds them |
| destroy-time provisioners | with `destroy = true` you may add a `provisioner` with `when = destroy` to run a last command |
| to manage it again | import it (the Import blocks module) |

A `removed` block with `destroy = true` is an explicit way to say "destroy this", and it is the only way to attach a destroy-time provisioner to a resource whose block is already gone:

```hcl
removed {
  from = terraform_data.tmp

  lifecycle {
    destroy = true
  }

  provisioner "local-exec" {
    when    = destroy
    command = "echo goodbye"
  }
}
```

The block can sit anywhere in the configuration. Teams usually keep it in the file that held the resource, and delete it once every environment has applied it.

### `state rm`

`terraform state rm terraform_data.tmp` does the same forgetting in one command, with no plan to review and no record in the code:

```
$ terraform state rm terraform_data.tmp
Removed terraform_data.tmp
Successfully removed 1 resource instance(s).
```

If the resource block is still in the code, the next plan wants to create it again. Use the block; keep the command for fixing a broken state.

## Moving an object to another configuration

Large configurations get split along natural lines: things that change at different speeds (networks against compute), stateful things apart from stateless ones (databases against servers), and things owned by different teams. A smaller state also makes plans faster and limits the damage of a bad apply.

If the object can be recreated without downtime or cost, create it in the new configuration and destroy it in the old one. For anything stateful, move the **state entry** instead. The blocks do it in two steps, one per configuration:

| Step | In the old configuration | In the new configuration |
|---|---|---|
| 1 | save a backup: `terraform state pull > backup.tfstate` | |
| 2 | replace the resource with `removed { destroy = false }`, plan, apply | |
| 3 | | add the `resource` block and an `import` block with the object's ID |
| 4 | | plan (expect `1 to import`), apply |

```hcl
# old configuration
removed {
  from = terraform_data.db

  lifecycle {
    destroy = false
  }
}
```

```hcl
# new configuration
resource "terraform_data" "db" {
  input = "db"
}

import {
  to = terraform_data.db
  id = "95f38703-a215-aa45-4b31-5dbe575873e8"
}
```

Between steps 2 and 4 nobody manages the object, so do the two applies close together and lock out other changes to both. Things in the old configuration that referenced the moved resource must now read it by a data source or remote state (the Backends section covers `terraform_remote_state`) instead of by a reference.

### The legacy way

`terraform state mv` can also move an entry straight between two state files. It works on files, so with a remote backend you must `state pull` both states first and `state push` them back afterwards:

```
$ terraform state mv -state=terraform.tfstate -state-out=../dst/terraform.tfstate \
    terraform_data.db terraform_data.db
Move "terraform_data.db" to "terraform_data.db"
Successfully moved 1 object(s).
```

The `-state` and `-state-out` flags are legacy options. Pushing a hand-edited state to a remote backend is the riskiest step in this module: Terraform checks it, but a mistake can corrupt the shared state. Use the two-step block method for new work.

> **Key idea:** To keep infrastructure while deleting its code, write a `removed` block with `destroy = false`; to hand it to another configuration, add an `import` block there, and keep a state backup until both plans are clean.
