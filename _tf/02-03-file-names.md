---
title: "File names"
order: 3
level: configuration
summary: "The conventional file layout of a root module: terraform.tf, providers.tf, variables.tf, main.tf, outputs.tf, when to split main.tf by concern, and what to commit."
topics: ["main.tf", "variables.tf", "outputs.tf", "gitignore"]
takeaways:
  - "Give each block kind one home: `terraform.tf`, `providers.tf`, `variables.tf`, `main.tf`, `outputs.tf`."
  - "When `main.tf` grows past a few hundred lines, split by concern (`network.tf`, `storage.tf`), never by creation order."
  - "A new colleague should find a resource by name without grepping."
  - "Commit `.tf` files and `.terraform.lock.hcl`; keep `.terraform/`, state, plan files and secret `.tfvars` out of Git."
  - "A plan file holds sensitive values too, so treat it like state."
---

## Names are a convention

Terraform does not care how you name the files (see Files & modules). People do. A reader who opens an unknown module should know in seconds where the inputs are, where the providers are set and where a resource lives. The community layout, which the official style guide recommends, gives each kind of block a home:

| File | Holds |
|---|---|
| `terraform.tf` | one `terraform` block: `required_version` and `required_providers` |
| `backend.tf` | the `terraform` block that configures where state is kept (optional split) |
| `providers.tf` | all `provider` blocks, the default configuration first |
| `variables.tf` | all `variable` blocks, in alphabetical order |
| `locals.tf` | `locals` blocks used in more than one file |
| `main.tf` | `resource` and `data` blocks |
| `outputs.tf` | all `output` blocks, in alphabetical order |
| `override.tf` | override definitions, used sparingly (see the Override files module) |

You can have several `terraform` blocks in a module, which is why `backend.tf` can sit beside `terraform.tf`: one file says which versions you need, the other says where state lives.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 160" role="img" aria-label="A reader goes through a root module in four steps. First the settings files terraform.tf, backend.tf and providers.tf. Then the inputs, variables.tf and locals.tf. Then the objects, main.tf, or network.tf, storage.tf and compute.tf in a larger module. Finally the results, outputs.tf.">
    <defs><marker id="names-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 75H201" marker-end="url(#names-head)" />
    <path class="edge" d="M361 75H391" marker-end="url(#names-head)" />
    <path class="edge" d="M551 75H581" marker-end="url(#names-head)" />
    <g class="node node--muted"><rect x="1" y="5" width="170" height="140" rx="8" /><text x="86" y="30">1 settings</text><text x="86" y="70">terraform.tf</text><text x="86" y="95">backend.tf</text><text x="86" y="120">providers.tf</text></g>
    <g class="node node--proc"><rect x="201" y="5" width="160" height="140" rx="8" /><text x="281" y="30">2 inputs</text><text x="281" y="80">variables.tf</text><text x="281" y="105">locals.tf</text></g>
    <g class="node node--ok"><rect x="391" y="5" width="160" height="140" rx="8" /><text x="471" y="30">3 objects</text><text x="471" y="70">main.tf</text><text x="471" y="95">or network.tf</text><text x="471" y="120">compute.tf</text></g>
    <g class="node node--call"><rect x="581" y="5" width="160" height="140" rx="8" /><text x="661" y="30">4 results</text><text x="661" y="80">outputs.tf</text></g>
  </svg>
  <figcaption>The usual reading order of a root module: settings, inputs, objects, results</figcaption>
</figure>

## When main.tf gets long

A hundred lines in `main.tf` is fine. Several hundred lines is not. Split **by concern**, not by block type, and keep the rule obvious so nobody has to search:

```
.
├── terraform.tf
├── providers.tf
├── variables.tf
├── outputs.tf
├── network.tf      # VPC, subnets, load balancers
├── storage.tf      # buckets and their permissions
└── compute.tf      # instances
```

A good test: given the name of a resource, a new colleague can tell which file holds it without grepping. If a configuration keeps growing past that point, the next step is not more files but more **state files** (separate root modules), a topic for the State and Modules sections.

Do not split by creation order: the order of blocks has no effect, so such a split would only mislead.

## What goes into Git

| Commit | Do not commit |
|---|---|
| all `.tf` and `.tf.json` files | `.terraform/` (downloaded providers and modules) |
| `.terraform.lock.hcl` | `terraform.tfstate` and `terraform.tfstate.*` backups |
| a `README.md` for inputs and outputs | saved plan files from `terraform plan -out` |
| a `.gitignore` with the right-hand column | `.tfvars` files that contain secrets |

A matching `.gitignore`:

```
.terraform/
*.tfstate
*.tfstate.*
*.tfplan
.terraform.tfstate.lock.info
```

State holds every attribute of every resource, secrets included, which is why it never goes into the repository. Where it goes instead is the topic of the Backends section.

> **Note:** a plan file also contains the values of sensitive variables. Treat it like state: keep it out of Git and out of public CI artifacts.

> **Key idea:** use one predictable home per kind of block (`terraform.tf`, `providers.tf`, `variables.tf`, `main.tf`, `outputs.tf`), split a long `main.tf` by concern, and commit the code and the lock file but never state, plans or `.terraform/`.
