---
title: "Trust & inspection"
order: 8
level: providers
summary: "How providers are signed and verified, the registry protocol, private registries, development overrides, and the commands that show what you have installed."
topics: ["signing", "registry protocol", "providers schema", "dev_overrides"]
takeaways:
  - "A provider is an executable running with your credentials, so installing one is a supply-chain decision."
  - "Registry providers are signed by HashiCorp, a partner or the author and `init` verifies it; a hand-copied binary is not checked."
  - "The signature protects the download and the lock file protects the version over time."
  - "Credentials for a private registry go in `credentials` blocks or `TF_TOKEN_terraform_example_com`; in CI use the variable."
  - "`dev_overrides` skips version and checksum checks, for provider development only; `providers schema -json` shows what runs."
---

## A provider is code you run

A provider is an executable that Terraform starts on your machine or in your CI job, with whatever credentials that job has. Installing one is therefore a supply-chain decision, the same kind as adding a library. The general ideas are in [Integrity & visibility]({{ site.baseurl }}{% link _cicd/16-06-integrity-and-visibility.md %}); this module covers the parts that Terraform provides.

## Signatures

Every provider you install from a registry is signed, and Terraform checks the signature during `init`. There are three kinds:

| Signed by | Who stands behind it | What Terraform can verify |
|---|---|---|
| **HashiCorp** | HashiCorp builds, signs and supports it | the key is known to Terraform |
| **A trusted partner** | a third party builds and signs; HashiCorp checked who owns the key | a chain of trust to that key |
| **The author** (self-signed) | a third party | the signature is valid, but nothing says who holds the key |

`init` prints the result: `Installed hashicorp/random v3.9.1 (signed, key ID 0C0AF313E5FD9F80)`. For a self-signed provider you may want to look the fingerprint up yourself before you commit the lock file.

Two limits to remember:

- Terraform authenticates only providers that come **from a registry**. A binary you copy into a directory is not checked.
- You cannot install an unsigned binary from a registry. You can install one by hand, and then the vetting is your job.

The signature protects the download. The lock file protects the version over time. Together they give you: signed at first install, unchanged ever after.

## What a registry does

When `init` needs `hashicorp/random`, it talks to the registry named in the source address in four steps:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 112" role="img" aria-label="Terraform init asks the registry host for its service discovery document, which gives the base URL of providers.v1. It then lists the available versions, picks the newest one that matches the constraint, asks for the download package for its platform, and verifies the checksum list and its signature before installing.">
    <defs><marker id="trust-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 56H210" marker-end="url(#trust-head)" />
    <path class="edge" d="M375 56H410" marker-end="url(#trust-head)" />
    <path class="edge" d="M575 56H610" marker-end="url(#trust-head)" />
    <g class="node node--muted"><rect x="10" y="28" width="165" height="56" rx="8" /><text x="92" y="46">1 discovery</text><text x="92" y="68">providers.v1</text></g>
    <g class="node node--proc"><rect x="210" y="28" width="165" height="56" rx="8" /><text x="292" y="46">2 versions</text><text x="292" y="68">list, match</text></g>
    <g class="node node--proc"><rect x="410" y="28" width="165" height="56" rx="8" /><text x="492" y="46">3 package</text><text x="492" y="68">os and arch</text></g>
    <g class="node node--ok"><rect x="610" y="28" width="140" height="56" rx="8" /><text x="680" y="46">4 verify</text><text x="680" y="68">install</text></g>
  </svg>
  <figcaption>The registry protocol: discover, list, find the package, verify</figcaption>
</figure>

| Step | What happens |
|---|---|
| Discovery | Terraform fetches a small document from the host; it gives the base URL for the `providers.v1` service |
| Versions | the registry lists versions; Terraform picks the newest that fits the constraints and the lock |
| Package | the answer for one version, OS and architecture holds the download URL, the checksum list, its signature and the public signing keys |
| Verify | Terraform checks the checksum of the zip, the signature of the checksum list, and the lock file |

You only need this when you run a **private registry**: a service that implements these endpoints at your own hostname, so that `terraform.example.com/team/cloud` works with no extra configuration. For one or two in-house providers a mirror (previous module) is much less work.

## Private registries and credentials

Terraform sends credentials only on the first request to a registry host. That request returns follow-up URLs for the download and the checksum files, which are not authenticated by default. The public registry needs none. If your registry protects those URLs, put the credentials in a `.netrc` file in your home directory (override with the `NETRC` variable).

Tokens for the registry's own API go in the CLI config:

```hcl
credentials "terraform.example.com" {
  token = "example-token-value"
}
```

or in an environment variable named after the host, with dots turned into underscores: `TF_TOKEN_terraform_example_com`. The variable wins over the file. In CI always use the variable from a secret store, never a file in the repository.

## Development overrides

When you build a provider yourself, you want to test an unreleased binary without versions and checksums. The `dev_overrides` block in the CLI config does that:

```hcl
provider_installation {
  dev_overrides {
    "hashicorp/null" = "/home/dev/tmp/terraform-provider-null"
  }

  direct {}
}
```

For the named providers, Terraform skips the version and checksum checks and looks for the executable in that directory. Rules:

- Providers that are not listed still need an installation method, so keep `direct {}` (or a mirror).
- Use a separate file and set `TF_CLI_CONFIG_FILE` for the shell where you develop. Do not put it in your normal `~/.terraformrc`.
- It is for provider development only. To use released providers from disk, use a mirror.

## Looking inside

| Command | Shows |
|---|---|
| `terraform providers` | the providers each module requires, as a tree |
| `terraform version` | Terraform's version and the provider versions installed in this directory |
| `terraform providers schema -json` | the full schema of every provider: settings, resources, data sources and functions |

```
$ terraform version
Terraform v1.17.3
on darwin_arm64
+ provider registry.terraform.io/hashicorp/random v3.6.3
```

The schema output is for tools: editors, linters and documentation generators read it. You can also explore it with `jq`:

```
$ terraform providers schema -json | jq '.provider_schemas | keys'
[
  "registry.terraform.io/hashicorp/random"
]

$ terraform providers schema -json \
    | jq -c '.provider_schemas["registry.terraform.io/hashicorp/random"].resource_schemas.random_pet.block.attributes | keys'
["id","keepers","length","prefix","separator"]
```

The result has a `format_version` field. Versions from 1.0 up to 2.0 stay backward compatible, so readers should ignore keys they do not know and refuse a new major version.

> **Key idea:** Registry providers are signed and Terraform verifies them on install, but the signer is only as trustworthy as you judge it to be; pin the result in the lock file and use `providers`, `version` and `providers schema` to see exactly what runs.
