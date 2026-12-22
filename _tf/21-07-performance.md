---
title: "Performance"
order: 7
level: tg-scale
summary: "Make big repositories fast: run fewer units, skip work during discovery, cut parse overhead, cap parallelism sensibly, and measure with traces and profiles before and after."
topics: ["--filter", "--parallelism", "TG_PROFILE_DIR", "hyperfine"]
takeaways:
  - "Measure first: the fastest run is the one that does not happen, so use `--filter` or `--filter-affected` to run fewer units."
  - "Dependents graph filters (`...vpc`) are the costliest to discover; name and path filters parse nothing."
  - "A `run_cmd` in a shared `root.hcl` runs once per unit, so use `--terragrunt-global-cache` and keep static data in YAML."
  - "`--parallelism N` caps concurrent units; it multiplies with `tofu` own `-parallelism`, so tune it against memory and API limits."
  - "Compare a number before and after each change with traces, `hyperfine` or `--profile-dir`."
---

## Where the time goes

A `run --all` over a large repository passes through four stages, and each has a different fix.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 164" role="img" aria-label="The four stages of a run --all and the lever for each. Discovery finds units: run fewer with filters and skip authentication. Parse reads every unit configuration: remove expensive calls from shared files. Queue holds units until their dependencies are done: cap it with parallelism. Run starts one tofu process per unit: caches make init cheap.">
    <defs><marker id="perf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="80" rx="8" /><text x="81" y="38">discovery</text><text x="81" y="68">find the units</text></g>
    <g class="node node--proc"><rect x="199" y="10" width="160" height="80" rx="8" /><text x="279" y="38">parse</text><text x="279" y="68">read each config</text></g>
    <g class="node node--proc"><rect x="397" y="10" width="160" height="80" rx="8" /><text x="477" y="38">queue</text><text x="477" y="68">wait for deps</text></g>
    <g class="node node--proc"><rect x="595" y="10" width="146" height="80" rx="8" /><text x="668" y="38">run</text><text x="668" y="68">tofu per unit</text></g>
    <g class="node node--ok"><rect x="1" y="110" width="160" height="40" rx="8" /><text x="81" y="135">filters</text></g>
    <g class="node node--ok"><rect x="199" y="110" width="160" height="40" rx="8" /><text x="279" y="135">cheap configs</text></g>
    <g class="node node--ok"><rect x="397" y="110" width="160" height="40" rx="8" /><text x="477" y="135">--parallelism</text></g>
    <g class="node node--ok"><rect x="595" y="110" width="146" height="40" rx="8" /><text x="668" y="135">caches</text></g>
    <path class="edge" d="M161 50H199" marker-end="url(#perf-head)" />
    <path class="edge" d="M359 50H397" marker-end="url(#perf-head)" />
    <path class="edge" d="M557 50H595" marker-end="url(#perf-head)" />
  </svg>
  <figcaption>Pick the lever for the stage that is slow; measuring shows which stage it is</figcaption>
</figure>

Measure first. The easy wins below are safe without measuring, but any other change should be compared with a number from before.

## The fastest run is the one that does not happen

The biggest saving is to run fewer units. `--filter` selects units with a query. A path query is the simplest:

```bash
terragrunt run --all --filter './prod/**' -- plan
```

In CI, plan only what the change touched. A Git expression compares two references, and `--filter-affected` is the shorthand for comparing the default branch with `HEAD`:

```bash
terragrunt run --all --filter '[main...HEAD]' -- plan
terragrunt run --all --filter-affected -- plan
```

Filters can also select by name, by attribute and by graph relationship (a unit plus everything that depends on it). They are covered in the Dependencies & stacks section; here the point is their cost, because a filter reduces what runs but not always what is discovered.

| Query | Discovery work |
|---|---|
| name, path, attributes such as `type=` | walks the directory tree, parses nothing |
| `reading=file` | parses candidate units to see which files each reads |
| Git `[main...HEAD]` | creates a temporary Git worktree for each reference compared |
| graph, dependencies of a unit (`vpc...`) | follows the dependencies the unit declares |
| graph, dependents of a unit (`...vpc`) | searches upward to the repository root and parses along the way; the most expensive |

`--filter-affected` compares committed changes only. Uncommitted edits may be missed, and Terragrunt warns when it sees some.

## Do not pay for caches twice

Download time is mostly providers and sources. Both are solved by earlier modules: the automatic provider cache directory (or the provider cache server for very large trees) and the content store. Check they are on before you tune anything else.

## Cheaper configuration parsing

`run --all` parses the configuration of every unit before anything runs, and an included file is evaluated again for each unit that includes it. A cost in a shared `root.hcl` is paid once per unit, not once per command.

**External commands.** `run_cmd` runs during parsing, and its result is cached per directory. One `run_cmd` in a root file included by a hundred units runs a hundred times, even if the output never changes. When the output does not depend on the directory, ask for one global cache entry:

