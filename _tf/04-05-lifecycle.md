---
title: "Lifecycle rules"
order: 5
level: resources
summary: "The lifecycle block: create_before_destroy, prevent_destroy, ignore_changes and replace_triggered_by, with what each really does and where it bites."
topics: ["lifecycle", "create_before_destroy", "prevent_destroy", "ignore_changes", "replace_triggered_by"]
takeaways:
  - "`create_before_destroy` builds the new object first; the old and new must coexist, and the rule spreads to dependencies."
  - "`prevent_destroy = true` fails any plan that would destroy the resource, but deleting the block removes the guard."
  - "`ignore_changes` leaves listed attributes to someone else, such as an autoscaler; comment why, since the config hides the truth."
  - "`replace_triggered_by` rebuilds a resource when another changes; to trigger from a variable, wrap it in `terraform_data`."
  - "Lifecycle settings accept literal values only, so `prevent_destroy = var.protect` is an error."
---

## Changing the defaults

By default Terraform replaces by destroying first, updates every difference it sees, and happily destroys anything. A `lifecycle` block changes those defaults for one resource.

```hcl
resource "random_pet" "node" {
  length = 2

  lifecycle {
    create_before_destroy = true
  }
}
```

| Rule | Effect |
|---|---|
| `create_before_destroy` | on replacement, build the new object first, then remove the old one |
| `prevent_destroy` | any plan that would destroy this resource is an error |
| `ignore_changes` | do not plan updates for the listed attributes |
| `replace_triggered_by` | replace this resource whenever another one changes |
| `precondition`, `postcondition` | checks on the resource's inputs and result: the Testing & validation section |

> **Note:** lifecycle settings shape the dependency graph, so Terraform only accepts **literal** values in them: `prevent_destroy = var.protect` is an error, write `true` or `false`. OpenTofu relaxes this for `prevent_destroy` and accepts a variable there.

## create_before_destroy

When a change cannot be made in place, the default replacement is destroy, then create. For a moment nothing exists. With `create_before_destroy` the order flips.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="Two timelines. By default the old object is destroyed first and the new one created after, with a gap in between where nothing exists. With create_before_destroy the new object is created first, both exist for a while, and then the old one is destroyed.">
    <defs><marker id="lc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="80" y="38">default</text>
    <text class="edge-label" x="80" y="118">with the rule</text>
    <path class="edge" d="M391 34H469" marker-end="url(#lc-head)" />
    <path class="edge" d="M391 114H469" marker-end="url(#lc-head)" />
    <text class="edge-label" x="430" y="22">gap</text>
    <text class="edge-label" x="430" y="102">overlap</text>
    <g class="node node--call"><rect x="221" y="12" width="170" height="44" rx="8" /><text x="306" y="34">destroy old</text></g>
    <g class="node node--ok"><rect x="470" y="12" width="170" height="44" rx="8" /><text x="555" y="34">create new</text></g>
    <g class="node node--ok"><rect x="221" y="92" width="170" height="44" rx="8" /><text x="306" y="114">create new</text></g>
    <g class="node node--call"><rect x="470" y="92" width="170" height="44" rx="8" /><text x="555" y="114">destroy old</text></g>
  </svg>
  <figcaption>The default leaves a gap, the opt-in leaves an overlap: pick the one your object can tolerate</figcaption>
</figure>

For example, with two `random_pet` resources that both change `length`, one plain and one with the rule:

```
-/+ destroy and then create replacement
+/- create replacement and then destroy

random_pet.plain: Destroying... [id=balanced-koala]
random_pet.plain: Destruction complete after 0s
random_pet.safe: Creating...
random_pet.safe: Creation complete after 0s [id=mainly-definite-kingfish]
random_pet.plain: Creating...
random_pet.safe (deposed object a98f4e14): Destroying... [id=sweet-goblin]
```

The `+/-` symbol marks the flipped order, and the old object is called a **deposed** object until it is destroyed.

Use it when a gap means downtime: a load balancer target, a certificate, a launch template an autoscaling group uses. Three things to know:

