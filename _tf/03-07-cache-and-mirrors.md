---
title: "Cache & mirrors"
order: 7
level: providers
summary: "The CLI config file, the plugin cache, provider_installation methods, filesystem and network mirrors and an offline workflow with providers mirror."
topics: ["plugin_cache_dir", "provider_installation", "providers mirror", "air-gapped"]
takeaways:
  - "Without a cache every directory downloads its own copy; set `plugin_cache_dir` in `~/.terraformrc` to download once and link."
  - "The cache is used only for packages matching the lock file, Terraform never cleans it, and it is not safe for parallel `init`."
  - "`provider_installation` combines `direct`, `filesystem_mirror` and `network_mirror`; exclusions win over includes."
  - "`terraform providers mirror -platform=... DIR` builds a mirror; mirror every platform you use."
  - "Installing from a mirror gives an incomplete lock entry; fix it with `providers lock` against the registry."
---

## Where plugins land

By default `terraform init` downloads each provider from its origin registry into `.terraform/providers/` inside the working directory. Every directory is self-contained, which is simple and wasteful: a provider like `aws` is hundreds of megabytes, and ten configurations download it ten times.

Two settings change that, and both live in the **CLI configuration file**. That is a per-user file, separate from your infrastructure code:

| System | File |
|---|---|
| Linux, macOS | `~/.terraformrc` |
| Windows | `terraform.rc` in `%APPDATA%` |
| any | the path in the `TF_CLI_CONFIG_FILE` environment variable (name it `*.tfrc`) |

It uses HCL syntax with its own settings. Terraform reads it at the start of every command.

## The plugin cache

```hcl
plugin_cache_dir = "$HOME/.terraform.d/plugin-cache"
```

Alternatively set `TF_PLUGIN_CACHE_DIR` for one shell session. Create the directory first; Terraform will not.

With the cache on, `init` still asks the registry what is available, but a chosen package is downloaded once into the cache and then **linked** into each working directory. Running two directories against one cache looks like this:

```
$ terraform init            # first directory
- Installing hashicorp/random v3.9.1 to the shared cache directory...
- Installed hashicorp/random v3.9.1 (signed, key ID 0C0AF313E5FD9F80)

$ ls -l .terraform/providers/registry.terraform.io/hashicorp/random/3.9.1/
darwin_arm64 -> /home/you/.terraform.d/plugin-cache/registry.terraform.io/hashicorp/random/3.9.1/darwin_arm64
```

The rules to remember:

| Rule | Why |
|---|---|
| The cache is used only for a package that matches a checksum in the lock file | on the very first `init` in a directory, with no lock file yet, Terraform still goes to the registry so it can write a complete lock entry |
| With a lock file present, the package is taken from the cache | `Using hashicorp/random v3.9.1 from the shared cache directory` |
| Terraform never deletes from the cache | remove old versions by hand |
| Do not point it at a mirror directory | the cache logic and the mirror logic conflict |
| Not safe for parallel `init` runs | do not share one cache between concurrent jobs without care |

An escape hatch, `plugin_cache_may_break_dependency_lock_file = true`, lets the cache satisfy a package that is missing from the lock. It exists for teams that do not commit the lock file, and it produces lock entries that only fit your own platform. Leave it off.

## Installation methods

The default is `direct`: ask the origin registry, download from the URL it returns. The `provider_installation` block in the CLI config lets you add or replace methods:

| Method | Source | Needs |
|---|---|---|
| `direct` | the origin registry in the source address | network access |
| `filesystem_mirror` | a directory on disk | `path` |
| `network_mirror` | an HTTPS server that implements the mirror protocol | `url` ending in `/` |

Each method takes `include` and `exclude` patterns written as `hostname/namespace/type` (the hostname may be left out for the public registry). Exclusions win when both match.

```hcl
provider_installation {
  filesystem_mirror {
    path    = "/opt/terraform/providers"
    include = ["registry.terraform.io/hashicorp/*"]
  }

  network_mirror {
    url     = "https://tf-mirror.example.com/providers/"
    include = ["terraform.example.com/*/*"]
  }

  direct {
    exclude = ["registry.terraform.io/hashicorp/*", "terraform.example.com/*/*"]
  }
}
```

Here the HashiCorp providers come from disk, the in-house ones from the HTTPS mirror, and everything else directly from its registry. Terraform tries every method whose patterns match a provider and uses the newest version that satisfies the constraint. To use a mirror **exclusively**, remove `direct` or exclude the provider from it. If nothing matches, `init` says so:

```
Error: Failed to query available provider packages

Could not retrieve the list of available versions for provider
hashicorp/time: provider registry.terraform.io/hashicorp/time was not found
in any of the search locations
```

> **Note:** Only point `network_mirror` at servers you trust. TLS proves the server's identity, but a trusted-looking mirror can still serve a modified copy of a provider. This is why the lock file should hold the registry's checksums (see the previous module).

## Implied mirrors

If your CLI config has no `provider_installation` block, Terraform assumes some. It checks these directories as filesystem mirrors, and excludes any provider it finds there from the implied `direct` method:

