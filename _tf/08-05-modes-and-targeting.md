---
title: "Modes & targeting"
order: 5
level: cli-workflow
summary: "Planning modes (normal, destroy, refresh-only), controlling refresh, forcing a rebuild with -replace and the narrow, risky uses of -target."
topics: ["-refresh-only", "-replace", "-target", "-refresh=false"]
takeaways:
  - "Three modes: normal makes reality match code, `-destroy` removes everything, `-refresh-only` updates state only."
  - "If a hand fix was right, run `apply -refresh-only` and then change the code to match."
  - "`-replace=ADDRESS` rebuilds one object inside a reviewed plan, and replaces the old `taint` command."
  - "`terraform refresh` writes state without showing it first, so use `apply -refresh-only` instead."
  - "`-target` and `-refresh=false` are repair tools; for slow plans, split into smaller root modules."
---

## Three planning modes

Plan and apply share one set of options. The first choice is the **mode**, which decides what the plan is trying to achieve. You can pick only one.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 224" role="img" aria-label="Terraform plan or apply has three mutually exclusive modes. Normal mode, the default, changes real objects to match the code. Destroy mode removes every object in the state. Refresh-only mode changes nothing real and only updates the state to match reality.">
    <defs><marker id="modes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 110L268 38" marker-end="url(#modes-head)" />
    <path class="edge" d="M170 110H268" marker-end="url(#modes-head)" />
    <path class="edge" d="M170 110L268 182" marker-end="url(#modes-head)" />
    <g class="node node--proc"><rect x="1" y="90" width="168" height="40" rx="8" /><text x="85" y="110">plan / apply</text></g>
    <g class="node node--ok"><rect x="270" y="18" width="180" height="40" rx="8" /><text x="360" y="38">normal</text></g>
    <g class="node node--call"><rect x="270" y="90" width="180" height="40" rx="8" /><text x="360" y="110">-destroy</text></g>
    <g class="node node--muted"><rect x="270" y="162" width="180" height="40" rx="8" /><text x="360" y="182">-refresh-only</text></g>
    <text class="edge-label" x="590" y="43">code changes reality</text>
    <text class="edge-label" x="590" y="115">remove everything</text>
    <text class="edge-label" x="590" y="187">reality changes state</text>
  </svg>
  <figcaption>The mode says which of the three things (code, state, real objects) is allowed to change</figcaption>
</figure>

| Mode | Flag | Goal | Changes real objects? |
|---|---|---|---|
| Normal | none | make reality match the code | yes |
| Destroy | `-destroy` | remove everything in state | yes |
| Refresh-only | `-refresh-only` | make the state and outputs match reality | **no** |

Destroy mode was covered in the previous module. The other two are below.

## Refresh-only: accept what happened

Sometimes reality moved on purpose: an engineer fixed something by hand during an incident, and the change is right. You now want the state to say so, without Terraform "fixing it back". That is the job of refresh-only mode.

Edit `motd.txt` of the demo by hand, then:

```
$ terraform plan -refresh-only

Note: Objects have changed outside of Terraform

Terraform detected the following changes made outside of Terraform since the
last "terraform apply" which may have affected this plan:

  # local_file.motd has been deleted
  - resource "local_file" "motd" {
      - content              = <<-EOT
            hello from humane-hookworm
        EOT -> null
      ...
    }

This is a refresh-only plan, so Terraform will not take any actions to undo
these. If you were expecting these changes then you can apply this plan to
record the updated values in the Terraform state without changing any remote
objects.
```

The local provider treats a file with different content as no longer the object it created, hence "deleted". Applying the refresh-only plan records that:

```
$ terraform apply -refresh-only
...
Apply complete! Resources: 0 added, 0 changed, 0 destroyed.

Outputs:

file = null
pet = "humane-hookworm"
```

The state no longer holds `local_file.motd`, and the output `file` became `null`. Nothing in the real world changed. A normal plan after that says `local_file.motd will be created`: the code still wants the file.

So there are two ways to resolve drift, and you decide which side is right:

| Reality is wrong | Reality is right |
|---|---|
| run a normal `apply`; the code wins | run `apply -refresh-only`, then change the code to match so the next plan is clean |