- It is opt-in because the old and new objects must **coexist**. A resource that needs a unique name or a unique address will fail on the overlap. Use a generated suffix, or a naming argument the provider offers for this, when you need it.
- It **spreads to dependencies.** If `A` has the rule and depends on `B`, Terraform also treats `B` as create-before-destroy and records that in the state. You cannot turn it off again on `B` because the order would contradict itself.
- A destroy-time provisioner on the resource does not run when the rule is on.

## prevent_destroy

`prevent_destroy = true` makes Terraform refuse any plan that would destroy the resource, including a replacement caused by a changed argument:

```hcl
resource "random_password" "db" {
  length = 20

  lifecycle {
    prevent_destroy = true
  }
}
```

```
Error: Resource instance cannot be destroyed

  on main.tf line 1:
   1: resource "random_password" "db" {

Resource instance random_password.db has prevent_destroy set, but the plan
calls for it to be destroyed.
```

That includes `terraform destroy`, so a stateful object stays safe against a careless command or an argument change that forces replacement. Two limits:

- The rule lives in the configuration. If you **delete the whole resource block**, the rule goes with it and the next apply destroys the object. Run `terraform plan` and read it before you accept the removal of a block.
- It makes legitimate changes impossible until you remove the rule, so keep it for objects that are expensive or impossible to rebuild: databases, buckets with data, keys.

It is a guard against accidents, not an access control. To stop managing an object without destroying it, see the next module.

## ignore_changes

Terraform's job is to pull the real object back to the configuration. Sometimes something else is supposed to own part of the object: an autoscaler that changes a size, a tool that adds tags, a value that should only matter at creation. List those attributes and Terraform leaves them alone:

```hcl
variable "banner" {
  type    = string
  default = "v1"
}

resource "local_file" "banner" {
  filename = "${path.module}/out/banner.txt"
  content  = "banner ${var.banner}\n"

  lifecycle {
    ignore_changes = [content]
  }
}
```

The attribute is used when the object is created and ignored when planning updates. Running the plan with `-var=banner=v2` reports no change for this resource at all.

| Form | Meaning |
|---|---|
| `ignore_changes = [tags]` | ignore a whole attribute |
| `ignore_changes = [tags["owner"]]` | ignore one key of a map, or `list[0]` for a list element |
| `ignore_changes = all` | never plan updates, only create and destroy |

You can only ignore resource arguments. You cannot ignore meta-arguments, and the list is not an expression. Note what it hides: the configuration no longer tells the truth about that attribute, so comment why it is there.

## replace_triggered_by

Sometimes resource B must be rebuilt whenever A changes, even though B does not read anything from A that would force it. List A in B's `replace_triggered_by`:

```hcl
variable "banner" {
  type    = string
  default = "v1"
}

resource "terraform_data" "release" {
  input = var.banner
}

resource "local_file" "marker" {
  filename = "${path.module}/out/marker.txt"
  content  = "stable content\n"

  lifecycle {
    replace_triggered_by = [terraform_data.release]
  }
}
```

Changing `banner` to `v2` changes `terraform_data.release`, and the plan says why `marker` is replaced:

```
  # local_file.marker will be replaced due to changes in replace_triggered_by
-/+ resource "local_file" "marker" {
      ~ id = "13dcbc994bf342c4a0e829f7773f69852ae88bd5" -> (known after apply)
    }
```

The entries must be managed resources, a single instance, or one attribute of one. What counts as a trigger depends on the reference:

| Reference | Triggers when |
|---|---|
| a resource with several instances | any instance is updated or replaced |
| one instance | that instance is updated or replaced |
| one attribute of an instance | the attribute's value changes |

Plain values, such as variables and locals, cannot be listed, because they have no plan of their own. The way around is the one in the example: put the value in a `terraform_data` resource and list that. For one-off, manual replacement the CLI has `-replace`, in the CLI workflow section.

> **Key idea:** `lifecycle` rules bend Terraform's defaults for one resource: flip the replace order, forbid a destroy, leave an attribute to someone else, or chain replacements; they take literal values only, and none of them survives deleting the block.
