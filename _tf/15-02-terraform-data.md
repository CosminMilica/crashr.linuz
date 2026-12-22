---
title: "terraform_data"
order: 2
level: actions
summary: "The built-in resource that stores a value, forces replacement and carries provisioners when no real resource fits."
topics: ["terraform_data", "triggers_replace", "replace_triggered_by", "store"]
takeaways:
  - "`terraform_data` is a built-in resource that manages no real object, only a value and a lifecycle."
  - "`replace_triggered_by` only accepts resources, so wrap a plain variable in a `terraform_data` `input` to trigger on it."
  - "A change to `input` is an in-place update; a change to `triggers_replace` replaces the resource and re-runs its provisioners."
  - "Prefer `terraform_data` over the older `null_resource` in new code."
  - "`store` keeps an ephemeral value in state, so it is then as exposed as any other attribute."
---

## A resource that is only a value

`terraform_data` follows the normal resource lifecycle (create, update, replace, destroy) but manages no real object. It lives in a built-in provider, so there is nothing to install or configure.

It exists for three jobs:

| Job | How |
|---|---|
| Turn a plain value into something Terraform can react to | store it in `input`, point `replace_triggered_by` at the resource |
| Replace itself when something changes | set `triggers_replace` |
| Carry a provisioner when there is no real resource to attach it to | put a `provisioner` block inside it (module 15-03) |

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A variable called revision feeds the input argument of a terraform_data resource. The resource's output attribute is the same value. A replace_triggered_by rule on a second resource watches the terraform_data resource, so changing the variable replaces that second resource.">
    <defs><marker id="td-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="53" width="140" height="44" rx="8" /><text x="80" y="75">var.revision</text></g>
    <g class="node node--proc"><rect x="220" y="53" width="170" height="44" rx="8" /><text x="305" y="75">terraform_data</text></g>
    <g class="node node--ok"><rect x="570" y="53" width="120" height="44" rx="8" /><text x="630" y="75">random_pet</text></g>
    <path class="edge" d="M150 75H220" marker-end="url(#td-head)" />
    <path class="edge" d="M390 75H570" marker-end="url(#td-head)" />
    <text class="edge-label" x="185" y="63">input</text>
    <text class="edge-label" x="480" y="63">replace_triggered_by</text>
    <text class="edge-label" x="305" y="130">output = the same value</text>
  </svg>
  <figcaption>A plain variable cannot trigger a replacement, so it takes a detour through terraform_data</figcaption>
</figure>

## input, output and replace_triggered_by

`lifecycle { replace_triggered_by }` only accepts references to resources, because it watches their planned actions. A variable or a local has no action, so it cannot go there. `terraform_data` fixes that: it plans an update each time its `input` changes, and that update is what triggers the replacement.

```hcl
variable "revision" {
  type    = number
  default = 1
}

resource "terraform_data" "marker" {
  input = var.revision
}

resource "random_pet" "app" {
  length = 2

  lifecycle {
    replace_triggered_by = [terraform_data.marker]
  }
}

output "stored" {
  value = terraform_data.marker.output
}

output "pet" {
  value = random_pet.app.id
}
```

The first apply creates both and prints a name. Run it again with `-var revision=2`: the pet is destroyed and created again, with a new name, while the marker is only updated in place.

```
$ terraform apply -auto-approve -var revision=2
  # random_pet.app will be replaced due to changes in replace_triggered_by
-/+ resource "random_pet" "app" {
      ~ id        = "intense-lionfish" -> (known after apply)
        # (2 unchanged attributes hidden)
    }

  # terraform_data.marker will be updated in-place
  ~ resource "terraform_data" "marker" {
        id     = "31576f65-a739-2e54-fb74-6c1fb2ef6b0c"
      ~ input  = 1 -> 2
      ~ output = 1 -> (known after apply)
    }

Plan: 1 to add, 1 to change, 1 to destroy.
...
Outputs:

pet = "verified-aphid"
stored = 2
```

`output` returns whatever you put in `input`, with the same type (a number stays a number, a map stays a map).

## input or triggers_replace?

Both store a value. They differ in what a change does.

| Argument | A change makes the plan show | Use it for |
|---|---|---|
| `input` | an in-place update | feeding `replace_triggered_by`, or keeping a value in state |
| `triggers_replace` | a **replacement** of the `terraform_data` itself | re-running its provisioners |

With both set to the same variable, a new value replaces the resource and refreshes its `id`:

```hcl
variable "image_tag" {
  type    = string
  default = "v1"
}

resource "terraform_data" "deploy_marker" {
  input            = var.image_tag
  triggers_replace = var.image_tag
}

resource "terraform_data" "note" {
  input = var.image_tag
}
```

```
$ terraform plan -var image_tag=v2
  # terraform_data.deploy_marker must be replaced
-/+ resource "terraform_data" "deploy_marker" {
      ~ id               = "dda171f5-a0ca-4675-5137-e98dc0d1349d" -> (known after apply)
      ~ input            = "v1" -> "v2"
      ~ output           = "v1" -> (known after apply)
      ~ triggers_replace = "v1" -> "v2"
    }

  # terraform_data.note will be updated in-place
  ~ resource "terraform_data" "note" {
        id     = "100831b3-9b9a-30bf-d0f2-545bb824bce8"
      ~ input  = "v1" -> "v2"
      ~ output = "v1" -> (known after apply)
    }

Plan: 1 to add, 1 to change, 1 to destroy.
```

`triggers_replace` takes any value, so a list works too: `triggers_replace = [aws_instance.web.id, aws_instance.database.id]` replaces the resource when either server is replaced.

> **Note:** you may meet `null_resource` from the `null` provider in older code. It does the same job with a `triggers` map of strings and needs a provider. For new code use `terraform_data`.

## Carrying a provisioner

When a command belongs to no real resource, attach it to a `terraform_data` and decide when it runs with `triggers_replace`. Because the resource can sit anywhere in the graph, references and `depends_on` control where the command runs relative to everything else. Module 15-03 shows the full pattern.

## store: capturing an ephemeral value

`terraform_data` also has a `store` block for one narrow case: keeping a value in state that came from an **ephemeral** source, such as a generated password, which would otherwise be thrown away after the run. `input` inside `store` is write-only, so it accepts ephemeral values.

```hcl
ephemeral "random_password" "boot" {
  length = 16
}

resource "terraform_data" "boot" {
  store {
    input     = ephemeral.random_password.boot.result
    sensitive = true
    version   = 1
  }
}

output "boot_password" {
  value     = terraform_data.boot.store.sensitive_output
  sensitive = true
}
```

| `store` argument | Effect |
|---|---|
| `input` | the value to keep; write-only, may be ephemeral |
| `sensitive` | when `true`, the copy is exposed as `store.sensitive_output` instead of `store.output` |
| `version` | the stored value only changes when you change `version`, so a new random value does not overwrite it on every run |
| `replace` | when `true`, a change of the stored value replaces the resource instead of updating it |

Ephemeral values themselves are explained in the Secrets & sensitive data section. The catch is the one you would expect: once stored, the value sits in state like any other attribute, so state protection matters.

> **Key idea:** `terraform_data` is a resource that stores a value. Use `input` plus `replace_triggered_by` to react to plain values, `triggers_replace` to re-run what is attached to it, and prefer it over the older `null_resource`.
