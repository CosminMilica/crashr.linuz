---
title: "Provider cache"
order: 3
level: tg-scale
summary: "Why 50 units should not download the same provider 50 times, how the automatic cache directory and the provider cache server fix it, and which one to use."
topics: ["provider cache", "TF_PLUGIN_CACHE_DIR", "--provider-cache", "providers lock"]
takeaways:
  - "Every unit runs its own `init`, so without a cache each one stores its own large provider copy."
  - "With OpenTofu 1.10 or later, Terragrunt sets a shared cache directory automatically, and units hold symlinks into it."
  - "The provider cache server is off by default; enable it with `--provider-cache` or `TG_PROVIDER_CACHE=1`."
  - "Use the server for Terraform, older OpenTofu, very large trees or NFS caches; for one unit it may cost more than it saves."
  - "Generate lock files for every team platform with `providers lock -platform=...` flags."
---

## The cost of many units

Every unit runs its own `init`, and `init` downloads each provider into the unit's own `.terraform` directory. Providers are big. The `aws` provider is about 180 MB as a download and over 800 MB unpacked. With 50 units that use it, a fresh checkout pulls 9 GB and writes more than 40 GB, instead of 180 MB and 830 MB for one copy.

You can see the effect with a small provider. Three units, all using the `random` provider, no cache:

```console
$ terragrunt run --all init
$ du -sh app/.terragrunt-cache db/.terragrunt-cache
 17M	app/.terragrunt-cache
 17M	db/.terragrunt-cache
```

Each unit keeps its own 17 MB copy. Terragrunt has two ways to keep one.

OpenTofu and Terraform have a plugin cache of their own (`plugin_cache_dir`), but it was not made for parallel runs: when many `tofu` processes write to it at once, they overwrite each other, and `init` can fail with `Failed to install provider`. Both Terragrunt features below exist to make a shared cache safe under `run --all`.

## The automatic cache directory

With OpenTofu 1.10 or later, Terragrunt turns on OpenTofu's own shared cache for you. It sets `TF_PLUGIN_CACHE_DIR` to one directory and OpenTofu 1.10+ handles parallel access to it safely. There is nothing to configure:

```console
$ terragrunt run --all init
... [db]    tofu: - Installing hashicorp/random v3.9.1 to the shared cache directory...
... [app]   tofu: - Installing hashicorp/random v3.9.1 to the shared cache directory...
$ du -sh app/.terragrunt-cache
 32K	app/.terragrunt-cache
$ du -sh ~/Library/Caches/terragrunt/providers
 17M	.../Library/Caches/terragrunt/providers
```

Now the unit's directory is 32 KB: its `.terraform/providers/...` entry is a symbolic link into the shared directory, which holds one copy.

| Platform | Default cache directory |
|---|---|
| Linux | `$HOME/.terragrunt-cache/providers` |
| macOS | `$HOME/Library/Caches/terragrunt/providers` |
| Windows | `%LocalAppData%\terragrunt\providers` |

Change it with `--provider-cache-dir` (`TG_PROVIDER_CACHE_DIR`). Switch the feature off for a run with `--no-auto-provider-cache-dir` (`TG_NO_AUTO_PROVIDER_CACHE_DIR`), for example to test a clean download. It only works with OpenTofu 1.10 or newer; with Terraform or an older OpenTofu it silently does nothing.

## The provider cache server

Terragrunt's other mechanism is a small registry server that it starts on your machine for the duration of one command. It is off by default; turn it on with a flag or a variable:

