---
title: "Dependencies"
order: 2
level: resources
summary: "How Terraform orders resources from references, when to add depends_on for a hidden dependency, and why that is a last resort."
topics: ["depends_on", "implicit dependency", "plan"]
takeaways:
  - "Terraform walks a graph built from references, not your block order; independent resources run in parallel."
  - "A reference both passes a value and orders the work, which is almost always all you need."
  - "Use `depends_on` only for a hidden dependency where no value flows; it takes plain references, not calculations."
  - "`depends_on` is coarse: a data source behind it is read at apply, so its readers become known after apply."
  - "Prefer a reference to one attribute over `depends_on` a whole resource, and comment every `depends_on` you keep."
---

## References are the normal way

Terraform never runs your blocks top to bottom. It builds a graph from the references between resources and walks it. If `local_file.version` reads `random_pet.release.id`, the pet is created first, and on destroy the file goes first. Resources with no path between them run in parallel. That is an **implicit dependency**, and it is what you should rely on almost always.

A reference does two jobs: it passes a value, and it tells Terraform the order. When both are true, you are done.

## The hidden dependency

Sometimes the order matters but no value flows. A server that needs a firewall rule to boot, an application that expects a policy to exist, a file that a later step reads from disk. Nothing in the second block mentions the first, so Terraform sees two independent resources and may run them side by side.

For that case, `depends_on` takes a list of resources (or modules) that must be finished first:

```hcl
resource "random_pet" "release" {
  length = 2
}

resource "local_file" "version" {
  filename = "${path.module}/out/version.txt"
  content  = "release ${random_pet.release.id}\n"
}

resource "local_file" "notes" {
  filename = "${path.module}/out/notes.txt"
  content  = "written after version.txt exists\n"

  depends_on = [local_file.version]
}
```

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 180" role="img" aria-label="Four nodes. The random_pet release feeds local_file version through a reference to its id. Local_file version feeds local_file notes through depends_on. A data source local_file summary also waits for local_file version through depends_on.">
    <defs><marker id="dep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 32H276" marker-end="url(#dep-head)" />
    <path class="edge" d="M467 32H552" marker-end="url(#dep-head)" />
    <path class="edge" d="M390 56L490 118" marker-end="url(#dep-head)" />
    <text class="edge-label" x="234" y="20">.id</text>
    <text class="edge-label" x="510" y="20">depends_on</text>
    <text class="edge-label" x="380" y="100">depends_on</text>
    <g class="node node--proc"><rect x="1" y="10" width="190" height="44" rx="8" /><text x="96" y="32">random_pet.release</text></g>
    <g class="node node--proc"><rect x="277" y="10" width="190" height="44" rx="8" /><text x="372" y="32">local_file.version</text></g>
    <g class="node node--ok"><rect x="553" y="10" width="190" height="44" rx="8" /><text x="648" y="32">local_file.notes</text></g>
    <g class="node node--muted"><rect x="485" y="122" width="258" height="44" rx="8" /><text x="614" y="144">data.local_file.summary</text></g>
  </svg>
  <figcaption>The arrows show the order of work: the first has a value behind it, the other two exist only for ordering</figcaption>
</figure>

The list takes plain references to resources or modules, never calculations. Terraform needs it before it can evaluate anything, so a function call such as `depends_on = [length(var.x)]` is rejected with "A single static variable reference is required".

`depends_on` also works on `module`, `data` and `output` blocks. On an output it keeps a value hidden until something it relies on exists; add a comment explaining why whenever you write one.

## The price

A dependency by reference is precise: if only `random_pet.release.id` changes, only its readers are affected. `depends_on` is coarse: it means "everything that happens to that object, whatever it is". Terraform has to be careful, and careful means pessimistic plans.

The clearest symptom is a data source. A data source is normally read during the plan. With a `depends_on` on a resource that has pending changes, the read is postponed until apply, and everything that uses it turns into "known after apply":

```hcl
data "local_file" "summary" {
  filename = "${path.module}/out/notes.txt"

  depends_on = [local_file.version]
}

output "summary" {
  value = data.local_file.summary.content
}
```

After changing the pet's `length`, so the version file must be replaced:

```
  # data.local_file.summary will be read during apply
  # (depends on a resource or a module with changes pending)
 <= data "local_file" "summary" {
      + content  = (known after apply)
      + filename = "./out/notes.txt"
      + id       = (known after apply)
    }

Changes to Outputs:
  ~ summary = <<-EOT
        written after version.txt exists
    EOT -> (known after apply)
```

On a module the effect is bigger, because every resource and data source inside waits. This is why the rule of thumb is:

| Prefer | Over | Why |
|---|---|---|
| a reference to the attribute you need | `depends_on` the whole resource | Terraform sees which value matters and skips needless changes |
| `depends_on` on one resource | `depends_on` on a whole module | the module's data sources stay readable at plan time |
| `depends_on` with a comment | a bare `depends_on` | the next reader will want to remove it |

> **Note:** to make something happen again when another resource is replaced, use `replace_triggered_by` (see the lifecycle module). `depends_on` only orders operations; it never forces one.

Every resource also depends implicitly on its provider: the provider is configured before the first resource uses it. Provider configuration is covered in the Providers section.

> **Key idea:** let references create the order; add `depends_on` only for a hidden dependency where no value flows, keep it as narrow as possible, and remember that it makes plans more cautious and more "known after apply".