> **Note:** an older command, `terraform refresh`, is the same as `apply -refresh-only -auto-approve` and is deprecated. It writes the new state without showing it to you first. If provider credentials are wrong, Terraform can conclude that every object has vanished and wipe them from state with no prompt. Use the refresh-only apply, which shows the changes and asks.

## Controlling refresh

A normal plan starts by refreshing, which costs one or more API calls per resource. Large states make that slow.

| Option | Effect | Risk |
|---|---|---|
| `-refresh=false` | skip the refresh; plan against the state as it is | drift is invisible, the plan can be wrong |
| `-minimal-refresh` | refresh only objects the plan would change | drift in the rest is invisible |

`-minimal-refresh` is in the current Terraform docs; OpenTofu does not have it (1.12 rejects the flag), so you must check which tool you run. Neither flag works in refresh-only mode, and the docs advise against both when you upgrade a provider, because a new schema needs a refresh to fill in new attributes. They are speed tools for a known-good state, not defaults.

## Forcing a rebuild with -replace

An object can be broken in a way Terraform cannot see: a server that is up but corrupt, a certificate that is not usable, a pet name you simply want to change. `-replace=ADDRESS` makes the plan destroy and recreate that instance even though the code did not change:

```
$ terraform plan -replace=random_pet.name

  # local_file.motd must be replaced
-/+ resource "local_file" "motd" {
      ~ content = <<-EOT # forces replacement
            hey from apt-pony
        EOT -> (known after apply) # forces replacement
      ...
    }

  # random_pet.name will be replaced, as requested
-/+ resource "random_pet" "name" {
      ~ id        = "apt-pony" -> (known after apply)
        # (2 unchanged attributes hidden)
    }

Plan: 2 to add, 0 to change, 2 to destroy.
```

Two things to notice. The replacement ripples: the file depends on the pet name, so its content changes and it is replaced too. And `-replace` is a planning option, so you review the plan like any other and can save it with `-out`. Repeat the flag to replace several objects. It cannot be combined with `-destroy`.

Older documentation tells you to run `terraform taint ADDRESS`. That command writes a mark into state before any plan, which is easy to forget about. `-replace` does the same job inside one reviewed plan, so prefer it.

## Targeting: the sharp tool

`-target=ADDRESS` restricts the plan to one object plus everything it depends on. The address can name a single instance (`aws_instance.web[0]`), a whole resource (all its instances) or a module (`module.network`).

```
$ terraform plan -var greeting=yo -target=terraform_data.note

  # terraform_data.note will be updated in-place
  ~ resource "terraform_data" "note" {
        id     = "a68a7752-3c62-b996-5c06-4cf14af19989"
      ~ input  = "hey" -> "yo"
      ~ output = "hey" -> (known after apply)
    }

Plan: 0 to add, 1 to change, 0 to destroy.

Warning: Resource targeting is in effect

You are creating a plan with either the -target option or the -exclude
option, which means that the result of this plan may not represent all of the
changes requested by the current configuration.
```

The change to the file, which also uses `greeting`, is not in this plan at all. Terraform prints the warning because the result is a partial picture, and the state after a targeted apply no longer matches the code in the parts you skipped. Repeated use creates drift that nobody can see in a normal plan until later.

Use it only in exceptional situations:

| Situation | Reasonable? |
|---|---|
| a bad apply left a dependency tangled and Terraform suggests `-target` in its own error message | yes |
| one resource must exist before a `for_each` can be planned, and the error says so | yes, as a one-time first step |
| destroying one test resource by hand | yes, with `destroy -target` |
| "the full plan takes ten minutes, so I target what I changed" | **no**: split the configuration into smaller root modules |
| running it in every pipeline | **no** |

The docs' own advice is that the cure for a slow, huge plan is smaller stacks that share data through outputs and data sources, not targeting. Terragrunt, later in this course, is one way to manage many small ones. OpenTofu also has an `-exclude` flag that does the opposite of `-target`; it is not in Terraform.

> **Key idea:** pick the mode for what should change (normal: reality, refresh-only: the state, destroy: everything); reach for `-replace` to rebuild one object inside a reviewed plan, and treat `-target` and `-refresh=false` as repair tools, never as routine.
