---
title: "Repository layout"
order: 7
level: tg-in-practice
summary: "Where things go in a Terragrunt repository: live and catalog, one directory level per account, region and environment, shared files read from above, and the files around the code."
topics: ["live", "catalog", "account.hcl", "find_in_parent_folders"]
takeaways:
  - "Keep `catalog` (what can be deployed) apart from `live` (what is deployed); with two repos, promote by editing a `?ref=` version."
  - "Use one directory level per question (account, region, environment), each with a small file that `root.hcl` reads from above."
  - "The path is the state key and the permission boundary, so renaming a directory is a state migration; choose names early."
  - "Exclude the catalog with `!./catalog/**` in `.terragrunt-filters`, since templates only work once generated."
  - "Pin `terragrunt` and `tofu` in `mise.toml` so laptops and the pipeline agree."
---

## Two kinds of code

The journey ended with two directories, and the split between them is the most important rule of the layout:

| | `catalog` | `live` |
|---|---|---|
| holds | what can be deployed: modules, unit templates | what is deployed: stack files, one per environment |
| changes | on release, with a version | on every deployment |
| a change means | a new capability exists | something runs now |
| reviewed by | the people who own the pattern | the people who own the environment |

They can sit side by side in one repository, as in this section, or in two. With two repositories the live code points at the catalog by version, so promoting a change is an edit to a version string:

```hcl
unit "role" {
  source = "github.com/acme/infra-catalog//units/role?ref=v1.4.0"
  path   = "role"

  values = {
    env         = "staging"
    assets_path = "../assets"
    table_path  = "../table"
  }
}
```

The same stack in `dev` can run `v1.5.0` while `staging` stays on `v1.4.0`, and the change to `staging` is a one-line diff that can be reviewed. With a local `catalog` directory, a change to a template reaches every environment at once, which is simple and also less careful.

## A level per question

A real estate has more than environments: several cloud accounts, several regions. The usual layout answers each question with one directory level, so the path of a unit tells you what and where it is:

```
live/
├── root.hcl
├── nonprod/
│   ├── account.hcl
│   └── eu-west-1/
│       ├── region.hcl
│       ├── dev/terragrunt.stack.hcl
│       └── staging/terragrunt.stack.hcl
└── production/
    ├── account.hcl
    └── eu-west-1/
        ├── region.hcl
        └── prod/terragrunt.stack.hcl
```

Each level adds one small file with the settings of that level, and the shared `root.hcl` reads them from above:

```hcl
locals {
  account = read_terragrunt_config(find_in_parent_folders("account.hcl")).locals
  region  = read_terragrunt_config(find_in_parent_folders("region.hcl")).locals
}

remote_state {
  backend = "local"

  generate = {
    path      = "backend.tf"
    if_exists = "overwrite_terragrunt"
  }

  config = {
    path = "${get_repo_root()}/state/${path_relative_to_include()}.tfstate"
  }
}

inputs = {
  account = local.account.name
  region  = local.region.name
}
```

`account.hcl` is only `locals { name = "nonprod" }`, and `region.hcl` is the same with `"eu-west-1"`. `find_in_parent_folders` walks up from the unit until it finds the named file, so a unit in `nonprod/eu-west-1/dev` finds the account and region files above it and never those of `production`. The `inputs` in `root.hcl` are merged into every unit's own `inputs`. You can look at the result for any unit with `terragrunt render --format json` in its directory:

