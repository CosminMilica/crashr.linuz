---
title: "Logging"
order: 5
level: tg-scale
summary: "Log levels, the unit prefix that makes parallel output readable, the four log formats, custom formats, and the flags that quiet Terragrunt down."
topics: ["--log-level", "--log-format", "--log-custom-format", "--log-disable"]
takeaways:
  - "Terragrunt's own messages use `error`, `warn`, `info`, `debug` and `trace`; the tool's output arrives at `stdout` and `stderr`."
  - "The `[unit]` prefix is what makes interleaved parallel logs readable and greppable."
  - "`--log-format` picks `pretty`, `bare`, `key-value` or `json`; `--log-custom-format` builds your own from `%` placeholders."
  - "`--log-disable` is closest to running `tofu` directly, and `output -json` passes through undecorated."
  - "In CI set `TG_NO_COLOR=true` and `TG_NON_INTERACTIVE=true` once; every flag has a `TG_` twin."
---

## Two kinds of messages

Terragrunt is an orchestrator, so its output is a mix of its own messages and the output of the tool it runs. It sorts them with seven log levels:

| Level | Used for |
|---|---|
| `error`, `warn`, `info` | Terragrunt's own messages (default level: `info`) |
| `debug`, `trace` | what Terragrunt does and why, in more and more detail |
| `stdout`, `stderr` | what `tofu` printed on its standard output or error |

`stdout` and `stderr` are not standard levels. Terragrunt captures the output of the tool it runs, adds information to it, and logs it at those two levels. The exception is output nobody asked for: the `init` that auto-init runs before your `plan` is logged at `info` because you never typed that command. Pick the level with `--log-level` or `TG_LOG_LEVEL`:

```bash
terragrunt run --log-level debug -- plan
```

## Anatomy of a line

Look at one line from a `run --all`:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>14:17:21.274</code><small>time</small></span>
    <span class="part part--2"><code>STDOUT</code><small>level</small></span>
    <span class="part part--3"><code>[cache]</code><small>unit prefix</small></span>
    <span class="part part--4"><code>tofu:</code><small>tool</small></span>
    <span class="part part--plain"><code>Initializing the backend...</code><small>message</small></span>
  </div>
  <figcaption>The prefix is the difference between readable and unreadable output when units run in parallel</figcaption>
</figure>

Without the prefix you could not tell which of three parallel runs printed a line. The same run in the `bare` format below shows the problem: three plans one after the other with nothing to say whose is whose.

## The four formats

`--log-format` (`TG_LOG_FORMAT`) selects how a line is written. The same plan line in each format:

| Format | A line looks like | Use |
|---|---|---|
| `pretty` (default) | `14:22:13.772 STDOUT [app] tofu: Plan: 1 to add, ...` | reading at a terminal |
| `bare` | `Plan: 1 to add, 0 to change, 0 to destroy.` | exactly what the tool printed, no metadata |
| `key-value` | `level=stdout prefix=app tf-path=tofu msg=Plan: 1 to add, ...` | grep and log shippers that like `key=value` |
| `json` | `{"level":"stdout", "working-dir":"app", "msg":"Plan: ..."}` | programs; one JSON object per message |

`key-value` and `json` also carry a `time` field. Both formats are built from the custom-format syntax, which you can use yourself.

### Custom formats

`--log-custom-format` takes a string made of text and **placeholders**. A placeholder starts with `%`; write `%%` for a literal percent sign.

| Placeholder | Value |
|---|---|
| `%time` | the current time |
| `%interval` | seconds since Terragrunt started |
| `%level` | the log level |
| `%prefix` | the working directory the message belongs to |
| `%msg` | the message |
| `%tf-path`, `%tf-command`, `%tf-command-args` | the tool, its command and its arguments |
| `%t`, `%n` | an indent, a newline |

A placeholder can take options in brackets: `%level(format=short,case=upper)`. Options that work on every placeholder include `case`, `width`, `align`, `prefix`, `suffix`, `color` and `escape=json`. Placeholder-specific ones include `%level(format=full|short|tiny)`, `%time(format=...)` with a pattern such as `H:i:s`, and `%prefix(path=short-relative)`.

```console
$ terragrunt run --all \
    --log-custom-format '%time(format=H:i:s) %level(format=short,case=upper) %prefix(path=short-relative) %msg' \
    -- plan
14:18:21 INF  The following units will be run, starting with dependencies and then their dependents:
14:18:21 STD app Plan: 1 to add, 0 to change, 0 to destroy.
14:18:21 STD cache Plan: 1 to add, 0 to change, 0 to destroy.
14:18:21 STD db Plan: 1 to add, 0 to change, 0 to destroy.
```

Add `escape=json` when a message goes into a JSON string, because messages contain quotes and newlines:

```console
$ terragrunt run --all --log-custom-format 'level=%level unit=%prefix(path=short-relative) msg=%msg(escape=json)' -- plan
level=stdout unit=app msg=Plan: 1 to add, 0 to change, 0 to destroy.
level=stdout unit=db msg=Plan: 1 to add, 0 to change, 0 to destroy.
```

> **Note:** A bracket right after a placeholder is read as its options. To print literal brackets, put an empty pair first: `%time()(text)`.

## Reading parallel logs

Terragrunt prints the output of each unit line by line as it arrives. It buffers one line at a time so two units never mix text inside a line, but multi-line output from units that run together is interleaved, line by line. The prefix is what lets you take it apart afterwards:

```console
$ terragrunt run --all --no-color --non-interactive apply > logs
$ grep '\[unit1\]' logs
```

Output that you want to feed to another program is not decorated. Commands such as `terragrunt output -json` are recognised, and the tool's output is passed through unchanged, so `terragrunt output -json | jq .something` works.

## Quieting down

| Flag | Effect |
|---|---|
| `--log-level warn` | only warnings and errors from Terragrunt itself |
| `--log-disable` | no Terragrunt logging at all; the tool's own output is still shown (it turns on `--tf-forward-stdout`) |
| `--no-color` | no colours in Terragrunt's logs or in the tool's output; use it in CI and when writing to files |
| `--log-show-abs-paths` | show absolute paths instead of relative ones |
| `--non-interactive` | answer "yes" to prompts, except the one that asks about pulling in external dependencies, which stays "no" |
| `--no-tips`, `--no-tip <name>` | hide all tips, or one tip by name |

Tips are the lines starting `TIP (debugging-docs):` that Terragrunt adds after an error. The name in brackets is what `--no-tip` takes.

`--log-disable` is the closest to running `tofu` directly:

```console
$ terragrunt plan --no-color --log-disable
OpenTofu used the selected providers to generate the following execution
plan. Resource actions are indicated with the following symbols:
  + create
...
```

In a pipeline, a good default is `--no-color --non-interactive` for every command, set once through the environment (`TG_NO_COLOR=true`, `TG_NON_INTERACTIVE=true`). Every flag in this module has a `TG_` variable of the same name.

> **Key idea:** Terragrunt logs its own work at `error` to `trace` and the tool's output at `stdout` and `stderr`, with a `[unit]` prefix that keeps parallel runs readable. Choose `--log-format` or `--log-custom-format` for machines, `--log-level` for detail, and `--no-color --non-interactive` for CI.
