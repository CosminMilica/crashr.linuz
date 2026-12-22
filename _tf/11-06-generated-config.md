---
title: "Generated config"
order: 6
level: refactoring
summary: "Let Terraform write the resource block for you: plan -generate-config-out, reviewing and trimming the result, and where generation falls short."
topics: ["-generate-config-out", "import", "review"]
takeaways:
  - "`terraform plan -generate-config-out=generated.tf` writes a draft `resource` block for each import with none."
  - "The output path must not already exist, and the feature is marked experimental."
  - "The draft lists every returned argument, so remove nulls, defaults and read-only attributes."
  - "Replace hardcoded names and IDs with variables or references, and move the code into your real files."
  - "Re-plan until the only change is the import, then commit the resources and delete `generated.tf`."
---

## When writing the block is the hard part

An import needs a `resource` block, and for a complex resource (a load balancer, a database instance, a firewall policy) writing it from memory means reading dozens of arguments off a console. Terraform can write a first draft instead. You supply only the `import` block; for every one whose target address has no `resource` block yet, Terraform asks the provider to read the object and turns the answer into HCL.

```hcl
import {
  to = terraform_data.found
  id = "11111111-2222-3333-4444-555555555555"
}
```

Run a plan with `-generate-config-out` and a path that does not exist yet:

```
$ terraform plan -generate-config-out=generated.tf
  # terraform_data.found will be imported
  # (config will be generated)
  # (imported from "11111111-2222-3333-4444-555555555555")
    resource "terraform_data" "found" {
        id = "11111111-2222-3333-4444-555555555555"
    }

Plan: 1 to import, 0 to add, 0 to change, 0 to destroy.

Warning: Config generation is experimental

Generating configuration during import is currently experimental, and the
generated configuration format may change in future versions.
```

The draft is in `generated.tf`:

```hcl
# __generated__ by Terraform
# Please review these resources and move them into your main configuration files.

# __generated__ by Terraform from "11111111-2222-3333-4444-555555555555"
resource "terraform_data" "found" {
  input            = null
  triggers_replace = null
}
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 120" role="img" aria-label="Four steps: write an import block with no resource block; run plan with generate-config-out to write generated.tf; review and edit the generated code, then move it into your files; apply to perform the import.">
    <defs><marker id="gen-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 50H170" marker-end="url(#gen-head)" />
    <path class="edge" d="M380 50H410" marker-end="url(#gen-head)" />
    <path class="edge" d="M550 50H580" marker-end="url(#gen-head)" />
    <g class="node node--proc"><rect x="10" y="20" width="130" height="60" rx="8" /><text x="75" y="42">1 import</text><text x="75" y="64">block only</text></g>
    <g class="node node--call"><rect x="170" y="20" width="210" height="60" rx="8" /><text x="275" y="42">2 plan with</text><text x="275" y="64">-generate-config-out</text></g>
    <g class="node node--muted"><rect x="410" y="20" width="140" height="60" rx="8" /><text x="480" y="42">3 review and</text><text x="480" y="64">trim the draft</text></g>
    <g class="node node--ok"><rect x="580" y="20" width="110" height="60" rx="8" /><text x="635" y="42">4 apply</text><text x="635" y="64">the import</text></g>
  </svg>
  <figcaption>Generation only adds step 2 to the normal import workflow; the draft is yours to edit</figcaption>
</figure>

## Treat it as a draft

Terraform's own wording is "Terraform's best guess". The generated block lists every argument the provider returned, including ones you would never write by hand. Work through it:

- **Remove what is computed or default.** Arguments set to `null`, defaults, and read-only attributes only add noise, and some may be rejected on the next plan.
- **Replace hard-coded values.** Names, regions and IDs of other objects should become variables, locals or references to resources you also manage.
- **Move the code** from `generated.tf` into your normal files or modules, and give resources names you want to keep for years.
- **Plan again** until the only change is `1 to import` (or the several you generated).

Then apply, commit the resource blocks, and delete `generated.tf`.

## Rules and limits

| Rule | Why it matters |
|---|---|
| the output path must not exist | Terraform refuses to overwrite: delete or rename the old file before generating again |
| a `provider` block is needed if no other resource uses that provider | otherwise Terraform cannot tell which provider reads the object; run `terraform init` again after adding one |
| only addresses without a `resource` block are generated | once a block exists (generated or hand-written) the import uses it |
| the feature is marked experimental | the layout of the output may change between versions |
| conflicting arguments can appear | a resource that accepts either of two arguments may get both from the provider; Terraform still writes the file and reports `Conflicting configuration arguments`, and you delete one of them |

Generated code is a good start for one complex resource or a handful of them. For a large estate, discovering what exists is the real problem; the next module covers that. And when you already know every argument, write the block yourself: it is shorter and has no leftovers to clean up.

> **Key idea:** `-generate-config-out` turns an import block into a draft `resource` block, but the draft is a first guess: trim it, parametrize it and re-plan until the import is the only change.
