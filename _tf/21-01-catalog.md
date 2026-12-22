---
title: "Catalog"
order: 1
level: tg-scale
summary: "A catalog is a set of repositories that hold your approved modules, units and stacks. Browse it in a terminal UI, filter it with ignore files and read it from scripts as JSON Lines."
topics: ["catalog", "terragrunt catalog", "--format", ".terragrunt-catalog-ignore"]
takeaways:
  - "A catalog is a set of repositories that Terragrunt scans for modules, templates, units and stacks that everyone reuses."
  - "List repositories once in a `catalog` block in root config, then a bare `terragrunt catalog` finds them."
  - "`.terragrunt-catalog-ignore` works like `.gitignore` and keeps examples and test fixtures out of the list."
  - "`--format=jsonl` prints machine-readable entries, and is chosen automatically when output is not a terminal."
  - "Templates can run shell commands and hooks, so scaffold only reviewed code, or use `no_shell` and `no_hooks`."
---

## Why a catalog

One team writes a good `vpc` module. Fifty other directories should use it the same way. Without help, each of them copies a `terragrunt.hcl` from a neighbour, and the copies drift.

A **catalog** is the fix: one or more Git repositories, owned by a platform team, that contain the building blocks everyone may use. Terragrunt gives you two tools around it:

| Tool | Command | What it does |
|---|---|---|
| Catalog | `terragrunt catalog` | finds every component in the repositories and lets you browse and search them |
| Scaffold | `terragrunt scaffold` | writes a ready `terragrunt.hcl` (or copies a unit or stack) into your live repository |

This module covers the catalog. The next one covers scaffolding.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 214" role="img" aria-label="Catalog repositories feed a discovery step. Discovery has two outputs: the terminal UI for people and JSON Lines or Markdown for scripts. A person presses s in the UI to scaffold, and the result is a terragrunt.hcl in the live repository.">
    <defs><marker id="cat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="70" width="170" height="70" rx="8" /><text x="86" y="97">catalog repos</text><text x="86" y="121">Git or local</text></g>
    <g class="node node--proc"><rect x="231" y="70" width="140" height="70" rx="8" /><text x="301" y="97">discovery</text><text x="301" y="121">clone, scan</text></g>
    <g class="node node--call"><rect x="431" y="10" width="150" height="50" rx="8" /><text x="506" y="40">terminal UI</text></g>
    <g class="node node--muted"><rect x="431" y="150" width="150" height="50" rx="8" /><text x="506" y="180">jsonl or md</text></g>
    <g class="node node--ok"><rect x="641" y="10" width="100" height="50" rx="8" /><text x="691" y="40">scaffold</text></g>
    <path class="edge" d="M171 105H231" marker-end="url(#cat-head)" />
    <path class="edge" d="M371 90L431 38" marker-end="url(#cat-head)" />
    <path class="edge" d="M371 120L431 172" marker-end="url(#cat-head)" />
    <path class="edge" d="M581 35H641" marker-end="url(#cat-head)" />
    <text class="edge-label" x="611" y="82">key s</text>
    <text class="edge-label" x="506" y="132">for scripts</text>
  </svg>
  <figcaption>Discovery is the same for people and for scripts; only the output differs</figcaption>
</figure>

## Pointing at repositories

Run `terragrunt catalog <repo-url>` to clone one repository into a temporary directory and browse it. For daily work, list your repositories once in a `catalog` block in the root configuration, so a bare `terragrunt catalog` finds them:

```hcl
catalog {
  urls = [
    "../lib",
    "github.com/acme/infrastructure-modules",
    "git@github.com:acme/infrastructure-units.git",
  ]

  no_shell = true
  no_hooks = true
}
```

Rules for finding the list:

- Terragrunt looks for the block in the configuration file of the current directory, then in the parents. `--root-file-name` sets the file name it searches.
- A relative entry such as `../lib` is resolved against the file that contains the block. A remote entry is cloned.
- With no block at all, Terragrunt scans the current directory.
- Cloning goes through the content store described in the Content store module, so a second run does not clone again.

`no_shell` and `no_hooks` are covered at the end of this module.

## What it finds

Discovery walks the whole repository, not only a `modules/` folder, and sorts each directory it meets into one of four kinds.

| Kind | What marks the directory | What scaffolding does with it |
|---|---|---|
| module | `.tf` files | generates a new `terragrunt.hcl` that points at it |
| template | a `.boilerplate/` folder or a top-level `boilerplate.yml` | renders the template |
| unit | a `terragrunt.hcl` | copies the files into your directory |
| stack | a `terragrunt.stack.hcl` | copies the files into your directory |

