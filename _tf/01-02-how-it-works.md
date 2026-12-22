---
title: "How it works"
order: 2
level: what-is-terraform
summary: "The moving parts: configuration, Terraform core, providers, state and the dependency graph, and how a plan is computed from them."
topics: ["core", "provider", "state", "graph"]
takeaways:
  - "Four parts take part: your configuration, Terraform core, provider plugins and the state."
  - "A reference like `random_pet.server.id` creates a dependency; the graph sets the order, and independent resources run in parallel."
  - "Block order and file layout do not matter; deletes run in reverse, dependents first."
  - "State is the table linking `aws_instance.web` to the real `i-0abc...`; without it Terraform cannot tell update from create."
  - "A plan is read config, read state, refresh, compare, emit; with drift the files win, so a plan can show more than your edit."
---

## The four parts

When you run `terraform plan` or `terraform apply`, four things take part.

| Part | What it is | Who writes it |
|---|---|---|
| **Configuration** | the `.tf` files in the working directory: the wanted state | you |
| **Terraform core** | the `terraform` binary: reads the files, builds the plan, orders the work | HashiCorp |
| **Providers** | plugin programs, one per platform, that call the real APIs | HashiCorp, the platform vendors or the community |
| **State** | a file that records which real objects belong to which resource in your configuration | Terraform, after each apply |

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="The configuration files and the state file are both read by Terraform core. Core talks to three provider plugins named aws, github and local. Each provider calls the API of its own platform. The core writes the new state back after an apply.">
    <defs><marker id="how-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H191V90H231" marker-end="url(#how-head)" />
    <path class="edge" d="M151 160H191V110H231" marker-end="url(#how-head)" />
    <path class="edge" d="M401 90H431V30H461" marker-end="url(#how-head)" />
    <path class="edge" d="M401 100H461" marker-end="url(#how-head)" />
    <path class="edge" d="M401 110H431V170H461" marker-end="url(#how-head)" />
    <path class="edge" d="M591 30H611V90H631" marker-end="url(#how-head)" />
    <path class="edge" d="M591 100H631" marker-end="url(#how-head)" />
    <path class="edge" d="M591 170H611V110H631" marker-end="url(#how-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="150" height="60" rx="8" /><text x="76" y="32">.tf files</text><text x="76" y="54">wanted</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="150" height="60" rx="8" /><text x="76" y="152">state</text><text x="76" y="174">known</text></g>
    <g class="node node--ok"><rect x="231" y="70" width="170" height="60" rx="8" /><text x="316" y="92">Terraform</text><text x="316" y="114">core</text></g>
    <g class="node node--call"><rect x="461" y="8" width="130" height="44" rx="8" /><text x="526" y="30">aws</text></g>
    <g class="node node--call"><rect x="461" y="78" width="130" height="44" rx="8" /><text x="526" y="100">github</text></g>
    <g class="node node--call"><rect x="461" y="148" width="130" height="44" rx="8" /><text x="526" y="170">local</text></g>
    <g class="node node--muted"><rect x="631" y="70" width="130" height="60" rx="8" /><text x="696" y="92">real</text><text x="696" y="114">platforms</text></g>
  </svg>
  <figcaption>Core never calls a cloud itself: it asks providers, and providers speak each platform's API</figcaption>
</figure>

Core and providers are separate programs. Each provider runs as its own process and core talks to it over a local RPC protocol. This is why a new cloud service can get Terraform support without a new Terraform release, and why `terraform init` has to download plugins before anything else can run. How providers are required, pinned and locked has its own section.

## Resources and the graph

You declare a **resource** with a block that has a type and a local name. Arguments inside it describe the object:

```hcl
resource "random_pet" "server" {
  length = 2
}

resource "local_file" "motd" {
  filename = "${path.module}/motd.txt"
  content  = "Welcome to ${random_pet.server.id}\n"
}
```

The second resource reads `random_pet.server.id`, an attribute of the first. That one reference creates a **dependency**: the pet name must exist before the file content can be known. Terraform collects every such reference into a **dependency graph**, and the graph decides the order:

- A resource runs after everything it refers to.
- Resources that do not depend on each other run in parallel (ten operations at a time by default).
- When you delete things, the order is reversed: dependents go first.

The order of blocks in your files, and which file holds them, does not matter. You never write "do A, then B". You write the references, and the order follows.

## From files to a plan

A plan is computed in the same few steps each time:

1. **Read the configuration** and build the graph of wanted resources.
2. **Read the state** to learn which real objects Terraform already manages.
3. **Refresh**: ask each provider for the current values of those real objects, since someone may have changed them outside Terraform.
4. **Compare** the wanted values with the refreshed ones, resource by resource.
5. **Emit the plan**: for each resource, create, update in place, replace or destroy.

Step 2 is why state exists. A configuration says `aws_instance.web`; the cloud only knows an instance called `i-0abc...`. The state is the table that links the two. Without it, Terraform could not tell "this instance is mine, update it" from "nobody made this yet, create it".

Some changes cannot be made on a live object: a provider documents that changing certain arguments needs a new object. Terraform then plans a **replacement**, destroying the old object and creating a new one (the `-/+` symbol you will see in the next module). Reading plans carefully matters for exactly this reason.

> **Note:** the state file is plain JSON on disk (`terraform.tfstate`) until you configure a remote backend. It can contain secrets in clear text. It is never committed to Git.

## Drift

**Drift** is the gap between what the state remembers and what really exists. If an engineer changes a setting by hand, the next refresh sees the new value, compares it with your files and plans to put it back. That is useful: the files win. It also means a plan shows more than your own edit, which is a good reason to read every plan before applying it.

> **Key idea:** core reads your files and the state, asks providers what really exists, and computes a plan from the difference; the references between resources form a graph that sets the order and the parallelism.
