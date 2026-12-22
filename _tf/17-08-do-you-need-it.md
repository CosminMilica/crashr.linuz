---
title: "Do you need it?"
order: 8
level: terragrunt
summary: "An honest decision guide: what Terragrunt costs, which problems it solves, the alternatives, and how to read old tutorials against the current CLI."
topics: ["trade-offs", "alternatives", "run --all", "root.hcl"]
takeaways:
  - "Terragrunt pays off with repeated backends, one module across many targets, cross-unit ordering and huge states."
  - "For one root module, one environment, or environments differing by a few variables, plain Terraform with `.tfvars` is better."
  - "Costs: another file format, indirection, generated files not in Git, version coupling and a scratch copy per unit."
  - "`terragrunt render` prints the final merged configuration when the indirection gets confusing."
  - "Old forms like `run-all` and `--terragrunt-` flags are now `run --all` and `TG_` variables."
---

## Growth stages

Teams rarely start with Terragrunt. They arrive at it in steps, and the right tool depends on the step.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 194" role="img" aria-label="Three growth stages. Stage 1: one root module, one state: use plain Terraform. Stage 2: a few roots with copied boilerplate: use scripts or workspaces and accept some repetition. Stage 3: dozens of units, several environments, dependencies between them: Terragrunt pays off.">
    <defs><marker id="dn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="170" height="130" rx="10" /><text x="86" y="56">1: one root</text><text x="86" y="92">one state</text><text x="86" y="120">plain tools</text></g>
    <g class="node node--call"><rect x="287" y="30" width="170" height="130" rx="10" /><text x="372" y="56">2: few roots</text><text x="372" y="92">some copying</text><text x="372" y="120">decide</text></g>
    <g class="node node--ok"><rect x="573" y="30" width="170" height="130" rx="10" /><text x="658" y="56">3: many units</text><text x="658" y="92">envs + wiring</text><text x="658" y="120">Terragrunt</text></g>
    <path class="edge" d="M172 95H285" marker-end="url(#dn-head)" />
    <path class="edge" d="M458 95H571" marker-end="url(#dn-head)" />
    <text class="edge-label" x="229" y="84">grows</text>
    <text class="edge-label" x="515" y="84">grows</text>
  </svg>
  <figcaption>Move to Terragrunt when the pain of stage 3 is real, not before</figcaption>
</figure>

## When it helps

| Signal | Why Terragrunt fits |
|---|---|
| the same backend and provider block in many directories | one `root.hcl` and `generate` |
| the same module deployed to several environments, accounts or regions | one module, one small unit per target |
| pieces that need each other's outputs and an apply order | `dependency` blocks and `run --all` |
| plans are slow and risky because the state is huge | many small states, each run limited to a directory |
| you want a new unit to come with the right state path by default | `path_relative_to_include()` and templates |
| CI should plan only what changed | units are the natural "changed thing" |

## When it does not

| Signal | Better choice |
|---|---|
| one root module, one environment | plain Terraform or OpenTofu |
| environments differ only in a handful of variables | one root module with `.tfvars` files per environment |
| you need a managed service with run history, policies and a UI | a platform, for example HCP Terraform, or an open-source or commercial tool from the automation section |
| nobody on the team wants to learn a second layer | reduce the number of states by design instead |

The costs are real:

- **Another tool and another file format.** `terragrunt.hcl` looks like Terraform but is not; function names and block rules differ.
- **Indirection.** To know what runs you may read a unit, the root file and a module. `terragrunt render` prints the final merged configuration, which helps.
- **Generated files** that are not in Git. New people look for `backend.tf` and cannot find it.
- **Version coupling.** Terragrunt, OpenTofu or Terraform and the providers each move; pinning them (previous module) is not optional.
- **A scratch copy** of every module in every unit, which costs disk and time unless you configure caching (the Catalog, caching & operations section).

Alternatives that attack the same problems: Terraform workspaces (several states of one configuration, limited because all share one backend and code), directory-per-environment plus a Makefile or CI matrix, and Terraform's own Stacks feature in HCP Terraform. Terragrunt is the open-source option that runs anywhere, on your laptop or in any CI; the others trade some flexibility for being built in or hosted.

## Reading older material

Terragrunt has existed for years and a new command line was introduced for the 1.x line. Tutorials written earlier still circulate, so know the old forms:

| Old (you may still meet it) | Current |
|---|---|
| `terragrunt run-all plan` | `terragrunt run --all plan` |
| a root file named `terragrunt.hcl` that units include | `root.hcl` at the top, so only unit files are named `terragrunt.hcl` |
| `--terragrunt-` prefixed flags and `TERRAGRUNT_` variables | plain flags and `TG_` variables |
| `terragrunt graph` | `terragrunt run --graph` or the `dag` commands |

Terragrunt documents each change with a migration page and supports a **strict mode** that turns deprecated behaviour into errors, so a repository can be moved forward step by step (the Catalog, caching & operations section).

## Where the course goes next

You now have the whole picture in miniature: units, a module, a shared root file, dependencies and `run --all`. The following sections take each part in turn, then rebuild a terralith into a live repository step by step.

> **Key idea:** Terragrunt pays for itself when many small states, repeated configuration and cross-unit ordering make plain Terraform awkward. For one root module it is overhead; adopt it when the three gaps of the terralith hurt, and pin your tool versions when you do.
