---
title: "Where secrets leak"
order: 1
level: sensitive-data
summary: "Why a secret in a Terraform configuration ends up in the state, in plan files, on screen and in Git, and which tool closes which hole."
topics: ["state", "plan file", "secrets", "tfvars"]
takeaways:
  - "A secret can land in four places: the state, a saved plan, the screen and logs, and Git."
  - "The `sensitive` flag hides a value on screen only; the state still holds it and `terraform output -raw` prints it."
  - "`terraform show -json` on a saved plan prints every variable value, sensitive ones included."
  - "Pass secrets as `TF_VAR_name` from a secrets store, never as a `default`, a literal or `-var` on the command line."
  - "Ignore state, plans and `*.auto.tfvars` in Git, but commit `.terraform.lock.hcl`."
---

## A secret goes through many hands

Terraform needs secrets: a database password to create the database, an API token for a provider, a private key for a certificate. The trouble is that Terraform also **remembers** things. It writes down what it created (the state), what it intends to do (the plan file) and what it did (the log). Any secret that passes through the configuration can land in all of them.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 244" role="img" aria-label="A secret value, such as a generated password or an input variable, spreads to four places. It is written in plain text to the state file, copied into saved plan files, printed on screen and in CI logs unless it is marked sensitive, and committed to Git when it is written in a .tf or .tfvars file.">
    <defs><marker id="wsl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 120H250V32H330" marker-end="url(#wsl-head)" />
    <path class="edge" d="M200 120H250V92H330" marker-end="url(#wsl-head)" />
    <path class="edge" d="M200 120H250V152H330" marker-end="url(#wsl-head)" />
    <path class="edge" d="M200 120H250V212H330" marker-end="url(#wsl-head)" />
    <text class="edge-label" x="640" y="38">plain text</text>
    <text class="edge-label" x="640" y="98">plain text</text>
    <text class="edge-label" x="640" y="158">unless sensitive</text>
    <text class="edge-label" x="640" y="218">forever in history</text>
    <g class="node node--call"><rect x="1" y="98" width="198" height="44" rx="8" /><text x="100" y="120">secret value</text></g>
    <g class="node node--proc"><rect x="332" y="18" width="200" height="30" rx="8" /><text x="432" y="33">state file</text></g>
    <g class="node node--proc"><rect x="332" y="78" width="200" height="30" rx="8" /><text x="432" y="93">saved plan file</text></g>
    <g class="node node--proc"><rect x="332" y="138" width="200" height="30" rx="8" /><text x="432" y="153">screen and CI logs</text></g>
    <g class="node node--proc"><rect x="332" y="198" width="200" height="30" rx="8" /><text x="432" y="213">Git history</text></g>
  </svg>
  <figcaption>One secret, four copies: each needs its own defence</figcaption>
</figure>

| Place | Why the secret gets there | What helps |
|---|---|---|
| State file | state stores every attribute of every resource, including passwords and private keys a provider returns | keep the value out of state (ephemeral values, write-only arguments); protect the state itself |
| Plan file | a saved plan holds the planned values and the variable values | do not publish it; the ephemeral tools keep the value out of it too |
| Screen and logs | plan and apply print attributes and outputs | the `sensitive` flag, which hides the value on screen only |
| Git | the value is typed into a `.tf` file, a `.tfvars` file or a default | never write it there; pass it at run time |

## See it in the state

Here is a configuration that does everything "right" for the screen:

```hcl
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = ">= 3.7"
    }
  }
}

resource "random_password" "db" {
  length  = 12
  special = false
}

output "db_password" {
  value     = random_password.db.result
  sensitive = true
}
```

After `terraform apply`, the screen shows nothing secret:

```
Outputs:

db_password = <sensitive>
```

But the state file has the whole value:

```
$ grep '"result"' terraform.tfstate
            "result": "uM6LLEuUMnXd",
```

And anyone with read access to the state can print it:

```
$ terraform output -raw db_password
uM6LLEuUMnXd
```

The same holds for a saved plan. After `terraform plan -out=p.plan`, the command `terraform show -json p.plan` prints the value of every variable, including the ones marked sensitive, because the plan file has to carry them to the apply.

> **Note:** a state file or a plan file is a secret document. Reading it needs the same trust as reading the password itself. The Backends section lists how to lock the storage down: encryption, versioning and narrow access.

## Keep secrets out of the files you commit

Values can reach Terraform by several routes. Only the first two keep them out of Git.

| Route | Safe for secrets? |
|---|---|
| environment variable `TF_VAR_name`, set by the pipeline from a secrets store | yes: nothing on disk |
| a value read at run time from a secrets store (ephemeral resource) | yes: later lessons |
| `terraform.tfvars` or `*.auto.tfvars` that is listed in `.gitignore` | only on one laptop; easy to lose or leak |
| a `default` in a `variable` block or a literal in a resource | no: it is in Git and in every clone |
| `-var 'x=...'` on the command line | no: the value shows in the shell history and the process list |

A `.gitignore` for a Terraform repository starts with these lines:

```
.terraform/
*.tfstate
*.tfstate.*
*.tfplan
*.plan
crash.log
*.auto.tfvars
secrets.tfvars
```

Do not ignore `.terraform.lock.hcl`: it holds no secrets and belongs in Git. The wider habits (scanning commits for leaked keys, rotating what leaked) are covered in the CI/CD course: [Credentials]({{ site.baseurl }}{% link _cicd/16-01-credentials.md %}).

## The map of this section

Terraform gives four tools, from weakest to strongest. The next lessons take them in this order.

| Tool | Hides on screen | Kept out of state and plan |
|---|---|---|
| `sensitive` flag | yes | no |
| `ephemeral` variables and outputs | with `sensitive` | yes |
| `ephemeral` resources | yes | yes |
| write-only arguments | yes | yes |

> **Key idea:** a secret that passes through Terraform is copied into the state and the plan file in plain text, and the `sensitive` flag only hides it from the screen; protect the files, and where you can, keep the value from being stored at all.
