---
title: "Outputs"
order: 7
level: values
summary: "The output block: what it is for, reading outputs from the CLI and from a parent module, sensitive outputs, preconditions and depends_on."
topics: ["output", "terraform output", "sensitive", "precondition"]
takeaways:
  - "An output is a module's return value, and the only way a child module's values leave it, as `module.NAME.output`."
  - "`terraform output -raw name` prints a bare string for shell use; `-json` is for scripts."
  - "Terraform refuses a root output derived from sensitive values unless it is marked `sensitive = true`."
  - "`sensitive` hides values on screen only; `-raw` and `-json` print the real value, and the state keeps it in plain text."
  - "A `precondition` in an output guards what you promise callers; add `depends_on` only with a comment saying why."
---

## The return value

An `output` block exposes a value from a module. It has four readers:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 224" role="img" aria-label="An output block has four readers: the terraform output command in a terminal, a parent module through module dot child dot name, another configuration through the terraform_remote_state data source, and an automation tool reading terraform output with the json flag.">
    <defs><marker id="out-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="92" width="150" height="36" rx="6" /><text x="75" y="110">output block</text></g>
    <g class="node node--proc"><rect x="300" y="4" width="390" height="36" rx="6" /><text x="495" y="22">terraform output (a person)</text></g>
    <g class="node node--proc"><rect x="300" y="64" width="390" height="36" rx="6" /><text x="495" y="82">module.name.output (parent)</text></g>
    <g class="node node--proc"><rect x="300" y="124" width="390" height="36" rx="6" /><text x="495" y="142">terraform_remote_state (other)</text></g>
    <g class="node node--muted"><rect x="300" y="184" width="390" height="36" rx="6" /><text x="495" y="202">terraform output -json (tools)</text></g>
    <path class="edge" d="M150 110H225V22H300" marker-end="url(#out-head)" />
    <path class="edge" d="M150 110H225V82H300" marker-end="url(#out-head)" />
    <path class="edge" d="M150 110H225V142H300" marker-end="url(#out-head)" />
    <path class="edge" d="M150 110H225V202H300" marker-end="url(#out-head)" />
  </svg>
  <figcaption>One output block, four ways to read it</figcaption>
</figure>

| Reader | How | Which outputs |
|---|---|---|
| a person | `terraform output`, and the list printed after `apply` | root module outputs |
| a parent module | `module.<name>.<output>` | the child's outputs |
| another configuration | `terraform_remote_state` data source (Backends & remote state section) | root outputs saved in state |
| an automation tool | `terraform output -json` | root module outputs |

Outputs are also the **only way** a child module's values can leave it. A resource inside a module is not visible to its parent unless the module outputs it.

## Defining an output

```hcl
output "name" {
  description = "Generated name."
  value       = random_pet.name.id
}

output "settings" {
  value = local.settings
}
```

`value` is required and can be any expression. `description` is for people who use the module, and it is worth writing for every output of a module you share. Optionally, `type` constrains the value in the same way as for variables.

After `apply`, the root module outputs are printed, and you can read them again at any time from the state, without a new plan:

```
$ terraform output
name = "dev-glowing-opossum"
settings = {
  "port" = 8080
  "replicas" = 1
}
token = <sensitive>

$ terraform output -raw name
dev-glowing-opossum

$ terraform output -json settings
{"port":8080,"replicas":1}
```

| Command | Gives you | Use it for |
|---|---|---|
| `terraform output` | all outputs, human format | looking |
| `terraform output name` | one output, strings in quotes | looking |
| `terraform output -raw name` | the bare string, no quotes or newline | shell: `ssh $(terraform output -raw ip)` |
| `terraform output -json [name]` | JSON | scripts, `jq`, other tools |

## Outputs of a child module

A module gives its outputs to its caller; the caller reads `module.<name>.<output>`. This is how you chain modules: the output of one becomes the argument of the next.

```hcl
# modules/greeting/main.tf
variable "who" {
  type = string
}

output "message" {
  description = "The finished greeting."
  value       = "hello, ${var.who}"
}
```

```hcl
# main.tf
module "greeting" {
  source = "./modules/greeting"
  who    = "world"
}

output "banner" {
  value = upper(module.greeting.message)
}
```

Writing modules (structure, versions, publishing) is the subject of the Modules section. A child output can also be marked `deprecated` with a message, as shown in the lesson on guarding inputs; the warning goes to callers only.

## Sensitive outputs

Terraform refuses to print a value that derives from a sensitive variable unless the output is marked too. This stops an accidental leak, and the error tells you the fix:

```
Error: Output refers to sensitive values

To reduce the risk of accidentally exporting sensitive data that was intended
to be only internal, Terraform requires that any root module output containing
sensitive data be explicitly marked as sensitive, to confirm your intent.
...
    sensitive = true
```

A sensitive output shows as `(sensitive value)` after apply and `<sensitive>` in `terraform output`. Two things to know:

- `terraform output -raw` and `-json` print the real value. That is on purpose, because scripts need it.
- The value is stored in the state file in plain text.

So `sensitive` is a label for people reading the screen. It protects nothing in the state; the Secrets & sensitive data section shows what does. An `ephemeral` output (Terraform 1.10 and later) is not stored, but it only works in child modules and can only be read in other ephemeral contexts.

## Checking an output before it leaves

A `precondition` inside the output block is evaluated before the value is exposed or stored. It is a good home for a guarantee a caller relies on.

```hcl
output "message" {
  description = "The finished greeting."
  value       = "hello, ${var.who}"

  precondition {
    condition     = length(var.who) > 0
    error_message = "who must not be empty."
  }
}
```

If the check fails, Terraform stops and points at the output in the module's file:

```
Error: Module output value precondition failed

  on modules/greeting/main.tf line 16, in output "message":
  16:     condition     = length(var.who) > 0
    ├────────────────
    │ var.who is ""

who must not be empty.
```

## Order of evaluation

Outputs follow the references in their `value`. Normally that is all you need. Use `depends_on` only when the value is available early, but would be wrong to publish before another object is ready, and always say why in a comment:

```hcl
output "address" {
  value = aws_instance.server.private_ip

  depends_on = [
    # The address is useless until the rule exists.
    aws_security_group_rule.local_access,
  ]
}
```

> **Key idea:** an output is a module's return value: it prints after `apply`, passes data to a parent module, to another configuration and to scripts; mark it `sensitive` to hide it on screen, remember it stays in the state, and use a `precondition` to guard what you promise.