```hcl
locals {
  commit = run_cmd("--terragrunt-global-cache", "git", "rev-parse", "--short", "HEAD")
}
```

**Static data as YAML or JSON.** `read_terragrunt_config` evaluates its target as HCL, functions included, and that is slower than decoding data. Region names, tag maps and account ids are plain data, so keep them in a data file:

```hcl
locals {
  common = yamldecode(file(find_in_parent_folders("common.yaml")))
}
```

A `.yaml` file also cannot run commands, which makes it easier to reason about.

**Authentication during discovery.** With `--auth-provider-cmd`, Terragrunt runs your command once per parsed unit during discovery, so that functions like `get_aws_account_id` work while parsing. On a large tree that can dominate the wall-clock time. If your configurations parse fine without credentials, skip it:

```bash
terragrunt run --all \
  --auth-provider-cmd ./auth.sh \
  --no-discovery-auth-provider-cmd \
  --filter 'reading=changed.yaml' \
  plan
```

The command still runs for the units that really execute. Without credentials, a unit whose `source` or dependency paths need them to be parsed fails, so use this flag only when credentials are needed at run time only.

## Parallelism

By default there is no limit: every unit whose dependencies are finished starts at once, each as its own `tofu` process. That is usually fine, because those processes mostly wait for provider APIs and not for the CPU. It also means a change to a file shared by all units can start all of them at the same moment.

`--parallelism <n>` (`TG_PARALLELISM`) caps how many run together. A unit becomes eligible when everything it depends on has succeeded, and it starts when a slot is free.

| Fact | Consequence |
|---|---|
| each run is a separate process with its own providers and state | peak memory grows about in step with `n` |
| the machine and the network saturate | gains flatten out beyond some `n`; more only queues |
| CI runners are shared | pick a value below your measured best, so one run that touches every unit cannot exhaust the machine |

Start at the number of CPU cores, then double or halve it while you watch wall-clock time and peak memory. Provider APIs have rate limits too, and a lower value also protects those.

> **Note:** `tofu` has its own `-parallelism` (10 operations at a time within one run). The two multiply: units in flight times operations per unit is the load on your cloud provider. Change the inner one for all units at once with an `extra_arguments` block:

```hcl
terraform {
  extra_arguments "parallelism" {
    commands  = get_terraform_commands_that_need_parallelism()
    arguments = ["-parallelism=5"]
  }
}
```

With that block, the real call becomes `tofu plan -parallelism=5 -no-color`.

## Measuring

| Tool | Answers |
|---|---|
| traces (the Debugging module) | which stage and which unit took the time |
| `hyperfine` | whether a change helped: it repeats runs and gives a mean and spread |
| Terragrunt's profiles | where the Terragrunt process itself spends CPU and memory |

Compare two settings, with warmup runs so the caches are filled in both cases:

```bash
hyperfine -w 3 -r 5 \
  'terragrunt run --all plan --parallelism 4' \
  'terragrunt run --all plan --parallelism 8'
```

(The measuring habits of the Systems Performance course, such as in [Benchmarks]({{ site.baseurl }}{% link _perf/01-08-benchmarks.md %}), apply as they are.)

### Profiles

Terragrunt is a Go program, so it can write standard Go profiles:

| Flag | Variable | Writes |
|---|---|---|
| `--profile-cpu <file>` | `TG_PROFILE_CPU` | a CPU profile of the Terragrunt process |
| `--profile-mem <file>` | `TG_PROFILE_MEM` | a heap snapshot at the end of the run (it forces a garbage collection) |
| `--profile-goroutine <file>` | `TG_PROFILE_GOROUTINE` | stack traces of all goroutines at the end |
| `--profile-dir <dir>` | `TG_PROFILE_DIR` | all of the above, with conventional names; best for `run --all` |

With a directory, Terragrunt also sets `TOFU_CPU_PROFILE` for each unit, so the `tofu` processes write their CPU profiles into a folder that mirrors your units (OpenTofu 1.11 or later). A run with `--profile-dir` produced:

```console
$ terragrunt --profile-dir ../prof run --all -- plan
$ find ../prof -type f
../prof/terragrunt_cpu.prof
../prof/terragrunt_goroutine.prof
../prof/terragrunt_mem.prof
```

Open them with Go's profiler; the web view draws a flame graph:

```bash
go tool pprof -http=:8080 prof/terragrunt_cpu.prof
```

A CPU profile of a run that was interrupted with Ctrl+C may be cut off and unreadable. Memory profiles of `tofu` do not exist, only CPU ones.

> **Key idea:** Find the slow stage first, then use its lever: filters to run fewer units, cheap shared configuration, caches for downloads and a `--parallelism` cap measured against memory and API limits. Compare a number before and after every change.
