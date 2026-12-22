---
title: "Searching"
order: 7
level: refactoring
summary: "Find unmanaged infrastructure with list blocks and terraform query, generate import and resource blocks for the results, and import them in bulk."
topics: ["terraform query", "list block", ".tfquery.hcl", "bulk import"]
takeaways:
  - "`list` blocks in a `*.tfquery.hcl` file describe what to search for; `terraform query` runs them."
  - "A result is only an identity by default; `include_resource = true` returns full attributes."
  - "`terraform query -generate-config-out=generated.tf` yields `resource` and `import` blocks for every result."
  - "Narrow the filters first, drop what you do not want to manage, then plan until only imports remain."
  - "`terraform query` and `list` blocks are Terraform-only, and need a provider that supports listing."
---

## Finding what you do not know about

The import blocks of the last two modules assume you already have the IDs. In an account with hundreds of hand-made resources you do not, and collecting them from a console is the slow part. Terraform can search for you: you describe what to look for in a **query file**, `terraform query` asks the provider, and the results come back as `import` and `resource` blocks.

> **Note:** `terraform query` and `list` blocks are Terraform features that OpenTofu does not have. They also need a provider that implements listing for the resource type you search; check the provider's documentation.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 130" role="img" aria-label="A query file with list blocks is read by terraform query, which asks the provider for matching objects. The command prints the results, or with generate-config-out writes a generated.tf with resource and import blocks. You copy those into your configuration and apply to import them.">
    <defs><marker id="qry-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 50H180" marker-end="url(#qry-head)" />
    <path class="edge" d="M330 50H360" marker-end="url(#qry-head)" />
    <path class="edge" d="M510 50H540" marker-end="url(#qry-head)" />
    <text class="edge-label" x="435" y="104">list.TYPE.LABEL and identity</text>
    <g class="node node--proc"><rect x="10" y="20" width="140" height="60" rx="8" /><text x="80" y="42">.tfquery.hcl</text><text x="80" y="64">list blocks</text></g>
    <g class="node node--call"><rect x="180" y="20" width="150" height="60" rx="8" /><text x="255" y="42">terraform</text><text x="255" y="64">query</text></g>
    <g class="node node--muted"><rect x="360" y="20" width="150" height="60" rx="8" /><text x="435" y="42">results or</text><text x="435" y="64">generated.tf</text></g>
    <g class="node node--ok"><rect x="540" y="20" width="150" height="60" rx="8" /><text x="615" y="42">apply: bulk</text><text x="615" y="64">import</text></g>
  </svg>
  <figcaption>Search first, then import what you decide to keep</figcaption>
</figure>

## Write a query

Create a file whose name ends in `.tfquery.hcl` in the root configuration directory (Terraform loads all of them). Besides `list` blocks it may contain `provider`, `variable` and `locals` blocks, so a query can be parametrized and can use its own provider configuration. Your normal `.tf` files still declare the providers in `required_providers`.

```hcl
variable "region" {
  type    = string
  default = "eu-west-1"
}

list "aws_instance" "web" {
  provider = aws
  limit    = 50

  config {
    region = var.region

    filter {
      name   = "tag:Name"
      values = ["web-*"]
    }

    filter {
      name   = "instance-state-name"
      values = ["running"]
    }
  }
}
```

The block's two labels are the resource type to search for and a name for the result list, referenced as `list.aws_instance.web`.

| Argument | Meaning |
|---|---|
| `provider` | required: which provider configuration performs the search |
| `config` | provider-specific search arguments: region, filters, tags; see the provider's documentation |
| `limit` | most results to return; the default is 100 |
| `include_resource` | `true` returns all attributes of each object, not just its identity; slower, but required if you want to reference attributes or evaluate policies |
| `count`, `for_each` | run the same search several times, for example one per region or subnet |

By default a result is only the **identity** of each object, plus whatever description the provider adds.

## Run it

```
$ terraform query
$ terraform query -var region=us-east-2
$ terraform query -json
```

Each result shows the list it came from (`list.aws_instance.web`) and the object's identity. `-json` gives the same in machine-readable form, and `-var` and `-var-file` set the variables declared in the query file. Searching by identity needs Terraform 1.12 or newer.

To turn the results into code, add `-generate-config-out` with a file that does not exist:

```
$ terraform query -generate-config-out=generated.tf
```

`generated.tf` then holds a `resource` block and an `import` block, with the identity filled in, for every result. Review it as the previous module describes, copy what you keep into your configuration, delete the file, and run an ordinary `terraform apply` to import. Combined with `-json`, the generated blocks come back inside the JSON instead of in a file.

Typical bulk workflow:

1. narrow the query with filters until the list holds only what belongs to this configuration;
2. generate, then delete from the draft what you do not want to manage here;
3. group the survivors into modules or files by owner;
4. plan until it shows only imports, then apply.

## Policy and HCP Terraform

When a query runs remotely in HCP Terraform, the platform can evaluate Terraform policies against the generated configuration of each result before you import it. That needs `include_resource = true` (or `-generate-config-out`) so that policies see full objects, Terraform 1.17.0, and the `-policies` flag or a policy set on the workspace. The results are informational: they do not block an import. The Automation section and the HCP Terraform documentation cover the platform side.

> **Key idea:** Put `list` blocks in a `.tfquery.hcl` file, run `terraform query` to see what exists, and add `-generate-config-out` to get the `import` and `resource` blocks for the results; then review and apply as with any import.
