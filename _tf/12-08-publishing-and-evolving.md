---
title: "Publish & evolve"
order: 8
level: modules
summary: "How modules are distributed (registries and the registry protocol), how to version them, and how to change a published module without breaking its users."
topics: ["registry", "semver", "moved", "deprecated"]
takeaways:
  - "Distribute by registry or Git tags; a registry release is a semver tag on a repo named `terraform-<PROVIDER>-<NAME>`."
  - "Inputs, outputs and resource addresses are the public interface: removing an input or adding a required one is a major bump."
  - "Renaming a resource inside a module without `moved` is a destroy and create for every user."
  - "Keep every `moved` block while anyone may upgrade from old releases, and chain them for double moves."
  - "Deprecate with the `deprecated` argument and a minor release before removing it in the next major."
---

## Ways to distribute

Once a module is useful to more than one repository, you must decide how others get it.

| Way | Versioning | Good for |
|---|---|---|
| public registry | releases, semver constraints | open-source modules |
| private registry | releases, semver constraints | company modules, one place to browse them |
| Git repository | tags and hashes in `ref` | the simplest start; no extra service |
| archive in a bucket or on a web server | the file name | environments that only have object storage |

The registry is the native route. It gives a module a version list that Terraform can search with a constraint, documentation generated from the standard layout, and a place to find it. Publishing to the public registry needs a public repository, named `terraform-<PROVIDER>-<NAME>` (for example `terraform-aws-network`), with the standard module layout at its root. A release is a Git tag that is a semantic version, such as `v1.4.0`. A private registry (a feature of HCP Terraform and Terraform Enterprise, or a service you run yourself) works the same way for modules you keep inside the company.

Whatever the route, keep the standard module layout: a module published as Git today can move into a registry later without changes.

## What a registry does when you run init

A registry is a web service that speaks a small protocol. When `init` meets `source = "example-corp/net/aws"` with a version constraint, it does this:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 132" role="img" aria-label="Four steps of module installation from a registry. Step 1: Terraform asks the host for its service discovery document and learns the modules base URL. Step 2: it requests the list of versions of the module. Step 3: it picks the newest version that matches the constraint and requests its download address. Step 4: the registry answers 204 with an X-Terraform-Get header, and Terraform downloads the code from that address.">
    <defs><marker id="pb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H191" marker-end="url(#pb-head)" />
    <path class="edge" d="M361 30H381" marker-end="url(#pb-head)" />
    <path class="edge" d="M551 30H571" marker-end="url(#pb-head)" />
    <g class="node node--proc"><rect x="1" y="5" width="170" height="50" rx="8" /><text x="86" y="30">1 discovery</text></g>
    <g class="node node--proc"><rect x="191" y="5" width="170" height="50" rx="8" /><text x="276" y="30">2 list versions</text></g>
    <g class="node node--call"><rect x="381" y="5" width="170" height="50" rx="8" /><text x="466" y="30">3 pick, download</text></g>
    <g class="node node--ok"><rect x="571" y="5" width="170" height="50" rx="8" /><text x="656" y="30">4 fetch the code</text></g>
    <text class="edge-label" x="86" y="80">modules.v1 URL</text>
    <text class="edge-label" x="276" y="80">…/versions</text>
    <text class="edge-label" x="466" y="80">…/1.4.0/download</text>
    <text class="edge-label" x="656" y="80">X-Terraform-Get</text>
    <text class="edge-label" x="370" y="115">the registry only points at the code; it can live anywhere</text>
  </svg>
  <figcaption>The registry returns metadata and a location, never the module's files themselves</figcaption>
</figure>

| Step | Request | Answer |
|---|---|---|
| 1 | the host's service discovery document | JSON with the key `modules.v1`, whose value is the base URL |
| 2 | `GET :namespace/:name/:system/versions` | JSON list of versions; `404` if the module does not exist |
| 3 | `GET :namespace/:name/:system/:version/download` | `204 No Content` and a header `X-Terraform-Get` |
| 4 | the location from that header | the module code, as any other source type (a Git URL, an archive...) |

Step 3 explains why a registry module can come from GitHub tarballs, a bucket or an internal server: the header may hold any source address Terraform understands, except another registry address. Versions are expected to follow semver, with the module's inputs, outputs and behavior as its public API. You only need to implement this protocol yourself if you want a registry under your own hostname.

## What counts as a breaking change

Under semver, the module's interface is its variables, outputs and the real objects it manages. Decide the next version number by what callers will notice:

| Change | Caller sees | Bump |
|---|---|---|
| new optional input with a default, new output | nothing | minor |
| bug fix, internal rename done with a `moved` block | nothing | patch |
| remove or rename an input or output | an error | major |
| new required input | an error | major |
| change a default in a way that changes real infrastructure | a plan with replaces or edits | major |
| rename or restructure resources **without** `moved` | destroy and create | major (avoid) |
| raise the minimum Terraform or provider version | init may fail | minor or major, say so in the notes |

The expensive ones are the silent ones: a rename of a resource inside the module looks harmless in code review but is a destroy and create for every user.

## Rename safely with `moved`

Rename the resource, and record the old address in the module:

```hcl
resource "random_pet" "main" {
  length = var.words
  prefix = var.name
}

moved {
  from = random_pet.id
  to   = random_pet.main
}
```

Callers who upgrade see a move and no replacement:

```
  # module.greeter.random_pet.id has moved to module.greeter.random_pet.main
    resource "random_pet" "main" {
        id        = "web-subtle-jackal"
        # (3 unchanged attributes hidden)
    }

Plan: 0 to add, 0 to change, 0 to destroy.
```

Without the block, the same upgrade planned `1 to add, 0 to change, 1 to destroy`. `moved` blocks run inside the module they are written in, relative to the module instance, so they work for every caller whatever it called the module.

Keep every `moved` block for as long as anyone may upgrade from an older release. Deleting one breaks those upgrades: the old address no longer maps to anything, and their plan destroys the object. When an object moves twice, **chain** the blocks (`a` to `b`, then `b` to `c`) so that users on either version land on the newest address. The Refactoring section covers `moved` blocks in general, including how to split one module in two with a shim.

## Warn before you remove

Terraform 1.15 added a way to deprecate an input or an output. The caller then sees your message when it sets the variable or reads the output, instead of a surprise error in the next major version:

```hcl
variable "legacy_name" {
  type       = string
  default    = null
  deprecated = "Use name instead."
}

output "old_id" {
  value      = random_pet.main.id
  deprecated = "Use id instead."
}
```

The `deprecated` argument on an output is allowed only in a child module. A caller who cannot act on warnings from a module nested inside a library can set `ignore_nested_deprecations = true` on the `module` block to silence them for that call and everything below it.

A sensible release routine for a shared module:

1. Add the new input or output, deprecate the old one, release a minor version.
2. Leave `moved` blocks for any renames.
3. Remove the deprecated item and release a major version, with upgrade notes.

> **Key idea:** Publish through a registry or Git tags, treat variables, outputs and resource addresses as the public interface under semver, rename with `moved` blocks that you never delete, and deprecate before you remove.
