---
title: "Scaffold"
order: 2
level: tg-scale
summary: "terragrunt scaffold turns a module, template, unit or stack from your catalog into files in your live repository: pinned source, inputs listed, custom boilerplate templates and a values file."
topics: ["scaffold", "boilerplate", "--var", "terragrunt.values.hcl"]
takeaways:
  - "`terragrunt scaffold MODULE_URL` writes a `terragrunt.hcl` with a pinned `?ref=`, `include \"root\"` and module `inputs`."
  - "Required inputs come first with `TODO`; optional ones are commented out with their defaults."
  - "`--non-interactive`, or no terminal, skips the form and writes placeholders, so pipelines do not hang."
  - "Template order: second argument, module `.boilerplate/`, then `default_template`; use `sourceUrl` alone, it has `?ref=`."
  - "Units and stacks are copied, never overwriting existing files; you fill in `terragrunt.values.hcl`."
---

## One command, one directory

`terragrunt scaffold` writes the starting files of a unit for you. Stand in the (empty) directory where the unit should live and give it the source of a module:

```bash
terragrunt scaffold <MODULE_URL> [TEMPLATE_URL]
```

`MODULE_URL` is any module source: a local path, a Git URL, a registry address. The optional `TEMPLATE_URL` is a custom template, covered below. You rarely type the URL yourself: the catalog prints it as `component_source`, and the terminal UI passes it on when you press `s`.

With a module in a Git repository tagged `v0.2.1`, `scaffold` writes this `terragrunt.hcl` (comment banner and spacing trimmed):

```hcl
terraform {
  source = "git::https://github.com/acme/modules.git//modules/pet?ref=v0.2.1"
}

include "root" {
  path = find_in_parent_folders("root.hcl")
}

inputs = {
  # Description: Prefix of the generated name
  # Type: string
  prefix = "" # TODO: fill in value

  # Optional input variables: uncomment the ones you wish to set

  # Description: Number of words in the name
  # Type: number
  # words = 2
}
```

Three things were done for you, and each saves a mistake:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>git::https://github.com/acme/modules.git</code><small>the repository you gave</small></span>
    <span class="part part--2"><code>//modules/pet</code><small>the component folder</small></span>
    <span class="part part--3"><code>?ref=v0.2.1</code><small>newest release tag, found by scanning tags</small></span>
  </div>
  <figcaption>The source is pinned at once, so the unit never follows a moving branch</figcaption>
</figure>

| Part of the output | Where it comes from |
|---|---|
| `source` with `?ref=` | the URL plus the latest release tag; pass `--var=Ref=v0.1.0` to choose another tag |
| `include "root"` | the root configuration, so the unit gets the shared backend and settings (see the Units section); `--no-include-root` leaves it out, `--root-file-name` names the file |
| `inputs` | read from the module's `variable` blocks: required ones first with `TODO`, optional ones commented out with their defaults, each with its type and description |

> **Note:** Pass `--var=SourceUrlType=git-ssh` to get an SSH form such as `git::ssh://git@github.com/acme/modules.git//...`, which is what private repositories need. `SourceGitSshUser` changes the user (default `git`).

## Filling in the values

In a terminal, `scaffold` opens a form with one field for each module variable. In the form:

- `j` and `k` move between fields, `enter` edits one, `esc` leaves the edit.
- `s` writes the files. If a required field is still empty, the cursor jumps to it.
- `ctrl+d` writes at once and leaves every unset required field as a `TODO`.
- `esc` outside an edit cancels and writes nothing.

The form is skipped, and the placeholders are written, in three cases: you pass `--non-interactive`, standard input is not a terminal (a CI job), or the source has no variables. That way a pipeline with no terminal does not hang on a prompt:

```console
$ terragrunt scaffold "git::file:///work/lib//modules/pet" --non-interactive
```

## Your own template

The built-in template makes a generic unit. A team usually wants its own: a fixed backend include, mandatory tags, a naming rule. Scaffolding uses a template engine called boilerplate for that. There are three ways to supply one. When several apply, the first of these wins:

1. the second argument: `terragrunt scaffold <MODULE_URL> <TEMPLATE_URL>`;
2. a `.boilerplate/` folder inside the module;
3. `default_template` in the `catalog` block.

A template is a folder with a `boilerplate.yml` that declares variables, and the files to render. A module can carry one:

```text
modules/secret/
├── main.tf
└── .boilerplate/
    ├── boilerplate.yml
    └── terragrunt.hcl
```

```yaml
# boilerplate.yml
variables:
  - name: Owner
    description: Team that owns the unit
    type: string
    default: platform
```

{% raw %}
```hcl
# .boilerplate/terragrunt.hcl
terraform {
  source = "{{ .sourceUrl }}"
}

include "root" {
  path = find_in_parent_folders("root.hcl")
}

inputs = {
  bytes = 32
  owner = "{{ .Owner }}"
}
```
{% endraw %}

Terragrunt exposes these variables to every template without being asked:

| Variable | Meaning |
|---|---|
| `sourceUrl` | the module URL, already carrying the `?ref=` |
| `requiredVariables`, `optionalVariables` | the module's variables, each with `Name`, `Description`, `Type`, `DefaultValue` and `DefaultValuePlaceholder` |
| `Ref` | the tag or branch to use |
| `EnableRootInclude`, `RootFileName` | the include settings behind `--no-include-root` and `--root-file-name` |
| `SourceUrlType`, `SourceGitSshUser` | the SSH switch from the note above |

Your own variables are set with `--var Owner=data` or `--var-file`, or asked in the form:

```console
$ terragrunt scaffold "git::file:///work/lib//modules/secret" --var Owner=data --non-interactive
$ cat terragrunt.hcl
terraform {
  source = "git::file:///work/lib//modules/secret?ref=v0.2.1"
}
...
inputs = {
  bytes = 32
  owner = "data"
}
```

> **Note:** `sourceUrl` already ends in `?ref=...`. A template that adds `?ref={% raw %}{{ .Ref }}{% endraw %}` itself produces `?ref=v0.2.1?ref=v0.2.1`, so use `sourceUrl` alone.

## Units and stacks are copied

A catalog can also hold ready units and stacks. They are already Terragrunt files, so there is nothing to generate: `scaffold` copies every file of the directory into yours. Scaffolding a unit that reads `values.name` and, with a fallback, `values.words`:

```hcl
terraform {
  source = "../../modules//pet"
}

inputs = {
  prefix = values.name
  words  = try(values.words, 2)
}
```

writes the unit and a file that lists what you must provide:

```hcl
# terragrunt.values.hcl

# === Required ===
name = "TODO"

# === Optional (defaults from try() fallbacks) ===
words = 2
```

Direct references are required. References wrapped in `try()` are optional and come pre-filled with the fallback. Three rules follow:

- A file that already exists is never overwritten, `terragrunt.values.hcl` included. The command checks first and stops before it writes anything, so a clash cannot leave half a component.
- `--var` and `--var-file` do not apply to units and stacks, and a `TEMPLATE_URL` is ignored. Edit `terragrunt.values.hcl` instead.
- Where the `values` references come from is explained with stacks, in the Dependencies & stacks section.

> **Key idea:** `scaffold` writes a pinned, annotated `terragrunt.hcl` from a module, renders your own boilerplate template when there is one, and copies units and stacks with a `terragrunt.values.hcl` to fill in. Use `--non-interactive` in pipelines.
