---
title: "Lock file"
order: 6
level: providers
summary: "How .terraform.lock.hcl pins provider versions and checksums, what init does with it, how to upgrade and how to prepare it for several platforms."
topics: [".terraform.lock.hcl", "init -upgrade", "providers lock", "checksums"]
takeaways:
  - "`.terraform.lock.hcl` records the one exact provider version `init` chose, plus checksums; commit it."
  - "`init` refuses a locked version that no longer fits the constraint; upgrade with `init -upgrade` and commit the new lock."
  - "Trust on first use: a package that differs from the recorded checksums is an error."
  - "`zh:` hashes the registry zip; `h1:` hashes the files inside, which is why a lock file can gain lines."
  - "Run `terraform providers lock -platform=...` for every platform your team and CI use; modules are not locked."
---

## Ranges are not a choice

A constraint like `~> 3.6` accepts many versions. Without more information, two `terraform init` runs a month apart can install different providers. The **dependency lock file** records the choice that was made, so everyone and every CI job after that gets the same one.

The same split exists in every package manager; [Lockfiles]({{ site.baseurl }}{% link _cicd/05-03-lockfiles.md %}) in the CI course explains the idea. Here it is applied to Terraform:

| | Configuration | Lock file |
|---|---|---|
| File | `required_providers` in your `.tf` files | `.terraform.lock.hcl` |
| Says | which versions are acceptable | which version was chosen, and its checksums |
| Written by | you | `terraform init` |

The file sits in the directory where you run Terraform (the root module), next to the `.tf` files. It uses HCL syntax, but it is not a configuration file, hence the `.hcl` suffix. **Commit it.** Provider changes then show up in code review like any other change.

> **Note:** The lock file tracks providers only. Module versions are not recorded.

## What is in it

```hcl
provider "registry.terraform.io/hashicorp/random" {
  version     = "3.6.3"
  constraints = "~> 3.6.0"
  hashes = [
    "h1:/bgUHYdxcdMnLLzJpQx9cW2IpKH31k0giazNrnyaRtY=",
    "h1:32/UZofQoXk8zPj9vpIDiSEmERA3Mx2VPvk1lHTTHvw=",
    "zh:1bfd2e54b4eee8c761a40b6d99d45880b3a71abc18a9a7a5319204da9c8363b2",
    "zh:21a15ac74adb8ba499aab989a4248321b51946e5431219b56fc827e565776714",
  ]
}
```

| Field | Meaning |
|---|---|
| block label | the full source address of the provider |
| `version` | the exact version Terraform selected: the one that counts |
| `constraints` | the constraints at the time, kept only to explain the decision to a human reader |
| `hashes` | checksums of valid packages for that version |

## What `init` does

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 256" role="img" aria-label="terraform init checks whether the provider is already in the lock file. If yes, it installs exactly the locked version and verifies the checksums. If no, it picks the newest version that matches the constraints and writes a lock entry. The option init -upgrade skips the lock and takes the newest matching version.">
    <defs><marker id="lock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 128H230" marker-end="url(#lock-head)" />
    <path class="edge" d="M330 98V38H520" marker-end="url(#lock-head)" />
    <path class="edge" d="M430 128H520" marker-end="url(#lock-head)" />
    <path class="edge" d="M635 190V156" marker-end="url(#lock-head)" />
    <text class="edge-label" x="400" y="28">yes</text>
    <text class="edge-label" x="475" y="116">no</text>
    <g class="node node--proc"><rect x="10" y="100" width="150" height="56" rx="8" /><text x="85" y="128">init</text></g>
    <g class="node node--call"><rect x="230" y="98" width="200" height="60" rx="8" /><text x="330" y="116">provider in</text><text x="330" y="140">lock file?</text></g>
    <g class="node node--ok"><rect x="520" y="10" width="230" height="56" rx="8" /><text x="635" y="30">locked version,</text><text x="635" y="52">checksums verified</text></g>
    <g class="node node--proc"><rect x="520" y="100" width="230" height="56" rx="8" /><text x="635" y="120">newest match,</text><text x="635" y="142">new lock entry</text></g>
    <g class="node node--muted"><rect x="520" y="190" width="230" height="56" rx="8" /><text x="635" y="210">init -upgrade</text><text x="635" y="232">ignores the lock</text></g>
  </svg>
  <figcaption>An existing entry wins over a newer release; only <code>-upgrade</code> overrides it</figcaption>
