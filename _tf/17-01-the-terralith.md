---
title: "The terralith"
order: 1
level: terragrunt
summary: "What goes wrong when one Terraform root module and one state file grow without limit, and the three gaps in plain Terraform that a wrapper tool fills."
topics: ["terralith", "blast radius", "state", "DRY"]
takeaways:
  - "A terralith is one root and one state for everything, so every change has the whole estate as its blast radius."
  - "Symptoms: slow plans, walls of unrelated diff, one lock for everyone, and no way to grant narrow access."
  - "Splitting leaves three gaps: repeated boilerplate, hand-made ordering, and running many directories."
  - "A Terraform `backend` block takes literals only, so 30 directories mean 30 hand-edited blocks."
  - "Terragrunt closes the gaps with shared config, `dependency` blocks and `terragrunt run --all`."
---

## One root, one state, one big plan

Every Terraform or OpenTofu run works on one **root module** and one **state**. That is a good default: a small project has a single directory, a single state and a plan you can read in a minute.

Then the project grows. A VPC is added, then a database, a queue, a cluster, the app, and a second environment copied from the first. If everything stays in one root module, you get a **terralith**: a Terraform monolith, one huge configuration with one huge state. It is not a mistake you make on day one; it is what happens when each step is the easiest one.

Symptoms you will recognise:

| Symptom | Why it happens |
|---|---|
| `plan` takes minutes | every resource in the state is refreshed on every run, even those you did not touch |
| the plan is a wall of text | your small tag change sits among hundreds of unrelated lines, so people stop reading it |
| fear of `apply` | one typo can touch the database, the network and the app in the same run |
| one lock for everyone | only one person or pipeline can change anything at a time, because the state is locked as a whole |
| noise from outside | changes made by hand in the console, or a timestamp attribute, show up in every plan |
| no safe way to give access | whoever may run `apply` may change all of it |

The word for the common root of these is **blast radius**: how much can a single change break. In a terralith the blast radius is the whole estate.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 234" role="img" aria-label="Left: one big box labelled one state holds network, database and app, so every apply can touch everything. Right: three small boxes, network, database and app, each with its own state, so an apply touches one of them.">
    <g class="node node--call"><rect x="1" y="20" width="270" height="190" rx="10" /><text x="136" y="44">terralith: one state</text></g>
    <g class="node node--muted"><rect x="31" y="70" width="210" height="34" rx="6" /><text x="136" y="87">network</text></g>
    <g class="node node--muted"><rect x="31" y="116" width="210" height="34" rx="6" /><text x="136" y="133">database</text></g>
    <g class="node node--muted"><rect x="31" y="162" width="210" height="34" rx="6" /><text x="136" y="179">app</text></g>
    <g class="node node--ok"><rect x="410" y="20" width="270" height="52" rx="8" /><text x="545" y="39">network: own state</text></g>
    <g class="node node--ok"><rect x="410" y="90" width="270" height="52" rx="8" /><text x="545" y="109">database: own state</text></g>
    <g class="node node--ok"><rect x="410" y="160" width="270" height="52" rx="8" /><text x="545" y="179">app: own state</text></g>
    <text class="edge-label" x="345" y="105">split</text>
    <path class="edge" d="M290 115H400" marker-end="url(#tl-head)" />
    <defs><marker id="tl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
  </svg>
  <figcaption>Splitting one state into several shrinks what a single run can reach</figcaption>
</figure>

## The cure, and its price

The cure is to cut the estate into **small, independent pieces**, each with its own state, so a run touches only what you meant to change. Plain Terraform supports that: you make one directory per piece, each a root module with its own backend. What it does not give you is help with the consequences. Three gaps appear at once.

### Gap 1: repeated boilerplate

Each root module needs a `terraform` block with a backend and the provider settings. The pieces differ only in a few values, but you copy the block into each of them. Worse, a backend block cannot be built from variables or locals in Terraform: the values must be literals. This is not allowed:

```hcl
variable "env" {
  type = string
}

terraform {
  backend "local" {
    path = "states/${var.env}/terraform.tfstate"
  }
}
```

(OpenTofu relaxed this: since 1.8 it accepts values that are known when the configuration is loaded, such as `-var` values. Terraform still wants literals.) So with 30 directories you edit 30 backend blocks by hand, and one typo in a state key points two pieces at the same state.

### Gap 2: wiring pieces together

Piece B needs an output of piece A, for example the subnet IDs. In plain Terraform that means a `terraform_remote_state` data source or a data lookup in B, and a human who remembers that A must be applied first. Nothing records the order.

### Gap 3: running many pieces

To update ten pieces you `cd` into ten directories and run the same commands, in the right order, by hand or with a shell script that you now maintain. Plans for an environment, "apply everything in dev", or "destroy it all in reverse order" all need that script.

## Where Terragrunt comes in

**Terragrunt** is a small program that sits in front of Terraform or OpenTofu and closes those three gaps:

| Gap | What Terragrunt gives you |
|---|---|
| repeated boilerplate | shared configuration in one place, included by every piece; backend and provider files generated for you |
| wiring | a `dependency` block that reads another piece's outputs and tells Terragrunt the order |
| running many pieces | `terragrunt run --all` runs one command across a tree of pieces, in dependency order, in parallel where it can |

It does not replace Terraform. It does not talk to your cloud and it has no language for resources. It runs `tofu` or `terraform` for you, again and again, with the right files in place. The next module shows how.

> **Note:** Terragrunt is a fix for scale, not a requirement. One small project with one state does not need it. The last module of this section helps you decide.

> **Key idea:** A terralith puts everything in one state, so every run has the whole estate as its blast radius. Splitting it is right, but plain Terraform leaves you with copied boilerplate, hand-made ordering and scripts to run many directories; Terragrunt automates exactly those three things.
