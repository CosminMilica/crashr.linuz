---
title: "Calling modules"
order: 2
level: modules
summary: "The module block in detail: inputs and outputs, several instances with count and for_each, dependencies, replacing and removing a module."
topics: ["module block", "for_each", "depends_on", "removed"]
takeaways:
  - "Every argument except `source`, `version`, `count`, `for_each`, `providers` and `depends_on` is an input variable."
  - "`for_each` on a module call makes `module.NAME` a map of instances; prefer it over `count` for named things."
  - "All instances of one call share the same provider configurations, so different regions or accounts need separate blocks."
  - "`depends_on` on a module makes every resource wait; pass the value you depend on as an input instead."
  - "Deleting a `module` block destroys what is inside; use `removed` with `destroy = false` to keep the objects."
---

## Inputs and outputs

Every argument in a `module` block except the reserved ones (`source`, `version`, `count`, `for_each`, `providers`, `depends_on`) is an input for a variable of the module. A required variable (one without a default) that you leave out is an error at plan time, and so is an argument the module does not declare.

Outputs flow the other way. Reference them as `module.<label>.<output>`, anywhere an expression is allowed, including in another module call:

```hcl
module "greeter" {
  source = "./modules/greeter"

  name = "web"
}

resource "terraform_data" "log" {
  input = module.greeter.greeting
}
```

That reference also creates a dependency: Terraform builds the `greeter` module first, then `terraform_data.log`. Resources in different modules are ordered the same way as resources in one module, by their references.

## Several instances

`count` and `for_each` work on a module call just as on a resource, with the same rules. The Resources section has the long version; for modules the pattern you will use most is `for_each` over a map:

```hcl
locals {
  services = {
    api    = 2
    worker = 1
  }
}

module "greeter" {
  source   = "./modules/greeter"
  for_each = local.services

  name  = each.key
  words = each.value
}

output "greetings" {
  value = { for k, m in module.greeter : k => m.greeting }
}
```

`module.greeter` is now a **map of module instances**, keyed by the same keys. The apply creates one instance per key:

```
$ terraform state list
module.greeter["api"].random_pet.id
module.greeter["worker"].random_pet.id

$ terraform output greetings
{
  "api" = "hello from api-key-leopard"
  "worker" = "hello from worker-duck"
}
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 172" role="img" aria-label="One module block with for_each over a map with two keys expands into two instances, module.greeter api and module.greeter worker. Each instance contains its own random_pet resource, so the state holds two separate resources.">
    <defs><marker id="cm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 70L251 35" marker-end="url(#cm-head)" />
    <path class="edge" d="M181 90L251 125" marker-end="url(#cm-head)" />
    <path class="edge" d="M451 30H491" marker-end="url(#cm-head)" />
    <path class="edge" d="M451 130H491" marker-end="url(#cm-head)" />
    <text class="edge-label" x="190" y="32">key "api"</text>
    <text class="edge-label" x="190" y="152">key "worker"</text>
    <g class="node node--proc"><rect x="1" y="55" width="180" height="50" rx="8" /><text x="91" y="80">module "greeter"</text></g>
    <g class="node node--ok"><rect x="251" y="10" width="200" height="50" rx="8" /><text x="351" y="35">greeter["api"]</text></g>
    <g class="node node--ok"><rect x="251" y="100" width="200" height="50" rx="8" /><text x="351" y="125">greeter["worker"]</text></g>
    <g class="node node--muted"><rect x="491" y="10" width="200" height="50" rx="8" /><text x="591" y="35">random_pet.id</text></g>
    <g class="node node--muted"><rect x="491" y="100" width="200" height="50" rx="8" /><text x="591" y="125">random_pet.id</text></g>
  </svg>
  <figcaption>Each key becomes its own copy of the module, with its own resources and state entries</figcaption>
</figure>

| You have | Use | Why |
|---|---|---|
| one copy per named thing (service, team, region) | `for_each` over a map or set | an entry can be added or removed without touching the others |
| a plain number of identical copies | `count` | simple, but removing the middle copy shifts all later ones |
| an optional module | `count = var.enabled ? 1 : 0` | the module has no instance at all when off |

> **Note:** All instances of one module call share the same provider configurations. If each instance must talk to a different region or account, you need one `module` block per configuration, because the link between resources and providers is fixed when the configuration is read.

## Explicit dependencies

References give the order for free. Use `depends_on` on a module call only when the order matters but nothing in the module's inputs refers to the other object, for example a module that expects a firewall rule to exist before it starts:

```hcl
module "app" {
  source = "./modules/app"

  depends_on = [terraform_data.firewall]
}
```

With `depends_on`, **every** resource in the module waits for the whole upstream object, and data sources inside the module may only be read at apply time when the upstream object has pending changes. Plans get larger and less precise. Prefer passing the value you depend on as an input.

## Changing what is inside

| You want | Do this | Effect |
|---|---|---|
| recreate one resource in a module | `terraform apply -replace='module.greeter["api"].random_pet.id'` | only that instance is destroyed and created; quote the address, it contains brackets and quotes |
| recreate everything in a module | one `-replace` per resource (the flag can be repeated) | there is no "replace module" shortcut |
| rename the module call | change the label and add a `moved` block | no destroy; see the Refactoring section |
| stop managing, keep the real objects | replace the call with a `removed` block with `destroy = false` | state forgets them, nothing is deleted |
| delete the module and its objects | delete the `module` block and apply | everything inside is destroyed |

`-replace` on a module resource, as run:

```
$ terraform apply -replace='module.greeter["api"].random_pet.id'
...
Plan: 1 to add, 0 to change, 1 to destroy.
...
module.greeter["api"].random_pet.id: Creation complete after 0s [id=api-distinct-kingfish]
```

To hand the objects over without destroying them, write a `removed` block for the whole module call:

```hcl
removed {
  from = module.greeter

  lifecycle {
    destroy = false
  }
}
```

After the apply, the state no longer lists the module and the real objects are untouched:

```
$ terraform state list
$
```

> **Note:** Deleting a `module` block means deleting its resources, with no warning beyond the plan. Read the "will be destroyed" lines before you approve a change that removes a call, and use the `removed` block when the objects must live on.

## Calling the same module twice

You may use one `source` in many blocks as long as the labels differ. Each call is an independent instance with its own inputs and its own state entries:

```hcl
module "greeter_a" {
  source = "./modules/greeter"

  name = "a"
}

module "greeter_b" {
  source = "./modules/greeter"

  name = "b"
}
```

Use separate blocks when the calls differ in structure (different providers, a different `depends_on`, very different inputs), and `for_each` when they differ only in values.

> **Key idea:** A module call passes inputs as arguments, reads outputs as `module.<label>.<output>`, and takes `count`, `for_each` and `depends_on` like a resource; removing the call destroys what is inside unless a `removed` block with `destroy = false` says otherwise.
