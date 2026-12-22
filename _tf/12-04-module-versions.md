---
title: "Versions"
order: 4
level: modules
summary: "Pin and upgrade modules on purpose: version constraints for registries, tags and hashes for Git, what init -upgrade does, and what the lock file does not cover."
topics: ["version", "ref", "init -upgrade", "modules.json"]
takeaways:
  - "An unpinned module moves under you: the registry returns the newest release and Git returns the default branch tip."
  - "Registry: `version = \"~> 5.1\"` allows 5.1 up to below 6.0; `~> 5.1.2` allows only bug fixes."
  - "Git: pin a tag, or a full commit hash for third-party code; a branch is for development only."
  - "`.terraform.lock.hcl` covers providers only; modules are pinned just by what you write in `source` and `version`."
  - "`init -upgrade` takes a newer fitting release; `terraform modules` lists each call's source and version for audits."
---

## Unpinned means moving

A module is code that runs with your credentials. If its address does not name a version, the code you get depends on the day you run `init`: the registry returns its newest release, a Git source returns the tip of the default branch. A new release of a module you did not write can then change your next plan.

Each source type pins in its own way:

| Source | How to pin | Example |
|---|---|---|
| registry | `version` argument with a constraint | `version = "~> 5.1"` |
| Git, GitHub, Bitbucket | `?ref=` with a tag or a commit hash | `?ref=v1.2.0` |
| archive, bucket | a file name that contains the version | `net-1.2.0.zip` |
| local path | nothing: it always matches the caller's own code | `./modules/app` |

## Registry versions

Registry modules follow Semantic Versioning, `MAJOR.MINOR.PATCH`: a major change may break callers, a minor one adds features, a patch fixes bugs. The `version` argument takes the same constraint strings as provider versions:

```hcl
module "net" {
  source  = "example-corp/net/aws"
  version = "~> 5.1"
}
```

| Constraint | Allows | Use it when |
|---|---|---|
| `"5.1.2"` | exactly that release | you want no surprise at all |
| `"~> 5.1"` | `5.1` and up, below `6.0` | you trust the author not to break a major version |
| `"~> 5.1.2"` | `5.1.2` and up, below `5.2` | you only want bug fixes |
| `">= 5.0, < 6.0"` | any `5.x` | same as `~> 5.0`, spelled out |
| no `version` | the newest release | never, in a root module |

Terraform picks the **newest** release that fits. If an installed copy already fits, `init` keeps it; to move to a newer release that still fits the constraint, run `terraform init -upgrade`. To move past the constraint, edit it first.

The same freedom is a risk for **module authors**: the constraint a library module places on its own dependencies should be loose (a minimum, `>= 5.0`), and the root module should be the one that is strict. The providers lesson says the same for provider versions.

## Git versions: tags and hashes

Git sources have no `version` argument. The `ref` takes a tag, a branch or a commit:

```hcl
module "net" {
  source = "git::https://example.com/terraform-aws-net.git?ref=v1.2.0"
}

module "storage" {
  source = "git::https://example.com/terraform-aws-storage.git?ref=51d462976d84fdea54b47d80dcabbf680badcdb8"
}
```

| `ref` | Moves? | Verdict |
|---|---|---|
| branch (`main`) | yes, with every commit | development only |
| tag (`v1.2.0`) | only if someone force-moves the tag | normal choice; fine inside a company |
| full commit hash | never | best for third-party code you do not control |

The difference is easy to see with a branch. After `init`, a new commit on the branch changes nothing, because the clone is already there. Only `init -upgrade` fetches it, and the plan then shows an output changing for no reason in your own code:

```
$ terraform init -upgrade
Upgrading modules...

$ terraform plan
Changes to Outputs:
  ~ message = "hi from web-charming-corgi" -> "howdy from web-charming-corgi"
```

With a tag, the same sequence shows no change until you edit the `ref` yourself.

## Upgrading on purpose

An upgrade is a change like any other: it goes through a branch and a plan.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 92" role="img" aria-label="Five steps to upgrade a module: edit the version or ref, run init upgrade, run plan, review the plan like any code change, then apply. A failed review leads back to editing the version.">
    <defs><marker id="mv2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 25H161" marker-end="url(#mv2-head)" />
    <path class="edge" d="M301 25H321" marker-end="url(#mv2-head)" />
    <path class="edge" d="M461 25H481" marker-end="url(#mv2-head)" />
    <path class="edge" d="M621 25H641" marker-end="url(#mv2-head)" />
    <g class="node node--proc"><rect x="1" y="5" width="140" height="40" rx="8" /><text x="71" y="25">edit version</text></g>
    <g class="node node--proc"><rect x="161" y="5" width="140" height="40" rx="8" /><text x="231" y="25">init -upgrade</text></g>
    <g class="node node--proc"><rect x="321" y="5" width="140" height="40" rx="8" /><text x="391" y="25">plan</text></g>
    <g class="node node--call"><rect x="481" y="5" width="140" height="40" rx="8" /><text x="551" y="25">review plan</text></g>
    <g class="node node--ok"><rect x="641" y="5" width="100" height="40" rx="8" /><text x="691" y="25">apply</text></g>
    <path class="edge" d="M551 45V75H71V45" marker-end="url(#mv2-head)" />
    <text class="edge-label" x="311" y="68">surprise: pin back or fix the caller</text>
  </svg>
  <figcaption>The plan is the changelog you can trust: it lists what the new module version will really do</figcaption>
</figure>

For a major version, read the module's release notes first. Typical breaking changes are renamed or removed inputs, renamed outputs, and resources that now have new addresses. If the author kept `moved` blocks, the plan shows moves; if not, it shows destroys, and you should stop.

## What the lock file does not cover

`.terraform.lock.hcl` records **providers** only. It never lists modules, so committing the lock file does not freeze them. The only pin a module has is the one you wrote in `source` and `version`. Everything about pinning third-party code applies: see [Dependency chain]({{ site.baseurl }}{% link _cicd/15-04-dependency-chain.md %}) for why unpinned dependencies are an attack path, and use a commit hash for modules from outside your company.

## What init recorded

`init` writes `.terraform/modules/modules.json`, one entry per module call, with the source as written and the directory where the code now lives:

```
{"Modules":[
  {"Key":"","Source":"","Dir":"."},
  {"Key":"greeter","Source":"git::...//modules/greeter?ref=v1.0.0","Dir":".terraform/modules/greeter/modules/greeter"}
]}
```

The file is internal, and the `.terraform` directory is not committed. Terraform 1.10 and later has a command for audits: `terraform modules` prints every declared module with its key, source and version (`-json` gives the same as data with a `format_version` field), which is handy for a policy check that no call is unpinned.

> **Key idea:** A module is pinned only by what you write in its address: a `version` constraint for a registry, a tag or full hash in `ref` for Git. The lock file does not cover modules, a branch moves under you on `init -upgrade`, and an upgrade is a normal change that you plan and review.
