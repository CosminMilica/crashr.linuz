---
title: "Data sources"
order: 6
level: values
summary: "Reading existing objects with data blocks: reference syntax, when the read happens, depends_on, for_each, and postconditions."
topics: ["data", "read at apply", "postcondition", "for_each"]
takeaways:
  - "A `data` block only reads something that already exists, as `data.TYPE.NAME.attribute`; it never creates or deletes."
  - "With known arguments it is read at plan time and again on every plan, so a latest-image lookup can change things on a re-plan."
  - "If an argument depends on a resource with pending changes, the read is deferred to apply and its attributes show as unknown."
  - "Use `depends_on` on a data source only for invisible relations, since it defers the read to apply."
  - "A `postcondition` with `self` checks what you read and stops the run before bad data reaches resources."
---

## Read, do not manage

A `resource` block says "this object must exist, and Terraform manages it". A **data source** says "look up this object, which already exists". Terraform only reads it: it never creates, changes or deletes anything through a `data` block.

Typical uses: find the latest machine image, look up a network created by another team, read a file, render a policy document, or fetch another configuration's outputs.

The block has a type (which decides what is read, and comes from a provider), a name, and the arguments that narrow the query. The example below reads two local files, so it runs anywhere:

```hcl
terraform {
  required_providers {
    local = { source = "hashicorp/local" }
  }
}

data "local_file" "banner" {
  filename = "${path.module}/banner.txt"
}

output "banner" {
  value = trimspace(data.local_file.banner.content)
}
```

You reference the result as `data.<type>.<name>.<attribute>`: here `data.local_file.banner.content`. The attributes a data source offers are listed in its provider's documentation. Cloud providers offer many: images, availability zones, account IDs, DNS zones, policy documents.

> **Note:** one data source is built into Terraform itself and needs no provider: `terraform_remote_state`, which reads another configuration's root outputs. The Backends & remote state section covers it.

## When the read happens

Terraform tries to read a data source during **planning**, so that the plan shows real values. But it cannot read when an argument depends on something that does not exist yet.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 174" role="img" aria-label="A decision for each data block. If all its arguments are known when planning starts, the data source is read during the plan and the plan shows real values. If an argument depends on a resource that has pending changes, the read is postponed to the apply phase and the plan shows known after apply.">
    <defs><marker id="ds-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="67" width="130" height="36" rx="6" /><text x="65" y="85">data block</text></g>
    <g class="node node--muted"><rect x="190" y="67" width="190" height="36" rx="6" /><text x="285" y="85">arguments known?</text></g>
    <g class="node node--ok"><rect x="440" y="10" width="260" height="36" rx="6" /><text x="570" y="28">read in plan: real values</text></g>
    <g class="node node--call"><rect x="440" y="124" width="260" height="36" rx="6" /><text x="570" y="142">read in apply: unknown</text></g>
    <path class="edge" d="M130 85H190" marker-end="url(#ds-head)" />
    <path class="edge" d="M380 85H410V28H440" marker-end="url(#ds-head)" />
    <path class="edge" d="M380 85H410V142H440" marker-end="url(#ds-head)" />
    <text class="edge-label" x="434" y="62">yes</text>
    <text class="edge-label" x="434" y="118">no</text>
  </svg>
  <figcaption>An argument that depends on a resource with pending changes pushes the read to the apply phase</figcaption>
</figure>

Terraform defers the read when an argument:

- refers to a resource that this plan will create or change,
- has a custom condition that (directly or not) depends on such a resource, or
- is computed only during apply.

Here the data source reads a file that a resource writes in the same run:

```hcl
resource "local_file" "inventory" {
  filename = "${path.module}/inventory.json"
  content  = jsonencode({ hosts = ["web-1", "web-2"], owner = "platform" })
}

data "local_file" "inventory" {
  filename = local_file.inventory.filename
}
```

On the first plan Terraform says it cannot read yet, and every attribute shows as unknown:

```
  # data.local_file.inventory will be read during apply
  # (depends on a resource or a module with changes pending)
 <= data "local_file" "inventory" {
      + content              = (known after apply)
      + filename             = "./inventory.json"
      + id                   = (known after apply)
      ...
    }
```

Anything that uses `content` is unknown, too, until apply: a `count` or `for_each` that depends on it fails, for example. Where you can, give data sources arguments that are already known, so the plan stays complete.

A data source whose arguments are known is **read again on every plan**. If the real object changed, the data changes, and so does everything built on it. With `banner.txt` edited from `Welcome` to `Hello again`:

```
Changes to Outputs:
  ~ banner = "Welcome" -> "Hello again"
```

This is a feature (your configuration follows reality) and a risk (a "latest image" lookup can change an instance on a plain re-plan).

## Dependencies and `depends_on`

References give data sources their dependencies, even through locals. Use `depends_on` only when the relation is invisible to Terraform, for example the data source reads something that a resource sets up as a side effect:

```hcl
resource "local_file" "report" {
  filename = "${path.module}/report.txt"
  content  = "ready\n"
}

data "local_file" "report" {
  filename   = "${path.module}/report.txt"
  depends_on = [local_file.report]
}
```

Note the cost: a `depends_on` on a data source with pending upstream changes defers the read to apply, with the consequences above.

## Several instances

`count` and `for_each` work on data blocks as they do on resources. Instances are addressed by index (counting from 0) or by key.

```hcl
locals {
  files = toset(["web", "db"])
}

data "local_file" "env" {
  for_each = local.files
  filename = "${path.module}/${each.key}.env"
}

output "sizes" {
  value = { for name, f in data.local_file.env : name => length(f.content) }
}
```

`data.local_file.env["web"]` is one instance. For the decision between `count` and `for_each`, see the Resources section.

## Checking what you read

A lookup can return something you did not expect: an empty file, an image of the wrong version. A `postcondition` in the `lifecycle` block checks the result right after the read and stops the run with your message. Inside it, `self` is the data object. A `precondition` checks assumptions before the read.

```hcl
data "local_file" "env" {
  for_each = local.files
  filename = "${path.module}/${each.key}.env"

  lifecycle {
    postcondition {
      condition     = length(trimspace(self.content)) > 0
      error_message = "${each.key}.env is empty."
    }
  }
}
```

With an empty `db.env`:

```
Error: Resource postcondition failed

  on main.tf line 17, in data "local_file" "env":
  17:       condition     = length(trimspace(self.content)) > 0
    ├────────────────
    │ self.content is ""

db.env is empty.
```

> **Note:** a failed `postcondition` stops the run, so a bad lookup never reaches the resources that would use it. The Testing & validation section goes deeper on conditions and checks.

## Provider aliases

A data source uses the default provider configuration of its type. To read from another region or account, select an alias with the `provider` argument, exactly as you would on a resource: `provider = aws.west`. Aliases are covered in the Providers section.

> **Key idea:** a `data` block reads something that already exists and exposes it as `data.<type>.<name>.<attribute>`; it is read at plan time when its arguments are known and at apply time when they are not, and a `postcondition` is the place to check what you got.
