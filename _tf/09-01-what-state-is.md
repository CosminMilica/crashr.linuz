---
title: "What state is"
order: 1
level: state
summary: "Why Terraform keeps a state file: the map from addresses to real objects, dependency metadata and a cache, what the JSON contains and the rules for handling it."
topics: ["state", "terraform.tfstate", "serial", "lineage"]
takeaways:
  - "State maps each resource address to a real object ID, and also holds dependency metadata and cached attributes."
  - "One remote object belongs to exactly one address; importing it twice makes plans ambiguous and can destroy it."
  - "`serial` goes up with every snapshot; `lineage` names one history and never changes."
  - "State holds every value in plain text; `(sensitive value)` only masks the CLI display."
  - "Never hand-edit the JSON or commit `*.tfstate`; use `state` commands and `show -json` instead."
---

## A map between two worlds

Your configuration names things: `random_pet.server`, `aws_instance.web`. The provider's API knows other names: a pet name, an instance ID like `i-0abc...`. Something has to remember which is which, or the next run could not tell "update the thing I made last week" from "make a new one".

That memory is the **state**. When Terraform creates an object, it writes the object's identity next to the **address** of the resource instance that declared it. Every later plan starts from that record.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Three worlds around a plan step. The configuration says what you want and feeds the plan. The state says what Terraform recorded and is read by the plan. The real world holds the actual objects: Terraform refreshes the state from it, and apply changes it. Apply also writes the new result back to the state.">
    <defs><marker id="st1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 30H291" marker-end="url(#st1-head)" />
    <path class="edge" d="M451 30H581" marker-end="url(#st1-head)" />
    <path class="edge" d="M341 130V52" marker-end="url(#st1-head)" />
    <path class="edge" d="M402 52V130" marker-end="url(#st1-head)" />
    <path class="edge" d="M661 52V160H452" marker-end="url(#st1-head)" />
    <text class="edge-label" x="226" y="20">wanted</text>
    <text class="edge-label" x="516" y="20">apply</text>
    <text class="edge-label" x="316" y="96">read</text>
    <text class="edge-label" x="430" y="96">save</text>
    <text class="edge-label" x="560" y="150">refresh</text>
    <g class="node node--muted"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">configuration</text></g>
    <g class="node node--proc"><rect x="291" y="10" width="160" height="40" rx="8" /><text x="371" y="30">plan</text></g>
    <g class="node node--call"><rect x="581" y="10" width="160" height="40" rx="8" /><text x="661" y="30">real world</text></g>
    <g class="node node--ok"><rect x="291" y="130" width="160" height="60" rx="8" /><text x="371" y="160">state</text></g>
  </svg>
  <figcaption>The plan compares three things: what you wrote, what Terraform recorded, and (after a refresh) what exists</figcaption>
</figure>

The state does three jobs.

| Job | What it holds | Why it cannot be skipped |
|---|---|---|
| **Mapping** | resource instance address to remote object ID | tags are not a substitute: many resource types and some clouds have no tags, and early prototypes without state ran into exactly that |
| **Metadata** | the dependencies of each object, which provider configuration created it | when you delete a block from the code, the order of destruction can no longer be read from the code; the state remembers it |
| **Cache** | the last known attribute values of every object | a plan needs current values; asking the API for thousands of objects is slow and rate limited |

By default every plan and apply first **refreshes**: it asks the providers for the current attributes of each object in the state and updates the record. On a very large estate that is too slow, and teams run with `-refresh=false` (or narrow the run with `-target`), which means the cached values are trusted as the truth. The CLI workflow section covers those flags; the point here is that the cache is the one part of state that is optional in principle and mandatory in practice.

> **Note:** Terraform expects a **one-to-one** mapping: one remote object belongs to exactly one resource instance. It guarantees this when it creates things itself. If you bind an object to two addresses (by importing it twice, say), plans become ambiguous and one of the two can destroy the other's object.

## Look inside the file

The state is a JSON document. This is the whole file after applying a configuration with one `random_pet` and an output (trimmed):

```
$ cat terraform.tfstate
{
  "version": 4,
  "serial": 1,
  "lineage": "4a74fcc4-519c-0a40-9999-fc02a2d55c8a",
  "outputs": {
    "name": { "value": "valid-doberman", "type": "string" }
  },
  "resources": [
    {
      "mode": "managed",
      "type": "random_pet",
      "name": "server",
      "provider": "provider[\"registry.terraform.io/hashicorp/random\"]",
      "instances": [
        {
          "schema_version": 0,
          "attributes": {
            "id": "valid-doberman",
            "length": 2,
            "separator": "-"
          },
          "sensitive_attributes": []
        }
      ]
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `version` | the format of the file; newer Terraform versions read older formats |
| `serial` | a counter that goes up each time a new snapshot is written |
| `lineage` | a random ID created with the first snapshot; it names one history of one state and never changes |
| `outputs` | the root module's output values |
| `resources` | one entry per resource block; `instances` holds one object per `count` index or `for_each` key |
| `provider` | which provider (and, with aliases, which configuration) manages the resource |

Serial and lineage are how Terraform tells "an older copy of the same state" from "a different state altogether". The Recovery module uses them.

## Where the file lives

With no backend block, state is the file `terraform.tfstate` in the working directory, and the previous snapshot is kept as `terraform.tfstate.backup`. That needs no setup and is fine for learning. It breaks down in a team: only one person has the file, and losing it means losing the map to everything you built. A **backend** stores the state somewhere shared and lockable; the Backends section covers them.

## Rules for handling state

- **Do not edit the JSON by hand.** The format can change between versions. Use the `state` commands (next modules) which keep the file valid and write a backup.
- **Treat it as a secret.** State holds every attribute value of every resource in plain text, including passwords, keys and tokens. The `(sensitive value)` masking exists only in the CLI display; it does not touch the file:

```
$ grep '"result"' terraform.tfstate
            "result": "B>9+PQI2}b?g+(Q{",
$ terraform state show random_password.db | grep result
    result      = (sensitive value)
```

- **Do not commit it to Git** or put it on any storage without locking and access control. Add `*.tfstate`, `*.tfstate.*` and `.terraform/` to `.gitignore`.
- **Machine consumers use the JSON commands**, not the raw file: `terraform show -json` prints the whole latest state in a documented format, and `terraform output -json` prints the outputs. In automation, run them right after a successful apply and keep the result as a build artifact.

The Sensitive data section covers how to keep secrets out of state where you can and how to protect it where you cannot.

> **Key idea:** State is Terraform's record of which real object belongs to which address, plus dependency metadata and a cache of attributes; it is plain-text JSON that you read and change only through Terraform, and you guard it like a secret.
