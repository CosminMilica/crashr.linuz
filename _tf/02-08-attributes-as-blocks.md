---
title: "Attributes as blocks"
order: 8
level: configuration
summary: "The rare arguments that accept both block syntax and a list of objects: why an empty list removes everything, why blocks cannot be mixed with it, and what changes in JSON and in modules."
topics: ["nested block", "empty list", "dynamic block", "merge"]
takeaways:
  - "A few resource settings accept both repeated blocks and an argument that is a list of objects."
  - "Only the argument form can say remove them all (`egress = []`); omitting them means do not manage."
  - "Terraform refuses to mix block and argument forms for the same name."
  - "With a built list, give every field, using `null` for no value, or fill gaps with `merge`; optional fields get no defaults."
  - "Here a built list beats `dynamic`, whose empty input means ignore what exists; JSON always uses the argument form."
---

## One name, two syntaxes

Normally a name is either an argument or a nested block type, never both (see HCL syntax). A few resource types break this rule for historical reasons. Before Terraform 0.12 the language did not distinguish the two, and some providers relied on that. They kept a setting that you may write as **repeated blocks** and also as **an argument whose value is a list of objects**.

Why would anyone want the argument form? Because of one feature: an empty list. With blocks alone there is no way to say "this resource must have zero of these objects", since writing no blocks means "I do not manage them, leave what exists". The argument form `name = []` means "remove them all".

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 222" role="img" aria-label="A setting that works as both argument and block can be written three ways. Writing nothing means existing objects are left alone and unmanaged. Writing blocks, or a list of objects, means exactly those objects exist. Writing an empty list means zero objects, and existing ones are removed.">
    <defs><marker id="attr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 30H291" marker-end="url(#attr-head)" />
    <path class="edge" d="M241 110H291" marker-end="url(#attr-head)" />
    <path class="edge" d="M241 190H291" marker-end="url(#attr-head)" />
    <g class="node node--muted"><rect x="1" y="5" width="240" height="50" rx="8" /><text x="121" y="30">write nothing</text></g>
    <g class="node node--proc"><rect x="1" y="85" width="240" height="50" rx="8" /><text x="121" y="110">blocks or a list</text></g>
    <g class="node node--call"><rect x="1" y="165" width="240" height="50" rx="8" /><text x="121" y="190">name = []</text></g>
    <g class="node node--muted"><rect x="291" y="5" width="450" height="50" rx="8" /><text x="516" y="30">existing objects: left alone</text></g>
    <g class="node node--ok"><rect x="291" y="85" width="450" height="50" rx="8" /><text x="516" y="110">exactly these objects exist</text></g>
    <g class="node node--call"><rect x="291" y="165" width="450" height="50" rx="8" /><text x="516" y="190">zero objects: all removed</text></g>
  </svg>
  <figcaption>The empty list is the only way to say "none", and it is only valid for names that work in this mode</figcaption>
</figure>

## What it looks like

Take a security group of a cloud provider, where the rules are such a setting. The names `ingress` and `egress` are not important here; what matters is the spelling:

```hcl
resource "aws_security_group" "blocks" {
  name = "with-blocks"

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["10.0.0.0/8"]
  }
}

resource "aws_security_group" "no_egress" {
  name = "no-egress"

  egress = []
}
```

The first group declares one ingress rule with the recommended **block** form. The second removes every egress rule, which only the argument form can express. Terraform refuses to mix the two for the same name, because "these blocks" and "zero objects" contradict each other.

For ordinary nested blocks, `name = []` is not valid. There, the way to have none is to write none.

> **Note:** the documentation of each provider tells you whether a setting is a normal block or one of these. Do not guess: use the form the resource page shows, and the empty list only where the page says it removes things.

## Dynamic values with argument syntax

Since the argument form takes any expression of the right type, you can build the list yourself with a `for` expression:

```hcl
locals {
  allowed_ports = [22, 443]

  rules = [
    for port in local.allowed_ports : {
      from_port   = port
      to_port     = port
      protocol    = "tcp"
      cidr_blocks = ["10.0.0.0/8"]
    }
  ]
}
```

Assign it as `ingress = local.rules`. Two details follow from the "argument replaces the default" rule:

- **Every field must be given**, even optional ones, as `null` if you have no value. Optional fields do not take their defaults when you build the objects yourself.
- If a module accepts a list of partial objects from its callers, fill in the gaps with `merge`:

```hcl
variable "rules" {
  type        = list(map(any))
  description = "Rules with only the fields the caller cares about."
  default     = []
}

locals {
  full_rules = [
    for rule in var.rules : merge({
      description = null
      cidr_blocks = null
    }, rule)
  ]
}
```

For these settings this pattern is better than a `dynamic` block. When the caller passes `[]`, `dynamic` produces no blocks, which means "ignore what exists", while the list produces an empty list, which means "remove them". For ordinary nested blocks, `dynamic` is still the right tool; the Expressions section covers it.

## In JSON

JSON cannot tell a block from an argument, so for these names it always uses the argument meaning. You write a **list of objects** (or `[]` for none), and the block form is not available:

```json
{
  "resource": {
    "aws_security_group": {
      "no_egress": {
        "name": "no-egress",
        "egress": []
      }
    }
  }
}
```

> **Key idea:** a few resource settings work both as repeated blocks and as an argument taking a list of objects; blocks mean "exactly these", `= []` means "remove all", leaving it out means "do not manage", and JSON and generated lists always use the argument form.