```
"inputs":{"account":"nonprod","env":"dev","region":"eu-west-1"}
```

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 164" role="img" aria-label="Four files in a chain. The stack file of dev reads region.hcl one level above, which sits below account.hcl, which sits below root.hcl. Each arrow is find_in_parent_folders, going from the deeper file to the one higher in the tree. The state key is the path of the unit.">
    <defs><marker id="rl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="40" width="160" height="70" rx="10" /><text x="81" y="66">dev stack</text><text x="81" y="90">env = dev</text></g>
    <g class="node node--proc"><rect x="195" y="40" width="160" height="70" rx="10" /><text x="275" y="66">region.hcl</text><text x="275" y="90">eu-west-1</text></g>
    <g class="node node--proc"><rect x="389" y="40" width="160" height="70" rx="10" /><text x="469" y="66">account.hcl</text><text x="469" y="90">nonprod</text></g>
    <g class="node node--muted"><rect x="583" y="40" width="160" height="70" rx="10" /><text x="663" y="66">root.hcl</text><text x="663" y="90">backend, inputs</text></g>
    <path class="edge" d="M162 75H193" marker-end="url(#rl-head)" />
    <path class="edge" d="M356 75H387" marker-end="url(#rl-head)" />
    <path class="edge" d="M550 75H581" marker-end="url(#rl-head)" />
    <text class="edge-label" x="372" y="28">find_in_parent_folders walks up to each file</text>
    <text class="edge-label" x="372" y="140">state key: nonprod/eu-west-1/dev/.terragrunt-stack/assets</text>
  </svg>
  <figcaption>Settings are read from above; the directory path doubles as the state key, so moving a unit moves its state</figcaption>
</figure>

What Terragrunt now sees in this tree:

```
$ terragrunt find
nonprod/eu-west-1/dev
nonprod/eu-west-1/dev/.terragrunt-stack/assets
nonprod/eu-west-1/staging
nonprod/eu-west-1/staging/.terragrunt-stack/assets
production/eu-west-1/prod
production/eu-west-1/prod/.terragrunt-stack/assets
```

The stack directories and their units are both listed: `find` shows components, and a stack is a component too.

The extra levels are optional. A repository with one account and one region needs no `account.hcl`; add a level when a question becomes real. What matters is that the directory names are meaningful, because they become state keys and log prefixes. The example repository of the original guide also uses a `_global` directory for things that exist once per account (the roles for CI), next to the regional directories.

> **Note:** because the path is the state key, renaming a directory or moving a unit is a state migration, as the last module showed. Choose the names early.

## The files around the code

| File | Purpose |
|---|---|
| `root.hcl` | backend, provider settings and inputs for every unit |
| `account.hcl`, `region.hcl`, `env.hcl` | one level's settings, read by `find_in_parent_folders` |
| `terragrunt.stack.hcl` | the units of one environment |
| `.terragrunt-filters` | filters applied to every run; keep the catalog out of `run --all` with `!./catalog/**` |
| `.gitignore` | `.terragrunt-cache/`, `.terragrunt-stack/` and `.terraform/`: generated and downloaded files |
| `.terraform.lock.hcl` | provider pins, committed next to each unit or template |
| `mise.toml` (or another tool manager) | the pinned versions of `terragrunt` and `tofu` |
| `CODEOWNERS` | who must approve changes under each account directory |

A catalog unit is a template, not something to run. Its `values` are defined only once a stack has generated it, so Terragrunt fails when it tries to evaluate the template directly. A `run --all` from the top of the repository, or a Git-based filter that selects a changed template, fails on it unless the catalog is excluded. One line does it, in a file named `.terragrunt-filters` at the top of the repository:

```
!./catalog/**
```

Pin the tools so that a laptop and the pipeline agree. With `mise`, for example:

```toml
[tools]
terragrunt = "1.2.4"
opentofu = "1.12.6"
```

An update then becomes a reviewed commit that changes one line, instead of something that happens when somebody installs a new version. The Catalog & operations section covers upgrading Terragrunt safely.

The directory tree is also a permission tree. Review ownership by path ([Owners and rules]({{ site.baseurl }}{% link _cicd/03-05-owners-and-rules.md %})) means the people responsible for `production/` approve changes to it, and the CI roles in the next module can be tied to the same paths.

## Choosing the shape

| Question | Option | Prefer it when |
|---|---|---|
| one repository or two | one | a small team; changes to a pattern and its users should land together |
| | two (live and catalog) | patterns are versioned and shared; environments promote by version |
| how many levels | environment only | one account, one region |
| | account, region, environment | several accounts or regions with their own settings |
| how to write the units | stacks and a catalog | many environments of the same shape |
| | plain unit files | few environments or very different ones |

> **Key idea:** keep what can be deployed (the catalog) apart from what is deployed (live), give every question one directory level whose small file the shared `root.hcl` reads from above, and treat the path as an identity: it is the state key and the permission boundary.
