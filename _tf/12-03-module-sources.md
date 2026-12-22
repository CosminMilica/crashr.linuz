---
title: "Sources"
order: 3
level: modules
summary: "Every place a module can come from: local paths, registries, Git, archives and buckets, how a source address is built, and what init does with it."
topics: ["source", "registry address", "git ref", "subdirectory"]
takeaways:
  - "`init` resolves `source` once and copies remote modules into `.terraform/modules/`; plan and apply never fetch."
  - "Local paths must start with `./` or `../`, and are used in place, so they always match the caller."
  - "A Git source reads as `git::URL//subdir?ref=TAG`: the double slash picks a subdirectory, `ref` pins a tag or commit."
  - "A branch in `ref` is not a version; it only moves on `init -upgrade`, so pin tags or commits."
  - "Never put a token in the source URL; use SSH keys, credential helpers, `.netrc` or the CLI config."
---

## What `source` does

The `source` argument tells `terraform init` where to get the module's code. Init copies it into `.terraform/modules/` (except for local paths, which are used where they are) and records what it did in `.terraform/modules/modules.json`. Every other command reads the copy, so a module is never fetched during plan or apply.

Two rules hold for every kind of source:

- It must be a **literal string** or an expression made only of values known at init time (see "Variables in a source" below). It cannot depend on a resource or a data source.
- If you change `source` (or `version`), you must run `init` again. Until you do, every command stops:

```
Error: Module source has changed

  on main.tf line 2, in module "greeter":
   2:   source = "git::...//modules/greeter?ref=v1.1.0"

The source address was changed from "git::...?ref=v1.0.0" to
"git::...?ref=v1.1.0" since this module was installed. Run "terraform init"
to install all modules required by this configuration.
```

## The source types

| Kind | Looks like | Use it for |
|---|---|---|
| local path | `./modules/app`, `../shared/net` | code in the same repository |
| registry | `hashicorp/consul/aws` | published, versioned modules (public or private) |
| GitHub | `github.com/org/repo`, `git@github.com:org/repo.git` | a module in a GitHub repository |
| Bitbucket | `bitbucket.org/org/repo` | the same on Bitbucket (public repositories only, for this short form) |
| Git | `git::https://host/repo.git`, `git::ssh://git@host/repo.git` | any other Git server |
| Mercurial | `hg::https://host/repo` | the same for Mercurial (rare) |
| HTTP URL | `https://example.com/net.zip` | an archive on a web server |
| S3 / GCS | `s3::https://s3-eu-west-1.amazonaws.com/bucket/net.zip`, `gcs::https://www.googleapis.com/storage/v1/bucket/net.zip` | archives kept in a bucket |

**Local paths** must start with `./` or `../`, so Terraform can tell them from a registry address. They are not copied and not versioned: they always match the caller. An **absolute** path (`/home/me/modules/app`) is not a local path. Terraform copies it like a remote package, and it ties the configuration to one machine, so do not use it.

A plain `github.com/...` address is shorthand for a Git source over HTTPS, and `git@github.com:...` is the same over SSH. Both take every Git option below.

## Reading a Git source

A Git source has up to four parts, and the order is fixed:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>git::</code><small>forced getter</small></span>
    <span class="part part--1"><code>https://example.com/net.git</code><small>repository URL</small></span>
    <span class="part part--2"><code>//modules/vpc</code><small>subdirectory</small></span>
    <span class="part part--3"><code>?ref=v1.2.0</code><small>revision</small></span>
  </div>
  <figcaption>The subdirectory comes before the query string, never after it</figcaption>
</figure>

| Part | Meaning |
|---|---|
| `git::` | tells Terraform to use Git whatever follows (needed for any URL that is not a GitHub shorthand) |
| URL | any URL Git can clone; `ssh://` form is recommended for SSH |
| `//path` | the module lives in a subdirectory of the repository; the double slash separates repository from path |
| `?ref=` | a tag, a branch or a full commit hash; without it you get the default branch |
| `?depth=1` | add it to make a shallow clone: faster for large repositories (the history is cut to one commit) |

Terraform clones the **whole** repository and then reads the module from the subdirectory. A module there can therefore call a sibling with a relative path, `../other`, and it will resolve inside the same clone.

