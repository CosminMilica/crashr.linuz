---
title: "Sensitive values"
order: 2
level: sensitive-data
summary: "The sensitive flag on variables and outputs, how it spreads through expressions, and the sensitive, nonsensitive and issensitive functions."
topics: ["sensitive", "nonsensitive", "issensitive", "redaction"]
takeaways:
  - "`sensitive` spreads: any expression, local or argument built from a sensitive value is sensitive, even its length."
  - "Plan and apply print `(sensitive value)`, but state, saved plans and `output -raw` still hold the real value."
  - "Use the `sensitive` argument on variables and outputs; `sensitive()` is for secrets born inside a module."
  - "`nonsensitive()` is your promise that a result reveals nothing; use it on a username or a length, never on the whole secret."
  - "Never put a secret in a resource name or tag; those are often not sensitive and show in the cloud console."
---

## A label that travels

A **sensitive** value is one Terraform has been told to keep off the screen. You mark it on a `variable` or an `output`, and providers mark some of their own attributes (a generated password, a private key). Wherever the value appears in plan and apply output, Terraform prints `(sensitive value)`.

```hcl
variable "admin_token" {
  type      = string
  sensitive = true
}

output "db_password" {
  value     = random_password.db.result
  sensitive = true
}
```

The mark **spreads**. Any expression built from a sensitive value is itself sensitive: a string that includes it, a function of it, a `local` that holds it, a resource argument that receives it.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="The sensitive mark spreads along references. A sensitive variable feeds a local value, which feeds a resource argument. The screen shows sensitive value for all of them, but the state file still stores the real value in plain text.">
    <defs><marker id="sv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 40H260" marker-end="url(#sv-head)" />
    <path class="edge" d="M460 40H540" marker-end="url(#sv-head)" />
    <path class="edge" d="M580 60V85H425V110" marker-end="url(#sv-head)" />
    <path class="edge" d="M639 60V110" marker-end="url(#sv-head)" />
    <text class="edge-label" x="220" y="32">derive</text>
    <text class="edge-label" x="500" y="32">pass</text>
    <g class="node node--call"><rect x="1" y="20" width="178" height="40" rx="8" /><text x="90" y="40">var.admin_token</text></g>
    <g class="node node--call"><rect x="262" y="20" width="196" height="40" rx="8" /><text x="360" y="40">local.header</text></g>
    <g class="node node--call"><rect x="542" y="20" width="196" height="40" rx="8" /><text x="640" y="40">resource arg</text></g>
    <g class="node node--muted"><rect x="330" y="112" width="190" height="40" rx="8" /><text x="425" y="132">screen: hidden</text></g>
    <g class="node node--proc"><rect x="542" y="112" width="196" height="40" rx="8" /><text x="640" y="132">state: plain text</text></g>
  </svg>
  <figcaption>Everything derived from the value is hidden on screen; none of it is hidden in the state</figcaption>
</figure>

You can watch the spreading in `terraform console`, with a variable whose default is `s3cr3t-token`:

```
> var.admin_token
(sensitive value)
> upper(var.admin_token)
(sensitive value)
> issensitive(length(var.admin_token))
true
```

Even the length of a secret counts as sensitive. That is why Terraform stops you when such a value reaches a root `output` that is not marked: see the lesson on outputs in the Values section.

## What the flag does not do

| Terraform does | Terraform does not |
|---|---|
| print `(sensitive value)` in plan and apply output | remove the value from the state file |
| print `<sensitive>` for `terraform output` | remove it from a saved plan file |
| mark everything derived from the value | stop `terraform output -raw` and `-json` from printing it |
| refuse to export it from the root module unless the output is marked too | encrypt or protect it in any way |

> **Note:** the flag hides the value in the Terraform CLI and in the HCP Terraform web UI. It does not stop a provider, a `local-exec` command or a debug log from showing it. Do not put a secret in a resource `name` or in tags: those values are often not sensitive in the provider's schema, so they show in the cloud console.

## The three functions

| Function | Returns | Use |
|---|---|---|
| `sensitive(value)` | the value, marked sensitive | a secret that is born inside the module, for example read from a file |
| `nonsensitive(value)` | the value, mark removed | a safe fact derived from a secret |
| `issensitive(value)` | `true` or `false` | debugging, or a precondition; since Terraform 1.8 |

Prefer the `sensitive` argument on variables and outputs: then no reference can forget the mark. Use the function when a secret appears from inside the module:

```hcl
locals {
  private_note = sensitive(file("${path.module}/note.txt"))
}
```

`nonsensitive` is a promise from you to Terraform: "this result does not reveal the secret." Use it only on a part that is safe.

```hcl
variable "login_json" {
  type      = string
  sensitive = true
}

locals {
  login    = jsondecode(var.login_json)
  username = nonsensitive(local.login["username"])
  password = local.login["password"]
}

output "token_length" {
  value = nonsensitive(length(var.login_json))
}
```

Here `username` is a name, safe to show, while `password` stays sensitive. A length is a fact that most threat models accept. A hash of a secret is another common case. The danger is the call on the whole value:

```
> nonsensitive(var.login_json)
<<EOT
{"username": "zqb", "password": "p4ssw0rd"}
EOT
```

Calling it on a value that is not sensitive is an error ("the given value is not sensitive, so this call is redundant"), so a stale `nonsensitive` shows up the day the source stops being secret. When you write one, add a comment that says why it is safe.

> **Key idea:** the `sensitive` flag is a label that spreads through every expression and hides values on screen; it never protects the state or the plan file, and `nonsensitive` is a promise you make, so use it only on parts that reveal nothing.