| System | Directories |
|---|---|
| macOS | `~/.terraform.d/plugins`, `~/Library/Application Support/io.terraform/plugins`, `/Library/Application Support/io.terraform/plugins` |
| Linux | `~/.terraform.d/plugins`, `terraform/plugins` under the XDG data directory (default `~/.local/share/terraform/plugins`, `/usr/local/share/terraform/plugins`, `/usr/share/terraform/plugins`) |
| Windows | `%APPDATA%/terraform.d/plugins`, `%APPDATA%/HashiCorp/Terraform/plugins` |
| everywhere | `terraform.d/plugins` in the current working directory, if it exists |

The "exclude what I find" behaviour applies only to the implied block. Once you write your own `provider_installation`, you write the excludes yourself. This implied behaviour is what makes the in-house provider layout from the Requirements module work with no configuration.

## Directory layout of a mirror

A filesystem mirror is a tree whose path carries the metadata. Two layouts work:

```
registry.terraform.io/hashicorp/random/terraform-provider-random_3.9.1_linux_amd64.zip
registry.terraform.io/hashicorp/random/3.9.1/linux_amd64/
```

| Layout | Holds | Notes |
|---|---|---|
| **packed** | the registry's `.zip` file | Terraform unzips it for each directory |
| **unpacked** | the extracted files in `VERSION/TARGET/` | Terraform links to it instead of copying |

`TARGET` is `os_arch`, for example `darwin_arm64`.

## Offline workflow with `providers mirror`

You do not have to build that tree by hand. `terraform providers mirror` downloads what the configuration needs into a directory:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 118" role="img" aria-label="On a connected machine, terraform providers mirror pulls the provider packages from the registry into a mirror directory. The directory is copied to the isolated network. There, terraform init with a filesystem_mirror configuration reads it and never contacts the registry.">
    <defs><marker id="mirror-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 62H210" marker-end="url(#mirror-head)" />
    <path class="edge" d="M360 62H410" marker-end="url(#mirror-head)" />
    <path class="edge" d="M560 62H610" marker-end="url(#mirror-head)" />
    <text class="edge-label" x="185" y="48">pull</text>
    <text class="edge-label" x="385" y="48">copy</text>
    <text class="edge-label" x="585" y="48">read</text>
    <g class="node node--muted"><rect x="10" y="34" width="150" height="56" rx="8" /><text x="85" y="52">registry</text><text x="85" y="74">online</text></g>
    <g class="node node--proc"><rect x="210" y="34" width="150" height="56" rx="8" /><text x="285" y="52">providers</text><text x="285" y="74">mirror</text></g>
    <g class="node node--ok"><rect x="410" y="34" width="150" height="56" rx="8" /><text x="485" y="52">mirror</text><text x="485" y="74">directory</text></g>
    <g class="node node--call"><rect x="610" y="34" width="140" height="56" rx="8" /><text x="680" y="52">init, mirror</text><text x="680" y="74">only</text></g>
  </svg>
  <figcaption>Fetch once where there is network, install everywhere else from the copy</figcaption>
</figure>

```
$ terraform providers mirror -platform=linux_amd64 -platform=linux_arm64 /srv/tf-mirror

- Mirroring hashicorp/random...
  - Selected v3.9.1 to match dependency lock file
  - Downloading package for linux_amd64...
  - Package authenticated: signed
```

Options go **before** the target directory. The result:

```
registry.terraform.io/hashicorp/random/3.9.1.json
registry.terraform.io/hashicorp/random/index.json
registry.terraform.io/hashicorp/random/terraform-provider-random_3.9.1_linux_amd64.zip
```

The zip files are for a filesystem mirror. The `.json` index files make the same directory servable by any static web host as a network mirror; a filesystem mirror ignores them. You can run the command again with another `-platform` to add packages: it merges.

| Option | Effect |
|---|---|
| `-platform=OS_ARCH` | which platforms to download; default is only the machine you run on |
| `-lock-file=false` | ignore the lock file when choosing versions |

Point `init` at the mirror with a CLI config like `filesystem_mirror { path = "/srv/tf-mirror" }`. Two things go wrong in practice:

- **The platform is missing.** If the mirror lacks a package for the machine that runs `init`, you get `Provider ... does not have a package available for your current platform, darwin_arm64`. Mirror every platform you use.
- **The lock file is incomplete.** Installing from a mirror produces `Installed hashicorp/random v3.9.1 (unauthenticated)` and a lock entry with only the local platform's `h1:` hash. `init` warns about it. Fix it by running `terraform providers lock -platform=...` against the registry from a connected machine and committing the result.

## The mirror protocol, briefly

A network mirror is a static file tree under the `url` you configure:

| Request | Answers |
|---|---|
| `HOSTNAME/NAMESPACE/TYPE/index.json` | which versions exist |
| `HOSTNAME/NAMESPACE/TYPE/VERSION.json` | download URLs for each platform of one version |

`HOSTNAME` is the **provider's** origin host, so one mirror can serve providers from many registries. It answers `404` for a provider it does not have. A real registry (the origin of a provider address) is a different protocol: it also does service discovery and returns signing keys, which a mirror does not.

> **Key idea:** Turn on `plugin_cache_dir` to download each provider once per machine, and use `providers mirror` with a `filesystem_mirror` or `network_mirror` when `init` must not reach the registry; then fix the lock file with `providers lock`.