```bash
terragrunt run --all --provider-cache apply
TG_PROVIDER_CACHE=1 terragrunt run --all apply
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 200" role="img" aria-label="Provider cache server flow. Each unit's init asks the local cache server for providers instead of the registry. The server downloads each provider once from the remote registry into the cache directory. Terragrunt then runs init a second time and every unit gets a symbolic link to the cached copy.">
    <defs><marker id="pc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="150" height="50" rx="8" /><text x="76" y="40">unit app</text></g>
    <g class="node node--proc"><rect x="1" y="75" width="150" height="50" rx="8" /><text x="76" y="105">unit db</text></g>
    <g class="node node--proc"><rect x="1" y="140" width="150" height="50" rx="8" /><text x="76" y="170">unit cache</text></g>
    <g class="node node--call"><rect x="251" y="65" width="170" height="70" rx="8" /><text x="336" y="92">cache server</text><text x="336" y="116">localhost</text></g>
    <g class="node node--muted"><rect x="561" y="10" width="180" height="50" rx="8" /><text x="651" y="40">remote registry</text></g>
    <g class="node node--ok"><rect x="561" y="140" width="180" height="50" rx="8" /><text x="651" y="170">cache directory</text></g>
    <path class="edge" d="M151 35L251 85" marker-end="url(#pc-head)" />
    <path class="edge" d="M151 100H251" marker-end="url(#pc-head)" />
    <path class="edge" d="M151 165L251 115" marker-end="url(#pc-head)" />
    <path class="edge" d="M421 85L561 40" marker-end="url(#pc-head)" />
    <path class="edge" d="M421 115L561 160" marker-end="url(#pc-head)" />
    <text class="edge-label" x="206" y="22">1 init</text>
    <text class="edge-label" x="500" y="52">2 once</text>
    <text class="edge-label" x="500" y="172">3 store</text>
  </svg>
  <figcaption>All units ask the local server. The server fetches each provider once and the units link to the stored copy</figcaption>
</figure>

How one run goes:

1. Terragrunt starts the server on `localhost` and writes a local CLI config for each unit that points the registry at it. The config is merged with your own `.tofurc` or `.terraformrc`.
2. Before the real `init`, Terragrunt calls `tofu init`. The server downloads each provider from the remote registry (checking hashes and signatures), unpacks it into the cache directory, and answers `423 Locked`. That answer is deliberate: OpenTofu must not download anything itself, the call only asks the server to cache.
3. Terragrunt runs `init` again. Every provider is now in the cache and the unit gets a link in a moment.
4. Where a unit has no lock file, Terragrunt writes `.terraform.lock.hcl` from what the server saw, because without one OpenTofu would ignore the cache.

```console
$ terragrunt run --all --provider-cache init
INFO   Terragrunt Cache server is listening on 127.0.0.1:60671
INFO   [app] Caching terraform providers for ...
INFO   Cached registry.opentofu.org/hashicorp/random v3.9.1 (self-signed)
$ du -sh app/.terragrunt-cache
 36K	app/.terragrunt-cache
```

The server only caches providers from `registry.terraform.io` and `registry.opentofu.org` by default. Add more with `--provider-cache-registry-names` (`TG_PROVIDER_CACHE_REGISTRY_NAMES`, comma separated). A provider that is not on any registry for your platform, such as an old build compiled by hand, is picked up from the user plugins directory, `~/.terraform.d/plugins`.

Other flags rarely need changing:

| Flag | Default | Use |
|---|---|---|
| `--provider-cache-dir` | the user cache directory above | reuse an existing `plugin_cache_dir` folder |
| `--provider-cache-hostname` | `localhost` | bind another address |
| `--provider-cache-port` | random free port | fix the port |
| `--provider-cache-token` | random | the secret that stops other programs from using your server |

### Lock files for several platforms

When you generate the lock file in CI for the laptops of your team, ask for every platform:

```bash
terragrunt run --provider-cache -- providers lock -platform=linux_amd64 -platform=darwin_arm64
```

## Which one

| Situation | Use |
|---|---|
| OpenTofu 1.10 or newer, normal repository | nothing: the automatic cache directory is on |
| Terraform, or OpenTofu older than 1.10 | the provider cache server |
| a very large number of units, and lock contention on the shared directory slows `init` | the provider cache server |
| the cache directory lives on a shared NFS mount | the provider cache server |
| a single `terragrunt plan` | usually neither matters; starting the server can cost more than it saves |

> **Note:** The server pays off in commands that run many `tofu` processes (`--all`, `--graph`). For one unit, measure before you switch it on. If you use `--parallelism` with a plugin cache but without the server, `init` is run one unit at a time.

> **Key idea:** One provider copy per machine, not per unit. With OpenTofu 1.10 or later Terragrunt sets up a shared cache directory by itself; for Terraform, older OpenTofu or very large trees, switch on the provider cache server with `--provider-cache`.
