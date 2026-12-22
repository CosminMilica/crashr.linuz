---
title: "Composition"
order: 6
level: modules
summary: "Keep the module tree flat and let the root wire modules together: dependency inversion, optional objects, data-only modules and lightweight abstractions."
topics: ["composition", "dependency inversion", "data-only module", "precondition"]
takeaways:
  - "Flat beats deep: the root calls small modules side by side and passes one's outputs into the next one's inputs."
  - "A module asks for the thing it needs; the caller decides whether it is created or looked up."
  - "An `object` input accepts any value with at least those attributes: a resource, a data source or a literal."
  - "Prefer passing an object over a `create = true/false` switch, which needs counts and conditions everywhere."
  - "Check promises at the boundary: `validation` for inputs, `precondition` on outputs."
---

## Flat beats deep

There are two ways to build a system from modules. A **deep tree** has each module create what it needs by calling other modules. A **flat composition** has the root call small modules side by side and pass the outputs of one into the inputs of the next.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 238" role="img" aria-label="Two layouts. On the left, a deep tree: root calls app, app calls cluster, cluster calls network, and each hides its dependency. On the right, a flat composition: root calls network and cluster side by side and passes network's outputs into cluster as inputs.">
    <defs><marker id="co-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="14">deep tree</text>
    <text class="edge-label" x="520" y="14">flat composition</text>
    <path class="edge" d="M130 62V82" marker-end="url(#co-head)" />
    <path class="edge" d="M130 122V142" marker-end="url(#co-head)" />
    <path class="edge" d="M130 182V200" marker-end="url(#co-head)" />
    <path class="edge" d="M470 62L400 102" marker-end="url(#co-head)" />
    <path class="edge" d="M570 62L640 102" marker-end="url(#co-head)" />
    <path class="edge" d="M490 125H550" marker-end="url(#co-head)" />
    <text class="edge-label" x="520" y="170">ids and subnets pass through root</text>
    <g class="node node--muted"><rect x="50" y="24" width="160" height="38" rx="8" /><text x="130" y="43">root</text></g>
    <g class="node node--muted"><rect x="50" y="84" width="160" height="38" rx="8" /><text x="130" y="103">app</text></g>
    <g class="node node--muted"><rect x="50" y="144" width="160" height="38" rx="8" /><text x="130" y="163">cluster</text></g>
    <g class="node node--muted"><rect x="50" y="202" width="160" height="30" rx="8" /><text x="130" y="217">network</text></g>
    <g class="node node--proc"><rect x="440" y="24" width="160" height="38" rx="8" /><text x="520" y="43">root</text></g>
    <g class="node node--ok"><rect x="320" y="104" width="170" height="38" rx="8" /><text x="405" y="123">network</text></g>
    <g class="node node--ok"><rect x="550" y="104" width="150" height="38" rx="8" /><text x="625" y="123">cluster</text></g>
  </svg>
  <figcaption>In the flat layout the root decides how the parts connect, so each part stays small and replaceable</figcaption>
</figure>

```hcl
module "network" {
  source = "./modules/network"

  base_cidr = "10.0.0.0/16"
}

module "cluster" {
  source = "./modules/cluster"

  vpc_id     = module.network.vpc_id
  subnet_ids = module.network.subnet_ids
}
```

The cluster module does not create or know about the network. It **receives** what it needs. You can reuse it in a network built some other way, test it with fake ids, or move the network into its own configuration later without touching the cluster code.

## Dependency inversion in practice

The rule: a module asks for the **thing** it needs, and the caller decides where it comes from. Terraform's type system makes this cheap, because a module can declare an object type with only the attributes it uses, and **any** object that has at least those attributes is accepted: a managed resource, a data source or a literal.

The module `report` needs a file name and its content:

```hcl
# modules/report/variables.tf
variable "source_file" {
  type = object({
    filename = string
    content  = string
  })
  description = "The file to summarise. Any object with these two attributes works."
}
```

```hcl
# modules/report/main.tf
resource "terraform_data" "summary" {
  input = {
    name  = basename(var.source_file.filename)
    lines = length(split("\n", trimspace(var.source_file.content)))
  }
}
```

In one environment the file is created by Terraform:

```hcl
resource "local_file" "managed" {
  filename = "${path.module}/managed.txt"
  content  = "one\ntwo\nthree\n"
}

module "report" {
  source = "./modules/report"

  source_file = {
    filename = local_file.managed.filename
    content  = local_file.managed.content
  }
}
```

In another it already exists, and you only read it:

```hcl
data "local_file" "existing" {
  filename = "${path.module}/existing.txt"
}

module "report" {
  source = "./modules/report"

  source_file = {
    filename = data.local_file.existing.filename
    content  = data.local_file.existing.content
  }
}
```

The module is identical in both. Compare the alternative of a module with a `create_file = true/false` switch: it needs a count, an `if` in every output, and a reader must know which mode runs where. Passing the object states it in the caller, where the decision belongs.

> **Note:** Passing a whole resource, `source_file = local_file.managed`, also works, because the extra attributes are ignored. It carries every attribute of the resource across the boundary, including deprecated ones, so provider deprecation warnings then appear on the module call. Build the small object yourself when you can.

## Promises the module makes

Every module assumes things about its inputs and guarantees things about its outputs. Write them down as checks, so a broken assumption fails at the module boundary with a clear message and not three resources later. A `precondition` inside an `output` block checks a guarantee before callers use it:

```hcl
# modules/report/outputs.tf
output "summary" {
  description = "File name and number of lines."
  value       = terraform_data.summary.output

  precondition {
    condition     = length(var.source_file.content) > 0
    error_message = "The source file is empty, nothing to report on."
  }
}
```

With an empty `existing.txt`:

```
Error: Module output value precondition failed

  on modules/report/outputs.tf line 6, in output "summary":
   6:     condition     = length(var.source_file.content) > 0
    ├────────────────
    │ var.source_file.content is ""

The source file is empty, nothing to report on.
```

Input rules belong in `validation` blocks on variables; rules about data the module reads, or about what it produced, belong in `precondition` and `postcondition`. The Testing section covers them in depth.

## Data-only modules

Not every module creates something. A module made only of `data` blocks hides *how* shared facts are found: "which network do we join in production?". Callers write `module.network.subnet_ids` and never learn whether the answer comes from a lookup by tag, from another configuration's state or from a parameter store.

```hcl
module "network" {
  source = "./modules/join-network"

  environment = "production"
}

module "cluster" {
  source = "./modules/cluster"

  subnet_ids = module.network.subnet_ids
}
```

If you give the data-only module the same outputs as the module that creates the network, you can switch between "create" and "look up" by changing one `source`. As always, it must raise the level of abstraction: a module that wraps one `data` block adds nothing.

## Lightweight abstractions

Terraform does not hide the differences between clouds, and you should not expect a module to do so completely. But when several implementations share a small idea, you can define it as an object type and write one module per vendor behind it:

```hcl
variable "recordsets" {
  type = list(object({
    name    = string
    type    = string
    ttl     = number
    records = list(string)
  }))
  description = "DNS records to publish."
}
```

The caller builds a list of such records once, and any `dns_records` module that accepts that type can publish them. Replacing the vendor then replaces one module call. Keep such abstractions at the level you actually need: a "recordset" is common to every DNS service, but the special features of each one are not.

> **Key idea:** Keep the module tree flat and let the root wire modules together: a module asks for what it needs as an input (an object with the attributes it uses), the caller decides whether that thing is created or looked up, and checks at the boundary state what each side assumes and guarantees.
