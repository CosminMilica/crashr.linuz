---
title: "Stability promises"
order: 8
level: what-is-terraform
summary: "What the Terraform 1.x compatibility promise covers and what it does not: language, protected commands, machine-readable output, upgrades, providers and modules."
topics: ["v1 promise", "required_version", "-json", "exit codes"]
takeaways:
  - "Within Terraform 1.x the language, the protected commands, `-json` output and exit codes are stable."
  - "Providers, external modules, human-readable output and downgrades are not covered; pin module versions."
  - "`terraform plan -detailed-exitcode` returns `0` for no changes, `1` for an error and `2` for changes."
  - "Scripts read `terraform output -json` or `-raw NAME`, never the plan text."
  - "Pin with `required_version`, provider constraints and one version per project; after an upgrade, `plan` should say no changes."
---

## What 1.0 promised

Terraform 1.0 (June 2021) came with a written promise: for the whole 1.x series, configuration and automation that work today should keep working after you upgrade to a later 1.x release, without special steps. Today's version, 1.17, is still inside that promise. The version number tells you what to expect:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>1</code><small>major: the promise holds until 2.0</small></span>
    <span class="part part--plain"><code>.</code></span>
    <span class="part part--2"><code>17</code><small>minor: new features, no breaks</small></span>
    <span class="part part--plain"><code>.</code></span>
    <span class="part part--3"><code>3</code><small>patch: bug fixes</small></span>
  </div>
  <figcaption>A Terraform version number; the promise is tied to the first part</figcaption>
</figure>

The promise has two halves, one for what you write and one for what you run.

| Covered | Details |
|---|---|
| **The language** | the syntax, top-level blocks such as `resource`, `module`, `provider`, `variable`, `output`, `locals` and `terraform`, the meta-arguments (`count`, `for_each`, `depends_on`, `provider`, `providers`, `lifecycle`), the operators and the built-in functions |
| **The protected workflow** | a list of commands and flags that will not be removed or changed in an incompatible way: `init`, `validate`, `plan`, `apply`, `show`, `fmt`, `output`, `providers`, `taint`, `force-unlock` and some `state` subcommands |
| **Machine-readable interfaces** | the `-json` and `-raw` output modes and exit codes; new fields may be added, existing ones are not removed |
| **Protocols** | the plugin protocol between core and providers, the provider registry protocol, the module registry protocol, network mirrors |
| **Backends** | `local` and `http` from the Terraform team; other backends get basic maintenance, but their settings may still change |
| **Platforms** | official builds for macOS and Windows on x64 and for Linux on x64 and Arm |

## What is not promised

| Not covered | What it means for you |
|---|---|
| **Providers** | providers are separate plugins on their own release schedule. Upgrading one can force changes to the resource blocks it owns, even if Terraform stays at 1.17 |
| **External modules** | a newer version of a module you download may break its callers; that is why you pin module versions |
| **Human-readable output** | the plan text, log lines and messages can change in any release |
| **Invalid configuration** | an error today may be a different error, or no error, tomorrow; errors may also move earlier, from apply to plan |
| **Experimental features** | marked with a warning; they can change or disappear |
| **Downgrading** | you can usually upgrade from any 1.x to any later 1.x. Going back is not guaranteed: a newer release may write the state in a format an older one cannot read |
| **Feature compatibility the other way** | once you use a feature added in version 1.9, your configuration no longer works on 1.8 |

> **Note:** the promise names the exact things it protects, and anything else may change. A text-scraping script that greps the plan output is the classic thing that breaks.

## Automation: use the stable interfaces

Because only machine-readable output is stable, scripts and pipelines should read that, never the prose. Two tools do most of the work.

**Exit codes.** `terraform plan -detailed-exitcode` returns `0` when there is nothing to do, `1` on an error, and `2` when the plan contains changes. A pipeline can branch on it without parsing anything. A drift-detection job is exactly "run this and alert on exit code 2":

```
$ terraform plan -detailed-exitcode
...
$ echo $?
2
```

**JSON.** `terraform output -json` prints every output with its type, and `terraform plan -json` streams the run as one JSON object per line. `terraform output -raw NAME` prints one string output with no quotes or newline handling, which is what you want in a shell variable:

```
$ terraform output -json
{
  "server_name": {
    "sensitive": false,
    "type": "string",
    "value": "vocal-hornet"
  }
}
$ terraform output -raw server_name
vocal-hornet
```

The formats of the JSON documents are described in the State and Automation sections.

## Pinning versions

The promise makes upgrades low-risk, but not zero-risk, and you decide when to take them. Three levers:

1. **`required_version`** in the `terraform` block states which Terraform versions a configuration accepts. Terraform stops with a clear error on anything outside the range instead of failing halfway through:

```hcl
terraform {
  required_version = ">= 1.9, < 2.0"
}
```

2. **Provider version constraints and the lock file** keep provider upgrades deliberate; the Providers section covers them.
3. **One Terraform version per project**, chosen by a version manager or set once in the pipeline image, so the laptop and the pipeline behave alike.

A sound upgrade routine: read the release notes, upgrade in a branch, run `plan` against real state and expect "No changes", then merge. A plan that wants to change things after a pure version upgrade is a signal to investigate, not to apply.

> **Key idea:** within Terraform 1.x the language, the protected commands and the JSON output and exit codes are stable, while providers, external modules, human-readable text and downgrades are not; automate against the stable parts and pin versions everywhere.
