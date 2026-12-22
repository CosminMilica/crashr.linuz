---
title: "Setting values"
order: 3
level: values
summary: "Five ways to give a root variable a value, which one wins when several are present, and what happens to values with no matching variable."
topics: ["tfvars", "-var", "TF_VAR_", "precedence"]
takeaways:
  - "A root variable gets values from `default`, `TF_VAR_x`, `.tfvars` files, `-var-file` and `-var`; the more explicit source wins."
  - "`-var` beats everything, and repeated `-var` and `-var-file` options apply left to right, so the last wins."
  - "`.auto.tfvars` files load alphabetically, later overriding earlier; `production.tfvars` loads only through `-var-file`."
  - "Put lists and objects in a `.tfvars` file to avoid shell quoting, and keep one committed file per environment."
  - "An unknown name is ignored from `TF_VAR_`, warned about in a file, and an error with `-var`."
---

## Five sources

For a root module, a variable can get its value from five places. Child modules do not use any of them: their values come from the `module` block.

| Source | Looks like | Typical use |
|---|---|---|
| `default` in the block | `default = 2` | a safe baseline |
| environment variable | `TF_VAR_replicas=6 terraform plan` | CI jobs, one-off overrides |
| variable definition file | `terraform.tfvars`, `prod.auto.tfvars` | one file per environment, kept in version control |
| `-var-file` | `-var-file=prod.tfvars` | choose a file explicitly |
| `-var` | `-var replicas=7` | a quick override on the command line |

The same variable can be set in several places. Terraform does not complain: it applies a fixed order and the strongest source wins.

## Who wins

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 290" role="img" aria-label="Precedence ladder for variable values, weakest at the bottom and strongest at the top: the default argument, TF_VAR environment variables, terraform.tfvars, terraform.tfvars.json, auto.tfvars files in lexical order, and finally -var and -var-file options in the order given. An arrow on the right points upward and is labeled stronger.">
    <defs><marker id="sv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="10" y="4" width="520" height="38" rx="6" /><text x="270" y="23">-var and -var-file, in the order given</text></g>
    <g class="node node--proc"><rect x="10" y="50" width="520" height="38" rx="6" /><text x="270" y="69">*.auto.tfvars and *.auto.tfvars.json, by file name</text></g>
    <g class="node node--proc"><rect x="10" y="96" width="520" height="38" rx="6" /><text x="270" y="115">terraform.tfvars.json</text></g>
    <g class="node node--proc"><rect x="10" y="142" width="520" height="38" rx="6" /><text x="270" y="161">terraform.tfvars</text></g>
    <g class="node node--call"><rect x="10" y="188" width="520" height="38" rx="6" /><text x="270" y="207">TF_VAR_name environment variable</text></g>
    <g class="node node--muted"><rect x="10" y="234" width="520" height="38" rx="6" /><text x="270" y="253">default in the variable block</text></g>
    <path class="edge" d="M600 270V10" marker-end="url(#sv-head)" />
    <text class="edge-label" x="650" y="145">stronger</text>
  </svg>
  <figcaption>When a variable is set in several places, the one higher on the ladder is used</figcaption>
</figure>

Two details inside the ladder:

- **Several `.auto.tfvars` files** are read in alphabetical order, and a later file overrides an earlier one. With `b.auto.tfvars` (`replicas = 5`) and `zz.auto.tfvars` (`replicas = 4`), the value is 4.
- **Several `-var` and `-var-file` options** are applied left to right, so the last one given wins for a repeated name.

Here is the ladder in action, with `terraform.tfvars` setting `replicas = 3`:

```
$ TF_VAR_replicas=6 terraform plan          # tfvars beats the environment
            replicas=3
$ terraform plan -var replicas=7            # -var beats everything
            replicas=7
$ terraform plan -var replicas=7 -var-file=extra.tfvars   # extra.tfvars: replicas = 8
            replicas=8
$ terraform plan -var-file=extra.tfvars -var replicas=7
            replicas=7
```

> **Note:** a file called `production.tfvars` is **not** loaded by itself. Only `terraform.tfvars`, `terraform.tfvars.json` and names ending in `.auto.tfvars` or `.auto.tfvars.json` are picked up automatically; every other name needs `-var-file`. If a name ends in `.json`, the file is read as a JSON object with variable names as keys.

## Definition files

A `.tfvars` file contains plain assignments, no `variable` blocks and no quotes around names:

```hcl
hosts  = ["web-1", "web-2", "web-3"]
labels = { tier = "frontend" }
```

This is the right place for lists and objects: the same value on the command line needs shell quoting. Keep one file per environment (`dev.tfvars`, `prod.tfvars`) and pick it with `-var-file`. If a file may contain a secret, keep it out of version control.

```
$ terraform apply -var-file=prod.tfvars
summary = "3 hosts, 2 cpu, 1 labels"
```

For complex values in an environment variable or in `-var`, write them in the Terraform syntax or as JSON, and mind your shell's quotes:

```
$ TF_VAR_hosts='["a","b"]' terraform apply
$ terraform apply -var 'hosts=["a"]' -var 'limits={cpu=4,memory="1Gi"}'
```

## Values with no variable

What happens to a value that has no matching `variable` block depends on how it arrived:

| How it was set | Terraform |
|---|---|
| `TF_VAR_name` | silently ignores it |
| a `.tfvars` file | prints a warning (it catches typos in file names and keys) |
| `-var name=...` | stops with an error |

```
Error: Value for undeclared variable

A variable named "bogus" was assigned on the command line, but the root
module does not declare a variable of that name. To use this value, add a
"variable" block to the configuration.
```

The warning for files exists so that one shared `.tfvars` file can serve several configurations; the error for `-var` exists because you typed it on purpose.

## Choosing where a value belongs

| If the value... | Put it in |
|---|---|
| is a sensible default for everyone | `default` |
| differs per environment, is not secret | a committed `<env>.tfvars` file, chosen with `-var-file` |
| is set by the pipeline or comes from a secret store | `TF_VAR_...` in the job (the Secrets section covers the safe handling) |
| you override once, for a test | `-var` |

Pipelines that run Terraform are covered in the Automation section.

> **Key idea:** a root variable gets its value from `default`, the environment, `.tfvars` files or the command line, and the later and more explicit source wins; keep per-environment values in a file chosen with `-var-file`, and remember that `-var` for an unknown name is an error while a file only warns.
