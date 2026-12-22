---
title: "Replacing"
order: 4
level: refactoring
summary: "Force a rebuild of one healthy or damaged object: apply -replace, why it replaced taint, and what the tainted marker still does on its own."
topics: ["-replace", "taint", "untaint"]
takeaways:
  - "`-replace=ADDRESS` on plan or apply rebuilds one healthy object as a destroy and create inside a plan you can review."
  - "Quote instance addresses for the shell, repeat the flag for several objects, and read the whole plan for dependents."
  - "`tainted` is a state marker, set by Terraform after a failed create; the plan then replaces the object."
  - "`terraform taint` edits shared state at once, so a colleague's plan can pick up the mark; prefer `-replace`."
  - "Before replacing anything stateful, check its data, IPs, DNS names and `create_before_destroy`."
---

## Rebuild on purpose

Sometimes the code is right and the object is not: a server is wedged, a credential must be rotated, a generated value has to change. Terraform sees nothing to do, because the real object still matches the configuration. You need a way to say "destroy this one and create it again".

Add `-replace` to a plan or an apply and name the address:

```
$ terraform apply -replace=random_pet.name
  # random_pet.name will be replaced, as requested
-/+ resource "random_pet" "name" {
      ~ id        = "sunny-dory" -> (known after apply)
        # (2 unchanged attributes hidden)
    }

Plan: 1 to add, 0 to change, 1 to destroy.
```

Everything else in the plan stays as normal; the named object is added to it as a destroy-and-create pair (`-/+`). Because the replacement is part of the plan, you and your reviewers see it before it happens, and a saved plan (`terraform plan -replace=... -out=tfplan`) carries it into the apply.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="An object in the state is healthy. A failed create step or the terraform taint command marks it tainted. The next plan then replaces a tainted object, destroying it and creating a new one. The untaint command takes the mark away. The apply -replace option skips the mark: it asks for the replacement in the plan itself.">
    <defs><marker id="rp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 70H330" marker-end="url(#rp-head)" />
    <path class="edge" d="M450 70H560" marker-end="url(#rp-head)" />
    <path class="edge" d="M390 45V18H100V45" marker-end="url(#rp-head)" />
    <path class="edge" d="M50 95V130H625V95" marker-end="url(#rp-head)" />
    <text class="edge-label" x="240" y="56">failed create</text>
    <text class="edge-label" x="240" y="90">or taint</text>
    <text class="edge-label" x="505" y="60">next plan</text>
    <text class="edge-label" x="245" y="12">untaint</text>
    <text class="edge-label" x="340" y="124">-replace</text>
    <g class="node node--ok"><rect x="10" y="45" width="140" height="50" rx="8" /><text x="80" y="70">healthy</text></g>
    <g class="node node--call"><rect x="330" y="45" width="120" height="50" rx="8" /><text x="390" y="70">tainted</text></g>
    <g class="node node--proc"><rect x="560" y="45" width="130" height="50" rx="8" /><text x="625" y="70">replaced</text></g>
  </svg>
  <figcaption>A tainted mark is a stored request for replacement; -replace makes the same request for one run only</figcaption>
</figure>

## Choosing the address

| To replace | Address |
|---|---|
| one resource | `-replace=random_pet.name` |
| one instance of `for_each` | `-replace='terraform_data.queue["mail"]'` (quote it for the shell) |
| one instance of `count` | `-replace='terraform_data.queue[1]'` |
| a resource inside a module | `-replace=module.app.terraform_data.frontend` |
| several objects | repeat the flag |

Resources that depend on the replaced one are updated or replaced as their own arguments require, exactly as when a value changes. Read the whole plan, not just the object you named.

## Taint, the old way

Terraform keeps a marker in the state called **tainted**: "this object may be damaged; replace it on the next apply". Two things set it:

- Terraform itself, when a multi-step create fails half way (a provisioner that errors, for instance), because it cannot know what state the object was left in;
- you, with the deprecated `terraform taint ADDRESS`.

```
$ terraform taint random_pet.name
Resource instance random_pet.name has been marked as tainted.
$ terraform plan
  # random_pet.name is tainted, so it must be replaced
Plan: 1 to add, 0 to change, 1 to destroy.
```

`terraform untaint ADDRESS` removes the mark when you decide the object is fine after all. Neither command touches the real object; they only edit the state. Both accept `-allow-missing`, which makes them succeed (with a warning) when the address is not in the state, useful in scripts.

`-replace` is preferred over `taint` for a practical reason: `taint` changes the shared state at once, so a colleague's plan can pick up the mark before you have looked at what it will destroy. With `-replace` the request exists only in the run that names it. Use `untaint` to clear a mark Terraform set for you, and a plan with `-replace` to force a rebuild.

> **Note:** A replacement is not a refactoring in the sense of this section's rule: the plan must show a destroy and a create. Check what the object holds (data, an IP address others rely on, DNS names) and whether the resource has `create_before_destroy` before you run it against anything stateful.

> **Key idea:** Use `-replace=ADDRESS` to rebuild one object through a plan you can review; treat the tainted marker as something Terraform sets after a failed create and `untaint` clears, not as a tool you reach for.
