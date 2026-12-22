---
title: "First unit"
order: 4
level: terragrunt
summary: "Put an empty terragrunt.hcl next to a Terraform root module and run it: automatic init, prefixed logs, the cache directory and where files really land."
topics: ["terragrunt apply", "auto-init", ".terragrunt-cache", "--log-format"]
takeaways:
  - "An empty `terragrunt.hcl` next to a working module is enough to make the directory a unit."
  - "Terragrunt runs `init` for you (auto-init) before plan or apply."
  - "The work happens in `.terragrunt-cache`, so `path.module` points there; only the lock file is copied back."
  - "`--log-format bare` gives plain output, and unknown arguments like `-var` are forwarded to `tofu`."
  - "Adoption is reversible: remove `terragrunt.hcl` and plain `tofu apply` behaves the same."
---

## The smallest adoption

Take any directory that holds a working OpenTofu or Terraform root module. Here it is a variable and one resource from the `local` provider, so you need no cloud account:

```hcl
variable "content" {
  type    = string
  default = "Hello"
}

resource "local_file" "greeting" {
  content  = var.content
  filename = "${path.module}/hello.txt"
}
```

Save it as `foo/main.tf`. Now create an **empty** file next to it:

```
touch foo/terragrunt.hcl
```

That is all it takes to make `foo` a Terragrunt unit. From inside `foo` you can use `terragrunt` wherever you used `tofu`:

```
cd foo
terragrunt apply -auto-approve
```

You never ran `init`. Terragrunt noticed that the directory was not initialised and ran it before the apply (a feature called **auto-init**). Trimmed output of the first run:

```
INFO   Downloading Terraform configurations from /work/foo into ./.terragrunt-cache/8qBp.../oORS...
INFO   tofu: Initializing provider plugins...
INFO   tofu: - Installing hashicorp/local v2.9.1...
INFO   tofu: OpenTofu has been successfully initialized!
STDOUT tofu: OpenTofu will perform the following actions:
STDOUT tofu:   # local_file.greeting will be created
STDOUT tofu:   + resource "local_file" "greeting" {
STDOUT tofu:       + content  = "Hello"
STDOUT tofu:       + filename = "./hello.txt"
STDOUT tofu:     }
STDOUT tofu: Plan: 1 to add, 0 to change, 0 to destroy.
STDOUT tofu: local_file.greeting: Creation complete after 0s
STDOUT tofu: Apply complete! Resources: 1 added, 0 changed, 0 destroyed.
```

Every line has a time (cut here), a level and a `tofu:` prefix. Lines from `init` are `INFO`; the plan and apply text is `STDOUT`. The second run of the same command prints `No changes`, as with plain OpenTofu.

## Where did the work happen

List the directory afterwards:

```
$ ls -a foo
.  ..  .terraform.lock.hcl  .terragrunt-cache  main.tf  terragrunt.hcl
```

There is no `hello.txt` and no `.terraform` here. Terragrunt copied the module into `.terragrunt-cache/<hash>/<hash>/` and ran OpenTofu in that copy, so `path.module` pointed into the cache and the file was created there. Only the lock file was copied back, so that you can commit it.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 224" role="img" aria-label="The unit directory foo holds main.tf and terragrunt.hcl. Terragrunt copies the module into a hashed folder under .terragrunt-cache. OpenTofu runs there and creates .terraform and hello.txt in that copy. Only the lock file is copied back to foo.">
    <defs><marker id="fr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="270" height="150" rx="10" /><text x="136" y="52">foo/  (the unit)</text><text x="136" y="92">main.tf</text><text x="136" y="122">terragrunt.hcl</text><text x="136" y="152">.terraform.lock.hcl</text></g>
    <g class="node node--call"><rect x="411" y="30" width="330" height="150" rx="10" /><text x="576" y="52">.terragrunt-cache/h1/h2/</text><text x="576" y="92">main.tf  (copy)</text><text x="576" y="122">.terraform/</text><text x="576" y="152">hello.txt</text></g>
    <path class="edge" d="M272 75H410" marker-end="url(#fr-head)" />
    <path class="edge" d="M410 150H272" marker-end="url(#fr-head)" />
    <text class="edge-label" x="341" y="64">copy, run here</text>
    <text class="edge-label" x="341" y="172">lock file</text>
  </svg>
  <figcaption>The module runs inside the cache copy; only the lock file comes back to the unit</figcaption>
</figure>

The cache is a scratch area. Delete it whenever you like and Terragrunt recreates it; keep `.terragrunt-cache` out of Git. If you want a result file to appear beside the unit, give the module an output-directory variable and fill it from the unit (the next modules show how), instead of relying on `path.module`.

## Quieter output

If the prefixes bother you, ask for plain output:

```
terragrunt apply --log-format bare
```

```
local_file.greeting: Refreshing state... [id=f7ff9e8b7bb2e09b70935a5d785e0cc5d9d0abf0]

No changes. Your infrastructure matches the configuration.

Apply complete! Resources: 0 added, 0 changed, 0 destroyed.
```

The same switch as an environment variable is `TG_LOG_FORMAT=bare`. `--no-color` turns the colours off, and `--non-interactive` answers "yes" to Terragrunt's own prompts (it is the counterpart of `-auto-approve`, which belongs to OpenTofu).

## Passing values

At this stage, values reach the module the way they always did: a default, a `-var` flag or a `.tfvars` file.

```
terragrunt apply -auto-approve -var content='Hello, Terragrunt!'
```

Terragrunt forwards arguments it does not know to `tofu`. The next modules replace this by an `inputs` block in `terragrunt.hcl`, which is why an empty file is only the first step.

> **Note:** Terragrunt does not make the `.tf` code any different. If you remove `terragrunt.hcl` and run `tofu apply` you get the same behaviour, apart from `init` and the file location. Adopting it is reversible.

> **Key idea:** An empty `terragrunt.hcl` turns a directory into a unit. Terragrunt runs init for you, copies the module into `.terragrunt-cache`, runs OpenTofu there and prefixes each log line; the cache is disposable and stays out of Git.
