---
title: "Summary & reports"
order: 5
level: tg-stacks
summary: "Read the run summary, write a CSV or JSON run report for machines, and save per-unit plans with --out-dir so apply uses exactly what you reviewed."
topics: ["run summary", "--report-file", "--out-dir", "early exit"]
takeaways:
  - "The summary counts `Succeeded`, `Failed`, `Early Exits` and `Excluded`; `--summary-per-unit` shows which units are slow."
  - "`--report-file report.json` (or `.csv`) gives scripts a result, reason and cause per unit."
  - "For an early exit the cause names the failed unit, so CI can print only `failed` units, the ones to fix."
  - "`--out-dir` saves one plan per unit; apply with the same directory so each unit applies what was reviewed."
  - "A saved plan made from mock outputs holds the mock values, so avoid mocks in plans you intend to apply."
---

## The run summary

When a queue run ends, Terragrunt prints a short summary after the (often long) OpenTofu output:

```
❯❯ Run Summary  4 units  1s
   ────────────────────────────
   Succeeded    2
   Failed       1
   Early Exits  1
```

| Line | Meaning |
|---|---|
| `Succeeded` | units that finished without error |
| `Failed` | units whose command failed |
| `Early Exits` | units never started, because a dependency failed |
| `Excluded` | units left out of the run, for example by an `exclude` block |

Two flags tune it. `--summary-per-unit` adds each unit's duration, longest first, which is the quickest way to find the unit that makes a pipeline slow:

```
❯❯ Run Summary  4 units  312ms
   ────────────────────────────
   Succeeded (4)
      network .......... 116ms
      cache ............ 116ms
      db ............... 101ms
      app .............. 45ms
```

`--summary-disable` hides the summary. Terragrunt still tracks the results internally.

## A report for machines

The summary is for humans. For a script or a dashboard ask for a file:

```
terragrunt run --all --report-file report.json plan
```

The format is `csv` or `json`. It follows the file extension, or `--report-format` if you give one; a name without extension gives CSV. The file is written in the working directory.

Each unit gets one entry with its name, start and end time, a **result**, a **reason** and a **cause**. For the failed run above (columns trimmed):

```
Name,Result,Reason,Cause
cache,succeeded,,
network,succeeded,,
db,failed,run error,"error occurred: ... Error: Invalid function argument ..."
app,early exit,ancestor error,db
```

| Result | Possible reasons | The cause holds |
|---|---|---|
| `succeeded` | none, `retry succeeded`, `error ignored` | for an ignored error, the name of the `ignore` block |
| `failed` | `run error` | the error message |
| `excluded` | `exclude block` | nothing |
| `early exit` | `ancestor error` | the name of the unit that failed |

Reading it back is easy because the cause of an early exit names the culprit: a CI job can print only the units with result `failed`, which are the ones to fix, and skip the early exits, which are consequences.

In JSON, empty fields are left out. If a tool validates the report, `--report-schema-file schema.json` writes the JSON Schema of the report format; its `$id` names the schema version.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 170" role="img" aria-label="Four possible results of a unit in a run: succeeded, failed, excluded and early exit. An arrow from failed to early exit shows that a failing unit causes the units that depend on it to exit early.">
    <defs><marker id="ro-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="10" y="20" width="150" height="44" rx="8" /><text x="85" y="42">succeeded</text></g>
    <g class="node node--call"><rect x="210" y="20" width="150" height="44" rx="8" /><text x="285" y="42">failed</text></g>
    <g class="node node--muted"><rect x="410" y="20" width="150" height="44" rx="8" /><text x="485" y="42">excluded</text></g>
    <g class="node node--muted"><rect x="210" y="106" width="150" height="44" rx="8" /><text x="285" y="128">early exit</text></g>
    <path class="edge" d="M285 65V105" marker-end="url(#ro-head)" />
    <text class="edge-label" x="425" y="92">dependents never start</text>
    <text class="edge-label" x="640" y="42">by exclude block</text>
  </svg>
  <figcaption>Every unit ends in exactly one of four results; a failure turns its dependents into early exits</figcaption>
</figure>

## Save the plan of every unit

A reviewed plan should be the thing that gets applied. For a queue, `--out-dir` saves one plan file per unit in a tree that mirrors the stack, and `--json-out-dir` writes the JSON form for tools:

```
terragrunt run --all --out-dir ../plans --json-out-dir ../plans plan
```

```
plans
├── app
│   ├── tfplan.json
│   └── tfplan.tfplan
├── cache
│   ├── tfplan.json
│   └── tfplan.tfplan
├── db
│   └── ...
└── network
    └── ...
```

Run the apply with the same directory and every unit applies its own saved plan:

```
terragrunt run --all --non-interactive --out-dir ../plans apply
```

| Detail | Rule |
|---|---|
| a plan is missing for a unit | the apply fails: plan first, for every unit in scope |
| the plan used a filter | give the apply the identical filter, so both see the same set of units |
| a destroy | `plan -destroy` with `--out-dir`, then a normal `apply` with the same directory |
| mock outputs in the plan | the saved plan holds the mock values; avoid mocks in plans that you intend to apply |

> **Key idea:** The summary tells a human what happened; `--report-file` gives a script the same facts, with a cause for every failure and the name of the unit that blocked each early exit. `--out-dir` stores one plan per unit so the apply uses exactly what was reviewed.
