---
title: "Locals"
order: 5
level: values
summary: "Name an expression once and reuse it: naming conventions, shared tags, computed settings, and when a local makes code worse."
topics: ["locals", "local.", "naming", "tags"]
takeaways:
  - "A local names an expression inside one module; callers cannot set it, and it may use variables, resources, data and other locals."
  - "Several `locals` blocks merge into one set of names; a name defined twice, or a cycle, is an error."
  - "Use a local for a naming rule, shared tags or a derived setting, so you change it in one place."
  - "Skip locals for a value used once or a plain rename like `local.env = var.environment`."
  - "A local using a resource attribute makes everything that uses it depend on that resource."
---

## A name for an expression

A **local value** gives a name to an expression so that you write it once and use it many times. It is the closest thing Terraform has to a variable inside a function: it exists only within the module, and callers cannot set it.

| | `variable` | `locals` |
|---|---|---|
| Set by | the caller | you, in the module |
| Can be overridden | yes | no |
| Can use other values | only a literal `default` | any expression: variables, resources, data, functions, other locals |
| Visible to other modules | as the module's input | no (pass it as an argument or an output) |

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>locals</code><small>block: plural</small></span>
    <span class="part part--2"><code>prefix</code><small>the name</small></span>
    <span class="part part--3"><code>"${var.project}-${var.environment}"</code><small>any expression</small></span>
    <span class="part part--4"><code>local.prefix</code><small>use: singular</small></span>
  </div>
  <figcaption>You define values in <code>locals</code> and read them as <code>local.&lt;name&gt;</code></figcaption>
</figure>

## A realistic block

The typical content of a `locals` block is a naming rule, tags every resource shares, and settings that depend on a variable.

```hcl
variable "environment" {
  type    = string
  default = "dev"
}

variable "port" {
  type    = number
  default = 8080
}

locals {
  is_prod = var.environment == "prod"
  tags = {
    environment = var.environment
    managed_by  = "terraform"
  }
  settings = {
    port     = var.port
    replicas = local.is_prod ? 3 : 1
  }
}

resource "random_pet" "name" {
  prefix = var.environment
}

resource "local_file" "config" {
  filename = "${path.module}/out/config.json"
  content  = jsonencode(merge(local.settings, local.tags, { name = random_pet.name.id }))
}
```

Changing the environment to `prod` changes `replicas` to 3 in one place, and every use of `local.settings` follows. A few rules:

- A local can use other locals, in any order in the files. Terraform sorts them by their references. A **cycle** (`a` uses `b`, `b` uses `a`) is an error: `Cycle: local.a (expand), local.b (expand)`.
- You may write several `locals` blocks in one module. They merge into one set of names, and a name defined twice is an error. Use several blocks to group related values: network, application, computed.
- Names follow identifier rules, like variable names.

```hcl
locals {
  # Network
  vpc_cidr = "10.0.0.0/16"
  az_count = 3
}

locals {
  # Computed from the block above
  subnet_cidrs = [
    for i in range(local.az_count) :
    cidrsubnet(local.vpc_cidr, 8, i)
  ]
}
```

The `for` expression and `cidrsubnet` belong to the Expressions and Functions sections.

## Locals depend on resources, too

A local may use resource attributes. Terraform then treats everything that uses that local as dependent on the resource, even indirectly:

```hcl
locals {
  instance_ids = concat(aws_instance.blue[*].id, aws_instance.green[*].id)
}
```

The graph is the same as if you had written the `concat` in each place.

## When not to use a local

The rule of thumb: use one when a value is used **more than once**, or when a **complex expression deserves a name**. Otherwise write the expression where it is used.

| Good use | Poor use |
|---|---|
| a naming convention used by ten resources | `local.port = 8080` used once |
| tags shared across resources | renaming a variable (`local.env = var.environment`) |
| a ternary or `for` expression that needs a name to be readable | hiding where a value comes from: readers must jump to the `locals` block |
| a single place to change a derived value | many layers of locals that each add one tiny step |

Constants that you want a caller to change belong in a variable. Constants that nobody should change can be a local, but a plain literal in the resource is often clearer.

> **Key idea:** a local names an expression inside one module so that you write it once; use it for naming rules, shared tags and derived settings, not as a second copy of every variable.