</figure>

When the lock holds a version that no longer satisfies the constraints, `init` refuses instead of quietly switching. Here the file says `3.6.3` and the configuration was edited to `~> 3.5.0`:

```
$ terraform init

Error: Failed to resolve provider packages

Could not resolve provider hashicorp/random: locked provider
registry.terraform.io/hashicorp/random 3.6.3 does not match configured
version constraint ~> 3.5.0; must use terraform init -upgrade to allow selection
of new versions
```

Running `terraform init -upgrade` takes the newest version inside the constraints and rewrites the entry (`version = "3.5.1"`, `constraints = "~> 3.5.0"`). Upgrading a provider is therefore always two deliberate steps: change the constraint if needed, then run `init -upgrade` and commit the new lock file.

If `init` changed the file, it says so and asks you to review and commit it.

## Checksums: trust on first use

`init` also checks every package against the lock. If you edit the file, or the registry serves a different package for the same version, installation stops:

```
Error: Failed to install provider

Error while installing hashicorp/random v3.5.1: the current package for
registry.terraform.io/hashicorp/random 3.5.1 doesn't match any of the
checksums previously recorded in the dependency lock file.
```

The model is **trust on first use**: you decide whether to trust a provider when it first enters the file, and from then on a changed package is an error. The checksum prefixes name the hashing scheme:

| Prefix | Name | Computed over | Where it comes from |
|---|---|---|---|
| `zh:` | zip hash | the `.zip` archive from the registry | the registry protocol; legacy |
| `h1:` | hash scheme 1 | the files inside the package | the preferred scheme; also works for unpacked directories |

Terraform adds `h1:` entries over time as it meets packages it can match to an existing `zh:` hash. That is why a lock file can gain lines when nothing else changed.

## Several platforms

There are two problems when a team works on more than one platform:

- Installing straight from the registry records the registry's signed checksums for all platforms, but mostly in the old `zh:` form. Each new platform that runs `init` then adds its own `h1:` lines, so the lock file changes in a commit that had nothing to do with providers.
- Installing from a mirror gives Terraform only the package it has, so only your own platform is recorded. On any other platform the lock cannot verify the package and installation fails.

Pre-fill the file for every platform your team uses:

```
$ terraform providers lock -platform=linux_amd64 -platform=linux_arm64 -platform=darwin_arm64

- Fetching hashicorp/random 3.9.1 for linux_amd64...
- Retrieved hashicorp/random 3.9.1 for linux_amd64 (signed, key ID 0C0AF313E5FD9F80)
...
- Obtained hashicorp/random checksums for darwin_arm64; This was a new provider and the checksums for this platform are now tracked in the lock file
Success! Terraform has updated the lock file.
```

| Option | Effect |
|---|---|
| `-platform=OS_ARCH` | add checksums for that platform; repeat it for each one, for example `linux_amd64`, `darwin_arm64`, `windows_amd64` |
| provider addresses as arguments | only touch those providers |
| `-fs-mirror=PATH`, `-net-mirror=URL` | take the data from a mirror instead of the registry (for in-house providers) |
| `-enable-plugin-cache` | use the plugin cache to go faster; off by default because the cache is not authoritative |

The command prints the ID of the key that signed each package. Check that you trust it before you commit the file.

> **Note:** Checksums taken from a mirror cover only the platforms you asked for, and are those reported by the mirror, not the registry's signed ones. For the official checksums, run the command without the mirror options.

## When the entry disappears

If you remove the last use of a provider from both the configuration and the state, `init` deletes its lock entry. If you add it again later, it counts as a new provider: Terraform picks the newest matching version, and the old pin and checksums are gone.

> **Key idea:** `.terraform.lock.hcl` pins one exact version and its checksums per provider; commit it, change it only with `init -upgrade`, and run `providers lock` for every platform your team and CI use.