A module that has a `.boilerplate/` folder is listed as a template. The terminal UI shows five tabs (`All`, `Templates`, `Stacks`, `Units`, `Modules`), and each tab remembers its own cursor and search text.

### Titles and tags

The list shows a title and a description for each component. By default they come from the first heading and the body of its `README.md`. To choose them yourself, put a small header at the top of the README. The comment form below stays invisible on a Markdown viewer:

```markdown
<!-- Frontmatter
name: Pet name
description: A random pet name with a prefix.
tags: [naming, random]
-->

# Pet name

Generates a readable random name.
```

`tags` show up as coloured pills. A tag that is the name of a kind (for example `module`) also lists the component under that tab.

### Keeping things out

Examples and test fixtures contain `.tf` files too, and nobody wants them in the list. Commit a `.terragrunt-catalog-ignore` file at the root of the catalog repository. It works like `.gitignore`:

```text
# .terragrunt-catalog-ignore
examples
examples/**

# everything under test/ except test/keep
test/**
!test/keep
```

One pattern per line, `#` starts a comment, `!` re-includes a path, the last matching rule wins, and `*` does not cross a `/` (use `**`). To add rules without editing a repository you do not own, pass `--ignore-file ./my-rules` or set `TG_IGNORE_FILE`; those rules are appended after the repository's own.

## Using the terminal UI

In a terminal, `terragrunt catalog` opens the list. The keys you need:

| Key | Action |
|---|---|
| `/` | search and filter the list |
| `j` `k` or arrows | move up and down |
| `enter` | read the component's README |
| `s` | scaffold the selected component with a form |
| `tab`, `shift+tab` | next and previous tab |
| `?` | show all keys |
| `q` or `esc` | quit or go back |

The form that `s` opens is the same one `terragrunt scaffold` uses, so it is explained in the next module.

## Reading the catalog from a script

A terminal UI is no use in CI or for a program. With `--format`, the same discovery is printed to standard output. This came out of an experiment and is a normal feature from Terragrunt 1.2.

| Format | For | Shape |
|---|---|---|
| `jsonl` | programs | one JSON object per line and nothing else |
| `md` | people and agents | one Markdown document with a section per component and an index at the end |

You do not have to ask for `jsonl`: when standard input or output is not a terminal, `terragrunt catalog` writes it by itself. A catalog with one module, one template and one unit, as `jsonl`:

```console
$ terragrunt catalog --format=jsonl | jq -c '{kind, title, dir, tags}'
{"kind":"module","title":"Pet name","dir":"modules/pet","tags":["naming","random"]}
{"kind":"template","title":"secret","dir":"modules/secret","tags":null}
{"kind":"unit","title":"service","dir":"units/service","tags":null}
```

The `examples/` folder from the ignore file above is absent. Every entry also has `description`, `source`, `url`, `component_source` (the string to hand to `terragrunt scaffold`) and `doc`, the full README. Drop `doc` when you only need metadata: `jq -c 'del(.doc)'`. The entries follow a published JSON schema, one entry per line.

The `md` format ends with a table of the components and a count line such as `Discovered 3 components from 1 source.` Because the output is streamed, that last line is how a reader knows the document is complete.

Four details matter when you script this:

- Entries are written as they are found, and a reader that stops early (`| head -5`) ends the command cleanly with status 0.
- Repositories load in parallel, so the order changes between runs. Collect first and sort if you need order: `jq -s -c 'sort_by(.component_source)[]'`.
- Logs go to standard error. Do not merge them into the data with `2>&1`: a log line can land in the middle of a long entry and break the parse.
- Scaffolding stays in the terminal UI and in `terragrunt scaffold`.

## Trust

Scaffolding renders templates, and a template can run shell commands and hooks. IaC code is powerful, so scaffold only what you have reviewed. Two settings in the `catalog` block, or the flags `--no-shell` and `--no-hooks`, turn those abilities off. A flag beats the block, and both default to `false`.

> **Note:** Your organization can also register catalog repositories in a hosted developer portal from Gruntwork, so that `terragrunt catalog` finds them after you sign in. It is a commercial option and optional; everything in this course works with the `catalog` block alone.

> **Key idea:** A catalog is a set of repositories that Terragrunt scans for modules, templates, units and stacks. Browse it in the terminal UI, or read it with `--format=jsonl` from a script, and keep untrusted templates out with `no_shell` and `no_hooks`.
