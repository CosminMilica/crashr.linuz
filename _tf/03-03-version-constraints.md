---
title: "Version ranges"
order: 3
level: providers
summary: "The constraint operators, what ~> allows, how Terraform and provider versions are constrained and which bounds belong in roots and modules."
topics: ["version", "~>", "required_version", "constraints"]
takeaways:
  - "Commas in a constraint mean and: `\">= 3.5, < 4.0\"`; the same syntax covers providers, modules and `required_version`."
  - "`~> 3.6.0` lets only patches in; `~> 3.6` lets minor and patch in but not `4.0.0`."
  - "Root modules take a floor and a ceiling with `~>`; reusable modules take a floor only so callers choose when to upgrade."
  - "All constraints in the configuration apply together, and `init` fails if no version satisfies them all."
  - "Registry modules are not in the lock file, so pin third-party modules with `=` or a tight `~>`."
---

## One string, several conditions

A **version constraint** is a string made of one or more conditions separated by commas. Each condition is an operator and a version number. Terraform picks a version that satisfies **all** conditions:

```hcl
version = ">= 3.5, < 4.0"
```

The same syntax constrains three things: provider versions (`version` inside `required_providers`), module versions (the `version` argument of a registry module) and Terraform itself (`required_version` in the `terraform` block).

| Operator | Allows | Example | Matches |
|---|---|---|---|
| `=` or none | exactly this version | `"3.6.3"` | `3.6.3` only |
| `!=` | everything except this one | `"!= 3.6.0"` | any version but `3.6.0` |
| `>` `>=` | newer | `">= 3.5"` | `3.5.0`, `3.9.1`, `4.2.0` |
| `<` `<=` | older | `"< 4.0"` | `3.9.1`, not `4.0.0` |
| `~>` | the last number may grow, nothing before it | `"~> 3.6.0"` | `3.6.0`, `3.6.9`, not `3.7.0` |

The `=` form cannot be combined with other conditions.

## The pessimistic operator

`~>` ("pessimistic", sometimes "squiggly arrow") is the one you will use most. It lets **only the rightmost component you wrote** move up:

| Constraint | Same as | Lets in | Keeps out |
|---|---|---|---|
| `~> 3.6.0` | `>= 3.6.0, < 3.7.0` | patch releases | `3.7.0` and above |
| `~> 3.6` | `>= 3.6, < 4.0` | minor and patch releases | `4.0.0` |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="A number line of provider versions 3.4.0, 3.5.1, 3.6.0, 3.6.3, 3.9.1 and 4.0.0. Four bars show which versions each constraint accepts. The constraint greater than or equal to 3.5 accepts everything from 3.5.1 onward. The constraint greater than or equal to 3.5 and less than 4.0 stops before 4.0.0. The constraint tilde-arrow 3.6 starts at 3.6.0 and stops before 4.0.0. The constraint tilde-arrow 3.6.0 starts at 3.6.0 and stops before 3.7.0.">
    <path class="edge" d="M210 42V240" />
    <path class="edge" d="M310 42V240" />
    <path class="edge" d="M410 42V240" />
    <path class="edge" d="M510 42V240" />
    <path class="edge" d="M610 42V240" />
    <path class="edge" d="M710 42V240" />
    <text class="edge-label" x="210" y="24">3.4.0</text>
    <text class="edge-label" x="310" y="24">3.5.1</text>
    <text class="edge-label" x="410" y="24">3.6.0</text>
    <text class="edge-label" x="510" y="24">3.6.3</text>
    <text class="edge-label" x="610" y="24">3.9.1</text>
    <text class="edge-label" x="710" y="24">4.0.0</text>
    <g class="node node--muted"><text x="95" y="82">&gt;= 3.5</text></g>
    <g class="node node--proc"><text x="95" y="128">&gt;= 3.5, &lt; 4.0</text></g>
    <g class="node node--ok"><text x="95" y="174">~&gt; 3.6</text></g>
    <g class="node node--call"><text x="95" y="220">~&gt; 3.6.0</text></g>
    <g class="node node--muted"><rect x="310" y="64" width="440" height="36" rx="8" /></g>
    <g class="node node--proc"><rect x="310" y="110" width="360" height="36" rx="8" /></g>
    <g class="node node--ok"><rect x="410" y="156" width="260" height="36" rx="8" /></g>
    <g class="node node--call"><rect x="410" y="202" width="150" height="36" rx="8" /></g>
  </svg>
  <figcaption>Each bar is the set of versions a constraint accepts; <code>~&gt;</code> always has a ceiling</figcaption>
</figure>

## Pick the bound by what you are writing

The right constraint depends on who uses the code.

| You are writing | Constrain | Why |
|---|---|---|
| A **root module** (you run `apply` in it) | `~>` : floor and ceiling | a surprise major version never arrives during a routine `init` |
| A **reusable module** | a floor only: `>= 3.5` | callers decide when to upgrade; a ceiling would force every caller to move at once |

If a module is known to break on a newer release, document it rather than cap it. The root module owns the ceiling.

A root module that follows this rule:

```hcl
terraform {
  required_version = ">= 1.6"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}
```

## Terraform's own version

`required_version` constrains the Terraform CLI. If a teammate or a CI job runs an older binary, Terraform stops before doing anything. Set it to the oldest version that has the features you use, and move it up when you start to use something newer.

> **Note:** All constraints in the whole configuration apply together. If the root module says `~> 3.6` and a child module says `>= 3.5`, Terraform picks one provider version that satisfies both, and `init` shows the merged constraint, for example `>= 3.5.0, ~> 3.6`. When no version satisfies them all, `init` stops with an error.

## Pre-releases

A version with a suffix, such as `3.7.0-rc1`, is a **pre-release**. The operators `>`, `>=`, `<`, `<=` and `~>` never select a pre-release. To use one you must name it exactly: `version = "3.7.0-rc1"`.

## Modules, not locked

The same syntax works for registry modules, but modules are not recorded in a lock file. Without an exact version, every `init` may take a newer module release. Use `=` (or a tight `~>`) for third-party modules and move the version deliberately.

> **Key idea:** A constraint is a range, not a choice: use `~>` in root modules for a floor and a ceiling, use a floor only in reusable modules, and let the lock file make the actual choice.
