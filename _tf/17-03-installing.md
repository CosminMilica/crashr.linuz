---
title: "Installing"
order: 3
level: terragrunt
summary: "Install Terragrunt next to OpenTofu or Terraform: install script, release archive with checksum check, package managers and pinned versions in a tool manager."
topics: ["install", "checksum", "mise", "version pinning"]
takeaways:
  - "Install two things: Terragrunt and OpenTofu or Terraform; Terragrunt does nothing alone."
  - "Check your OpenTofu or Terraform version against the compatibility table; only tested versions are promised."
  - "Verify downloads with `SHA256SUMS` and the signature, because the binary runs with your cloud credentials."
  - "Pin both Terragrunt and OpenTofu in a `.tool-versions` file so laptops and CI run the same tools."
  - "With both `tofu` and `terraform` installed, the first on `PATH` wins, so set `TG_TF_PATH` in pipelines."
---

## Two programs, not one

Terragrunt is a single binary, but it is useless alone: it needs `tofu` or `terraform` to do the work. So an install is always two steps: the IaC tool (see the first section of this course) and Terragrunt.

Terragrunt supports a range of OpenTofu and Terraform versions. The range is published as a compatibility table with the minimum Terragrunt version for each OpenTofu or Terraform release line, and it is also served as JSON by the documentation site. Two points from that page matter in practice:

- the table lists the versions the project tests in its CI; older and newer ones often work too, but nobody promised it;
- for Terraform versions after the licence change (1.6 and later), core features work, but support for features specific to those Business Source License releases is not guaranteed.

## Ways to install

| Route | Command or action | Use it when |
|---|---|---|
| Install script | <code>curl -sSfL --proto '=https' --tlsv1.2 https://terragrunt.com/install &#124; bash</code> | quick start on Linux or macOS |
| Release archive | download the archive for your OS and CPU from the project's releases page, verify, put the binary on `PATH` | CI images, air-gapped hosts, full control |
| Package manager | `brew install terragrunt`, `choco install terragrunt`, `pacman -S terragrunt` and others | a laptop; packages are made by third parties and may lag behind the newest release |
| Tool manager | mise or asdf, with a version pinned in a file in the repository | teams: everyone and CI get the same version |
| From source | `go install` in a clone of the repository | you build a branch or a patch |

The script puts the binary in `~/.terragrunt/bin` and prints the line to add to your shell startup file when that directory is not yet on `PATH`. To install straight into a directory that is already on `PATH`, pass `-d`:

```
curl -sSfL --proto '=https' --tlsv1.2 https://terragrunt.com/install | bash -s -- -d /usr/local/bin
```

Piping a script from the network into a shell runs code you have not read. If that bothers you, download it first, read it, then run it:

```
curl -sSfL --proto '=https' --tlsv1.2 -o install.sh https://terragrunt.com/install
less install.sh
bash install.sh
```

Confirm the result with `terragrunt --version`.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 174" role="img" aria-label="Install flow: get the archive or script, verify the SHA256 checksum and signature, put the binary on PATH, then run terragrunt --version. OpenTofu or Terraform must already be on PATH.">
    <defs><marker id="in-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">get binary</text></g>
    <g class="node node--call"><rect x="211" y="20" width="150" height="40" rx="8" /><text x="286" y="40">verify</text></g>
    <g class="node node--proc"><rect x="421" y="20" width="150" height="40" rx="8" /><text x="496" y="40">on PATH</text></g>
    <g class="node node--ok"><rect x="631" y="20" width="110" height="40" rx="8" /><text x="686" y="40">--version</text></g>
    <g class="node node--muted"><rect x="421" y="110" width="320" height="40" rx="8" /><text x="581" y="130">tofu or terraform on PATH</text></g>
    <path class="edge" d="M152 40H209" marker-end="url(#in-head)" />
    <path class="edge" d="M362 40H419" marker-end="url(#in-head)" />
    <path class="edge" d="M572 40H629" marker-end="url(#in-head)" />
    <path class="edge" d="M581 109V62" marker-end="url(#in-head)" />
    <text class="edge-label" x="76" y="90">download</text>
    <text class="edge-label" x="286" y="90">checksum</text>
  </svg>
  <figcaption>Terragrunt needs its own binary and an OpenTofu or Terraform binary that it can find</figcaption>
</figure>

## Verify what you download

A binary from a release page is code that will run with your cloud credentials, so check it. Each release ships a `SHA256SUMS` file, a signature for it (`SHA256SUMS.gpgsig`) and a Sigstore bundle. The minimum is the checksum:

```
sha256sum terragrunt_linux_amd64.tar.gz
grep terragrunt_linux_amd64.tar.gz SHA256SUMS
```

The two hashes must match (on macOS use `shasum -a 256`). The signature proves that the checksum file itself comes from the project. Compare the key fingerprint with the one the install page publishes before you trust a key you just imported.

Releases from version 1.1.0 on are also **immutable**: once published, a release and its files cannot be replaced, and each has a signed attestation. If you use the GitHub CLI you can check both facts:

```
gh release verify v1.1.0 --repo gruntwork-io/terragrunt
gh release verify-asset v1.1.0 terragrunt_darwin_arm64.tar.gz --repo gruntwork-io/terragrunt
```

The install script does the checksum and signature checks for you. Why every downloaded tool is part of your software supply chain is covered in [The chain]({{ site.baseurl }}{% link _ctr/12-01-the-chain.md %}).

## Pin versions

Different Terragrunt or OpenTofu versions on two machines produce different plans, different lock files and "works on my laptop" bugs. Pin both in a file in the repository, and let every developer and the CI job install from it. With asdf or mise that is a `.tool-versions` file:

```
terragrunt 1.2.4
opentofu 1.12.6
```

The general reasons and the habits for keeping pinned tools current are in [Versions]({{ site.baseurl }}{% link _cicd/05-02-versions.md %}).

> **Note:** If both `tofu` and `terraform` are installed, Terragrunt takes the first one it finds on `PATH`. In a repository that uses one of them, set `TG_TF_PATH` in the environment of your pipeline so the choice is explicit.

> **Key idea:** Install two things, Terragrunt and OpenTofu or Terraform. Verify the download, and pin both versions in a file in the repository so laptops and CI run the same tools.
