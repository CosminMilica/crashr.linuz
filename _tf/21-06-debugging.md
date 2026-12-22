---
title: "Debugging"
order: 6
level: tg-scale
summary: "A ladder for finding where a run goes wrong: debug logs, --inputs-debug to replay the exact tofu call, TF_LOG for the tool itself, and OpenTelemetry traces and metrics."
topics: ["--inputs-debug", "TF_LOG", "OpenTelemetry", "traces"]
takeaways:
  - "A bug hides in your configuration, in Terragrunt, or in `tofu` and its providers; debug cheapest first."
  - "`--log-level debug` shows the exact `tofu` command that ran; read that line first."
  - "`--inputs-debug` writes `terragrunt-debug.tfvars.json` so you see what arrived and can replay the call; it may hold secrets."
  - "`TF_LOG=debug` shows what the tool and providers did."
  - "OpenTelemetry traces, via `TG_TELEMETRY_TRACE_EXPORTER`, show which stage or unit took the time."
---

## Three places a bug can hide

When a run does something you did not expect, the cause is in one of three places:

1. your configuration (a wrong local, a wrong input);
2. Terragrunt (it computed or passed something wrongly);
3. `tofu` or Terraform (and the providers behind it).

Most of debugging is working out which of the three it is, cheaply. Use the tools in this order and stop as soon as you know.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 134" role="img" aria-label="The debugging ladder in four steps. Step 1: read the error and set --log-level debug. Step 2: --inputs-debug writes the exact variables Terragrunt passes and a command that replays the call. Step 3: TF_LOG=debug shows what the tool itself does. Step 4: OpenTelemetry traces show where time goes.">
    <defs><marker id="dbg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="20" width="160" height="90" rx="8" /><text x="81" y="50">1 log level</text><text x="81" y="80">Terragrunt ran</text></g>
    <g class="node node--call"><rect x="199" y="20" width="160" height="90" rx="8" /><text x="279" y="50">2 inputs</text><text x="279" y="80">tofu received</text></g>
    <g class="node node--muted"><rect x="397" y="20" width="160" height="90" rx="8" /><text x="477" y="50">3 TF_LOG</text><text x="477" y="80">tofu did</text></g>
    <g class="node node--ok"><rect x="595" y="20" width="146" height="90" rx="8" /><text x="668" y="50">4 traces</text><text x="668" y="80">time spent</text></g>
    <path class="edge" d="M161 65H199" marker-end="url(#dbg-head)" />
    <path class="edge" d="M359 65H397" marker-end="url(#dbg-head)" />
    <path class="edge" d="M557 65H595" marker-end="url(#dbg-head)" />
  </svg>
  <figcaption>Each rung narrows the three causes: your config, Terragrunt, the tool</figcaption>
</figure>

## Rung 1: debug logs

Raise the level. At `debug` Terragrunt says which config file it reads, which command it runs, where the unit's working directory is and why it ran `init`:

```console
$ terragrunt run --log-level debug -- plan
14:18:16.120 DEBUG  Terragrunt Version: 1.1.5
14:18:16.121 DEBUG  Running command: tofu -version
14:18:16.143 DEBUG  tofu version: 1.12.6
14:18:16.143 DEBUG  Reading Terragrunt config file at ./terragrunt.hcl
14:18:16.145 DEBUG  Setting working directory to ./.terragrunt-cache/G6pq.../UOG-.../rnd
14:18:16.146 DEBUG  Running command: tofu plan -no-color
```

The last line is the real command. Read it first: a missing `-var-file` or a surprising extra argument often explains the problem. `--log-level trace` adds more; the Logging module lists all levels.

## Rung 2: replay the call

Suppose the `staging` unit should create a name with three words, but the plan shows four. The unit reads a shared YAML file:

```hcl
locals {
  common = yamldecode(file(find_in_parent_folders("common.yaml")))
  stage  = basename(dirname(get_terragrunt_dir()))
}

terraform {
  source = "../../../modules//rnd"
}

inputs = {
  prefix = local.stage
  length = local.common.pet_words["prod"]
}
```

