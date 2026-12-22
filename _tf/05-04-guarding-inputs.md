---
title: "Guarding inputs"
order: 4
level: values
summary: "Validation rules that reject bad values early, and the variable flags sensitive, ephemeral, const and deprecated."
topics: ["validation", "sensitive", "ephemeral", "const"]
takeaways:
  - "A `type` checks the shape; a `validation` block with `condition` and `error_message` checks the content, before any change."
  - "Write error messages as full sentences that tell the caller what to do and show the offending value."
  - "`sensitive = true` only hides the value on screen; it still lands in the state."
  - "`ephemeral = true` keeps a value out of state and plan files, so it can feed only other ephemeral things."
  - "`const = true` lets a variable be used in a module `source`; `deprecated = \"message\"` warns callers when you rename an input."
---

## Fail early, fail clearly

A type says "this is a number". It does not say "this is a usable port". A **validation** block adds a rule of your own. Terraform checks it while planning, before it touches anything, and stops with your message if the rule fails.

```hcl
variable "environment" {
  type        = string
  description = "Deployment environment."
  default     = "dev"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be dev, staging or prod."
  }
}

variable "port" {
  type    = number
  default = 8080

  validation {
    condition     = var.port >= 1024 && var.port <= 65535
    error_message = "port must be between 1024 and 65535, got ${var.port}."
  }
}
```

Each block has two required parts: `condition`, an expression that must be `true`, and `error_message`, a string. You can write several `validation` blocks in one variable.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 154" role="img" aria-label="An input value is converted to the variable's type. If conversion fails, Terraform stops with a type error. Otherwise each validation condition is evaluated. If any is false, Terraform stops with your error message. If all are true, planning continues.">
    <defs><marker id="gi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="130" height="36" rx="6" /><text x="65" y="38">input value</text></g>
    <g class="node node--proc"><rect x="180" y="20" width="160" height="36" rx="6" /><text x="260" y="38">type conversion</text></g>
    <g class="node node--proc"><rect x="390" y="20" width="160" height="36" rx="6" /><text x="470" y="38">validation rules</text></g>
    <g class="node node--ok"><rect x="600" y="20" width="140" height="36" rx="6" /><text x="670" y="38">plan goes on</text></g>
    <g class="node node--call"><rect x="180" y="104" width="160" height="36" rx="6" /><text x="260" y="122">type error</text></g>
    <g class="node node--call"><rect x="390" y="104" width="160" height="36" rx="6" /><text x="470" y="122">your message</text></g>
    <path class="edge" d="M130 38H180" marker-end="url(#gi-head)" />
    <path class="edge" d="M340 38H390" marker-end="url(#gi-head)" />
    <path class="edge" d="M550 38H600" marker-end="url(#gi-head)" />
    <path class="edge" d="M260 56V104" marker-end="url(#gi-head)" />
    <path class="edge" d="M470 56V104" marker-end="url(#gi-head)" />
    <text class="edge-label" x="575" y="14">true</text>
    <text class="edge-label" x="292" y="84">fails</text>
    <text class="edge-label" x="502" y="84">false</text>
  </svg>
  <figcaption>The type is checked first, then every validation rule; the first failing stage ends the run</figcaption>
</figure>

With `-var environment=qa -var port=80`, Terraform reports both failing variables in one run:

```
Error: Invalid value for variable

  on main.tf line 8:
   8: variable "environment" {
    ├────────────────
    │ var.environment is "qa"

environment must be dev, staging or prod.

Error: Invalid value for variable

  on main.tf line 19:
  19: variable "port" {
    ├────────────────
    │ var.port is 80

port must be between 1024 and 65535, got 80.
```

Write messages that tell the caller what to do (a full sentence, and the offending value if you can). The same `condition` and `error_message` pair also exists for resources, data sources and outputs; the Testing & validation section covers those.

## Keeping secrets out of the output

`sensitive = true` makes Terraform print `(sensitive value)` instead of the value in plan and apply output, and treats any expression built from it as sensitive too. That is only about display. The value still goes into the state file. Handling secrets properly (and why this flag is not enough) is the job of the Secrets & sensitive data section.

```hcl
variable "admin_token" {
  type      = string
  default   = "s3cr3t"
  sensitive = true
}
```

## Other flags, in one line each

| Argument | Effect | Since |
|---|---|---|
| `ephemeral = true` | the value is available during the run but is never written to the state or the plan file; it can only feed other ephemeral things (write-only arguments, provider configuration, ephemeral resources and outputs) | Terraform 1.10 |
| `const = true` | the value must be known when the configuration is loaded, so it can be used in a module's `source` and `version` | — |
| `deprecated = "message"` | callers who set the variable see your message; use it when renaming an input | Terraform 1.15 |

A typical rename keeps both variables for a while:

```hcl
variable "old_input" {
  type       = string
  default    = null
  deprecated = "Use new_input instead."
}

variable "new_input" {
  type    = list(string)
  default = []
}
```

> **Note:** `deprecated` works the same on `output` blocks in child modules. Only people who call the module see the warning, not the module itself.

## Which tool for which problem

| Problem | Use |
|---|---|
| the value has the wrong shape | `type` |
| the shape is right but the content is not allowed | `validation` |
| the value must not appear in logs | `sensitive` |
| the value must not be stored at all | `ephemeral` |
| the variable is going away | `deprecated` |

> **Key idea:** a type checks the shape and a `validation` block checks the content, both before any change happens; `sensitive` only hides a value from the screen, while `ephemeral` keeps it out of the state and plan files.
