---
title: "Import blocks"
order: 5
level: refactoring
summary: "Bring existing infrastructure under Terraform: the import block, resource IDs and identities, importing many objects with for_each, and the older terraform import command."
topics: ["import", "id", "identity", "for_each"]
takeaways:
  - "Importing needs two blocks: a `resource` block for the address and an `import` block with `to` and `id`."
  - "The import is part of a normal plan and apply, so it can be reviewed in a pull request and run by CI."
  - "Keep editing the resource block until the plan says `1 to import` and nothing else; otherwise an update changes the real object."
  - "`for_each` imports many objects at once; `identity` replaces `id` for providers that support it."
  - "Import each real object to one address only, and add blocks for secondary resources an import brings in."
---

## Adopting what already exists

Not everything starts in Terraform. A bucket someone clicked together, a database from a migration, a resource that another tool created: all of it is real, and all of it is invisible to Terraform until it is in the state. **Importing** writes a state entry for an existing object, so that from then on Terraform manages it like any other.

Two things are needed and neither can be skipped:

1. a `resource` block that will describe the object (the address it will live at);
2. an `import` block that says which real object belongs to that address.

```hcl
resource "terraform_data" "legacy" {}

import {
  to = terraform_data.legacy
  id = "b1a3710f-efcb-7d12-91dc-de1166930fbe"
}
```

```
$ terraform plan
  # terraform_data.legacy will be imported
  # (imported from "b1a3710f-efcb-7d12-91dc-de1166930fbe")

Plan: 1 to import, 0 to add, 0 to change, 0 to destroy.

$ terraform apply
terraform_data.legacy: Import complete [id=b1a3710f-efcb-7d12-91dc-de1166930fbe]

Apply complete! Resources: 1 imported, 0 added, 0 changed, 0 destroyed.
```

The import is part of the normal plan and apply, so it can be reviewed in a pull request and run by CI. Terraform records that the object was imported, not created.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="An import block names a resource address and a provider ID. The resource block sits at the same address as the import block. The plan shows the import, the apply writes a state entry at that address, and the entry is linked by ID to the real object. A second plan finds nothing left to import.">
    <defs><marker id="imp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 50H260" marker-end="url(#imp-head)" />
    <path class="edge" d="M450 50H500" marker-end="url(#imp-head)" />
    <path class="edge" d="M105 150V80" marker-end="url(#imp-head)" />
    <path class="edge" d="M595 150V80" marker-end="url(#imp-head)" />
    <text class="edge-label" x="230" y="38">plan</text>
    <text class="edge-label" x="475" y="38">apply</text>
    <text class="edge-label" x="190" y="120">same address</text>
    <text class="edge-label" x="648" y="120">linked by ID</text>
    <g class="node node--proc"><rect x="10" y="25" width="190" height="50" rx="8" /><text x="105" y="50">import block</text></g>
    <g class="node node--call"><rect x="260" y="25" width="190" height="50" rx="8" /><text x="355" y="50">"to import"</text></g>
    <g class="node node--ok"><rect x="500" y="25" width="190" height="50" rx="8" /><text x="595" y="50">state entry</text></g>
    <g class="node node--proc"><rect x="10" y="150" width="190" height="50" rx="8" /><text x="105" y="175">resource block</text></g>
    <g class="node node--muted"><rect x="500" y="150" width="190" height="50" rx="8" /><text x="595" y="175">real object</text></g>
  </svg>
  <figcaption>The import block connects a real object to an address; after the apply the state entry holds the link</figcaption>
</figure>

## Make the plan clean

Importing copies every attribute of the real object into the state, but your `resource` block decides what Terraform wants next. If the block is empty or different, the plan right after an import is not empty. With a `terraform_data` object that had an input, an import into a block with a different input gives:

```
Plan: 1 to import, 0 to add, 1 to change, 0 to destroy.
```

The import happens and then an update changes the real object to match your code. That is sometimes what you want and often a surprise. Plan first, read the changes, and edit the block until the plan says `1 to import` and nothing else. Arguments with non-default values must be written down; for those left out, Terraform assumes the provider's default.

After the apply, a second plan reports no differences. The `import` block is idempotent: once the address is in the state, Terraform ignores it. You can delete the block or keep it as a note of where the resource came from.

## The arguments

| Argument | Meaning |
|---|---|
| `to` | the instance address to import into, including a module path or an instance key |
| `id` | the provider's ID for the object, a string that must be known at plan time |
| `identity` | an object of key-value pairs that identifies the object; the keys depend on the provider; not together with `id` |
| `for_each` | import many objects with one block (a map or a set of strings) |
| `provider` | use a non-default provider configuration, such as an alias |

The ID format is different for every resource type: an instance ID for a server, a name for a bucket, a domain name for a DNS zone. It is written at the bottom of the resource's page in the provider documentation, and not every resource can be imported at all. With `identity`, providers that support resource identity describe an object by several attributes instead of one opaque string. An S3 bucket in the AWS provider, for example, is identified by its account, name and region:

```hcl
import {
  to = aws_s3_bucket.logs
  identity = {
    account_id = "111122223333"
    bucket     = "acme-logs"
    region     = "eu-west-1"
  }
}
```

`terraform state identities -json [ADDRESS]` prints the identities of what is already in the state, which shows the exact keys a resource uses. It can filter by address, or by `-id=...`.

### Many at once

`for_each` imports a whole set, as long as the `resource` block uses the same keys:

```hcl
locals {
  adopt = {
    queue = "ae6867f8-8158-5e62-253b-6f43f3644385"
    mail  = "af04e76d-f146-43fb-c5bf-e5108da25a26"
  }
}

import {
  for_each = local.adopt
  to       = terraform_data.adopted[each.key]
  id       = each.value
}

resource "terraform_data" "adopted" {
  for_each = local.adopt
  input    = each.key
}
```

```
Plan: 2 to import, 0 to add, 2 to change, 0 to destroy.
```

### Modules and providers

To import into a resource that lives in a module, give the full address, `to = module.app.terraform_data.frontend`. To use a provider configuration other than the default, name it:

```hcl
provider "local" {
  alias = "second"
}

import {
  provider = local.second
  to       = local_file.motd
  id       = "./out/motd.txt"
}
```

## The old command

`terraform import ADDRESS ID` does the same for one object, right now:

```
$ terraform import terraform_data.legacy b1a3710f-efcb-7d12-91dc-de1166930fbe
Import successful!

The resources that were imported are shown above. These resources are now in
your Terraform state and will henceforth be managed by Terraform.
```

It needs the `resource` block already written (it can be empty), writes to the state at once with no plan, and handles one object per run. Quote addresses with keys: `terraform import 'aws_instance.web["env"]' i-abcd1234`. It needs a configured provider but does not accept provider configuration that depends on anything except variables.

Two cautions apply to both ways. Import each real object to **one** address only; Terraform assumes it owns an object exclusively and misbehaves when two addresses claim the same one. And a "complex import" can bring in secondary resources (for example the rules of an AWS network ACL as separate resources): those need `resource` blocks too, or the next plan destroys them. The import output lists what was added.

> **Note:** Remote state is shared, so run the first import from your normal pipeline or a protected workstation, and take a state backup first. A wrong ID fails cleanly; a right ID in the wrong address does not.

> **Key idea:** An `import` block pairs a real object's ID with a resource address, and it is reviewed and applied like any other change; do not stop until the plan right after the import shows no changes.
