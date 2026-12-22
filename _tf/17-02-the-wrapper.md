---
title: "The wrapper"
order: 2
level: terragrunt
summary: "How Terragrunt works: it reads terragrunt.hcl, prepares a scratch directory with your module and generated files, then runs OpenTofu or Terraform there."
topics: ["terragrunt.hcl", ".terragrunt-cache", "orchestrator", "tofu"]
takeaways:
  - "Terragrunt is an orchestrator: `.tf` files say what to build, `terragrunt.hcl` says where, with what settings and in which order."
  - "A unit is one directory with a `terragrunt.hcl`; keep modules generic and let units instantiate them."
  - "A run copies the module into `.terragrunt-cache`, sets `inputs` as `TF_VAR_` variables, then calls `tofu` or `terraform`."
  - "Keep `.terragrunt-cache` in `.gitignore`; it is scratch and rebuilt on demand."
  - "Set the binary with `--tf-path` or `TG_TF_PATH`; every flag has a `TG_` environment twin."
---

## An orchestrator, not a replacement

Terragrunt is an **orchestrator** for OpenTofu and Terraform. You still write the infrastructure in `.tf` files (resources, variables, modules); Terragrunt decides *where* those files are run, *with which settings* and *in which order*. It has its own configuration file, `terragrunt.hcl`, written in HCL like Terraform but with a different, smaller set of blocks.

A good way to remember the split:

| | Terraform / OpenTofu | Terragrunt |
|---|---|---|
| Writes | `.tf` files | `terragrunt.hcl` files |
| Describes | what infrastructure looks like: resources, modules, outputs | how to run it: which module, which inputs, which backend, which order |
| Talks to | providers, cloud APIs, state | `tofu` or `terraform` only |
| Unit of work | a root module | a **unit**: one directory with a `terragrunt.hcl` |

The recommended style is to keep modules generic and versioned, and to use Terragrunt files only to instantiate them. The module says "a VPC with these options"; the Terragrunt file says "the dev VPC, with these values, stored there".

## What happens when you run it

You type `terragrunt plan` instead of `tofu plan`. The program does not just pass the word along. In order:

1. It reads `terragrunt.hcl` in the current directory (and files it includes).
2. It makes a scratch directory, `.terragrunt-cache`, and copies the module code into it. The module may be the `.tf` files next to the config, a directory elsewhere, a Git repository or a registry module.
3. It writes the files you asked it to generate, such as `backend.tf` and `provider.tf`, next to the copied code.
4. It turns the `inputs` of the unit into environment variables named `TF_VAR_<name>`, which Terraform reads as variable values.
5. It runs `tofu init` if needed, then `tofu plan`, in the scratch directory.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 304" role="img" aria-label="Flow of a Terragrunt run. A terragrunt.hcl file and the module code feed into terragrunt. Terragrunt copies the module into the .terragrunt-cache directory, writes generated backend and provider files there, sets TF_VAR environment variables from inputs, and runs tofu in that directory. Tofu talks to the state backend and providers.">
    <defs><marker id="wr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="20" width="190" height="40" rx="8" /><text x="96" y="40">terragrunt.hcl</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="190" height="40" rx="8" /><text x="96" y="130">module .tf files</text></g>
    <g class="node node--proc"><rect x="271" y="60" width="200" height="60" rx="10" /><text x="371" y="90">terragrunt</text></g>
    <g class="node node--call"><rect x="271" y="190" width="200" height="40" rx="8" /><text x="371" y="210">.terragrunt-cache/</text></g>
    <g class="node node--proc"><rect x="551" y="190" width="190" height="40" rx="8" /><text x="646" y="210">tofu / terraform</text></g>
    <g class="node node--ok"><rect x="551" y="260" width="190" height="36" rx="8" /><text x="646" y="278">state + providers</text></g>
    <path class="edge" d="M192 40L270 75" marker-end="url(#wr-head)" />
    <path class="edge" d="M192 130L270 105" marker-end="url(#wr-head)" />
    <path class="edge" d="M371 121V189" marker-end="url(#wr-head)" />
    <path class="edge" d="M472 210H550" marker-end="url(#wr-head)" />
    <path class="edge" d="M646 231V259" marker-end="url(#wr-head)" />
    <text class="edge-label" x="540" y="186">runs in</text>
    <text class="edge-label" x="530" y="160">copy + generate + TF_VAR_</text>
    <text class="edge-label" x="371" y="252">backend.tf, provider.tf</text>
  </svg>
  <figcaption>Terragrunt prepares a scratch copy of the module, then hands over to OpenTofu or Terraform</figcaption>
</figure>

The scratch directory is why Terragrunt can add files to a module you do not own, such as a registry module, without editing it. It is also safe to delete: Terragrunt rebuilds it. Add `.terragrunt-cache` to `.gitignore`, as you do with `.terraform`.

## Which binary does it call

Terragrunt works with both OpenTofu and Terraform. If you do not tell it, it uses the first of `tofu` or `terraform` it finds on your `PATH`. Say it explicitly with a flag or a variable:

```
terragrunt run --tf-path /usr/local/bin/terraform -- plan
TG_TF_PATH=tofu terragrunt plan
```

Every flag has an environment variable twin that starts with `TG_`, which is how pipelines set them.

Output from the underlying tool is passed through, but each line gets a prefix (time, level, `tofu:`, and the unit name when many run at once). That is why a Terragrunt run looks noisier than a plain one.

> **Note:** Terragrunt has shortcuts for a fixed list of OpenTofu commands: `init`, `plan`, `apply`, `destroy`, `output`, `refresh`, `show`, `state`, `import`, `validate`, `test`, `force-unlock`. For any other command, put it after `--` in `terragrunt run`, for example `terragrunt run -- workspace list` or `terragrunt run -- fmt`. Terragrunt's own `hcl fmt` formats `terragrunt.hcl` files.

> **Key idea:** Terragrunt reads `terragrunt.hcl`, builds a scratch directory with the module and generated files, sets the inputs as `TF_VAR_` variables and calls `tofu` or `terraform` there. All the infrastructure logic stays in `.tf` files.