Run for real against a throwaway local repository, a call with a subdirectory and a tag looks like this after `init`:

```
- greeter in .terraform/modules/greeter/modules/greeter
```

`.terraform/modules/greeter` holds the clone, and the module is the `modules/greeter` folder inside it. Combine options with `&`: `?depth=1&ref=v1.2.0`.

> **Note:** A branch name in `ref` is not a version. After the first `init`, the clone stays as it is. Terraform fetches the branch again only when you run `init -upgrade`, and then the module can change between two plans of the same code. Pin tags or commit hashes.

## Registry addresses

A registry address has three parts, plus an optional host in front:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>app.terraform.io</code><small>hostname (optional)</small></span>
    <span class="part part--1"><code>example-corp</code><small>namespace</small></span>
    <span class="part part--2"><code>k8s-cluster</code><small>name</small></span>
    <span class="part part--3"><code>azurerm</code><small>system</small></span>
  </div>
  <figcaption>Without a hostname the public registry is used: <code>hashicorp/consul/aws</code> means <code>registry.terraform.io/hashicorp/consul/aws</code></figcaption>
</figure>

| Part | Meaning |
|---|---|
| hostname | which registry; omit it for the public one, name it for a private registry |
| namespace | owner: a person or organization |
| name | the module, usually the concept it builds |
| system | the platform it targets, often the provider (`aws`, `azurerm`, `google`) |

Registry sources are the only ones that accept a `version` argument (next lesson). A private registry usually needs a token, which you put in the CLI configuration file under the same hostname as in the address. The registry protocol itself is in the publishing lesson.

## Archives and buckets

An `https://` URL that ends in a known archive extension (`.zip`, `.tar.gz`, `.tgz`, `.tar.bz2`, `.tbz2`, `.tar.xz`, `.txz`) is downloaded and unpacked. If the extension is unusual, add `?archive=zip` (or another format). If the URL has no archive extension at all, Terraform asks the server: it sends a GET request with `terraform-get=1` added, and looks for the real address in an `X-Terraform-Get` response header, or in a `<meta name="terraform-get" content="...">` tag of an HTML answer. That is how "vanity" URLs work.

`s3::` and `gcs::` sources are archives in a bucket. Terraform uses the same ambient credentials as the cloud tools (environment variables, a credentials file, or the instance's role).

To use a subdirectory of an archive, put `//path` after the archive name: `https://example.com/net.zip//modules/vpc`.

## Credentials

Sources use whatever the machine already has, and nothing else:

| Source | Authenticates with |
|---|---|
| Git over SSH | your SSH agent or keys |
| Git over HTTPS | the Git credential helper |
| HTTP URL | a `.netrc` file in your home directory (or the file named by `NETRC`) |
| S3 / GCS | the usual cloud credential chain of that provider |
| private registry | a token under `credentials "<host>"` in the CLI configuration |

In a pipeline that means the runner must hold these credentials, and nothing in the module address should contain a secret. Never write a token into the URL: it lands in `modules.json`, in logs and in Git history.

## Variables in a source

A source is read before any provider runs and before any value is planned, so it cannot use ordinary variables. Terraform 1.17 lets you build `source` and `version` from constant input variables and locals that use only them. Mark each such variable with `const = true`, which promises that its value is known when the configuration is loaded:

```hcl
variable "module_repo" {
  type  = string
  const = true
}

variable "module_ref" {
  type  = string
  const = true
}

locals {
  net_source = "git::https://example.com/${var.module_repo}.git?ref=${var.module_ref}"
}

module "net" {
  source = local.net_source
}
```

Terraform evaluates these variables during `init`, so their values must be available there: give them a default or pass them with `-var` or a variable file when you run `init`, and again later.

> **Note:** OpenTofu accepts variables in `source` without `const`. Code written for Terraform 1.17 with `const = true` is not portable to a tool that does not know that argument, so keep the sources literal if you use both tools.

> **Key idea:** `source` is resolved once by `init`: local paths are used in place, everything else is copied into `.terraform/modules`; a Git source reads as URL, `//subdirectory`, `?ref=`, and a registry address as namespace, name and system.