`--inputs-debug` writes every input to a file next to the unit and prints how to replay the call:

```console
$ terragrunt run --inputs-debug -- plan
$ cat terragrunt-debug.tfvars.json
{
  "length": 4,
  "prefix": "staging"
}
```

The file shows the value that arrived: `length` is 4, the number for `prod`. The bug is in the configuration (`pet_words["prod"]` should have used `local.stage`), not in Terragrunt or `tofu`. With `--log-level debug` the output also prints the `tofu -chdir=... plan -var-file=...` command, so you can run the same call by hand. If it behaves the same, Terragrunt is cleared. If it behaves differently, you have found something to report.

> **Note:** The file may contain secrets, because it holds what you pass as inputs. Do not commit it, and delete it when you are done.

## Rung 3: the tool's own log

If the inputs are right and the plan is still wrong, look at the tool. OpenTofu and Terraform read `TF_LOG`:

```bash
TF_LOG=debug terragrunt run -- plan
```

Terragrunt passes the environment through. The output is long; it shows provider calls and graph walks, which is where provider bugs and API errors show up.

## Rung 4: traces and metrics

For "why is this run slow?" and "what ran in what order?" logs are not enough. Terragrunt can export **OpenTelemetry** data: **traces** (a tree of timed spans), **metrics** (counters) and logs. The simplest exporter prints to the terminal:

```console
$ TG_TELEMETRY_TRACE_EXPORTER=console terragrunt run --all -- plan
```

Each span is one JSON object with a `Name`, a start and end time, attributes and a parent. For three units, these are the span names that appeared, with how often:

| Span | Count | Covers |
|---|---|---|
| `run_all_on_stack` | 1 | the whole `run --all` |
| `discovery_phase_filesystem`, `discovery_filesystem_walk` | 2 each | finding the units on disk |
| `discovery_parse_component` | 3 | reading each unit's configuration |
| `runner_pool_task`, `unit_run` | 3 each | one unit being run |
| `download_terraform_source`, `copy_folder_contents` | 3 each | getting the module into the cache folder |
| `run_tofu` | 6 | each call of `tofu`, two per unit in this run |

Every span has a duration, so you can see whether time goes into discovery, into fetching sources or into `tofu` itself. A real backend is nicer than a JSON dump. Run a collector (Jaeger accepts OTLP) in a container and point Terragrunt at it:

```bash
export TG_TELEMETRY_TRACE_EXPORTER=http
export TG_TELEMETRY_TRACE_EXPORTER_HTTP_ENDPOINT=localhost:4318
export TG_TELEMETRY_TRACE_EXPORTER_INSECURE_ENDPOINT=true
terragrunt run -- plan
```

| Variable | Values | Purpose |
|---|---|---|
| `TG_TELEMETRY_TRACE_EXPORTER` | `none` (default), `console`, `otlpHttp`, `otlpGrpc`, `http` | where traces go |
| `TG_TELEMETRY_METRIC_EXPORTER` | `none` (default), `console`, `otlpHttp`, `grpcHttp` | where metrics go |
| `TG_TELEMETRY_LOGS_EXPORTER` | `none` (default), `console`, `otlpHttp`, `otlpGrpc` | where log records go; needs `--experiment otel-logs` in 1.2 |
| `TG_TELEMETRY_*_INSECURE_ENDPOINT` | `true` | allow plain HTTP, for a local collector only |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | a URL such as `http://localhost:4318` | the collector address for the OTLP exporters |
| `OTEL_SERVICE_NAME` | text; default `terragrunt` | tell apart Terragrunt runs in one backend (per environment, per user) |
| `TRACEPARENT` | `00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01` | make a run a child of a trace that already exists, for example your pipeline's |

When a trace exporter is set, log records carry the trace and span ids, so a log line links to its trace in the backend.

> **Note:** A trace can contain sensitive data: paths, unit names, arguments. Share exports only with people you trust.

> **Key idea:** Debug in the order cheapest first: `--log-level debug` shows what Terragrunt ran, `--inputs-debug` shows what `tofu` received and how to replay it, `TF_LOG` shows what the tool did, and OpenTelemetry traces show where the time went.
