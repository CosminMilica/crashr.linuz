---
title: "Output & query"
order: 4
level: cli-and-sdks
summary: "Control what the CLI prints: output formats, server-side filters, --query with JMESPath, jq, JSON input files and shell quoting."
topics: ["--query", "JMESPath", "--filters", "--output"]
takeaways:
  - "`--filters` is applied by AWS and shrinks the response; `--query` is applied by the CLI after the response arrives."
  - "Reach for `--filters` first and `--query` second: less data crosses the network and the query has less to chew."
  - "With `--output text` the query runs once per page, so scripts should use `json` and `jq` or a single value."
  - "In bash use single quotes with backtick literals, or double quotes with 'raw strings'; never backticks inside double quotes."
  - "Set `--no-cli-pager` or `AWS_PAGER=\"\"` in scripts so nothing waits for a keypress."
---

## What happens to a response

A CLI command is a pipeline. The order matters because each stage can only work with what the previous stage gave it.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 112" role="img" aria-label="Pipeline: the service API applies the --filters of the request, the CLI collects all pages, the --query expression picks fields on the client, and --output formats the result for standard output.">
    <defs><marker id="a0204-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="26" width="140" height="60" rx="8" /><text x="70" y="46">service API</text><text x="70" y="66">--filters</text></g>
    <g class="node node--muted"><rect x="200" y="26" width="140" height="60" rx="8" /><text x="270" y="46">pages</text><text x="270" y="66">merged</text></g>
    <g class="node node--proc"><rect x="400" y="26" width="140" height="60" rx="8" /><text x="470" y="46">CLI</text><text x="470" y="66">--query</text></g>
    <g class="node node--ok"><rect x="600" y="26" width="140" height="60" rx="8" /><text x="670" y="46">stdout</text><text x="670" y="66">--output</text></g>
    <path class="edge" d="M142 56H198" marker-end="url(#a0204-arrow)" />
    <path class="edge" d="M342 56H398" marker-end="url(#a0204-arrow)" />
    <path class="edge" d="M542 56H598" marker-end="url(#a0204-arrow)" />
    <text class="edge-label" x="170" y="46">JSON</text>
    <text class="edge-label" x="370" y="46">JSON</text>
    <text class="edge-label" x="570" y="46">JSON</text>
  </svg>
  <figcaption>Filters run at AWS, the query and the format run on your machine</figcaption>
</figure>

## Output formats

`--output` (or `output =` in a profile, or `AWS_DEFAULT_OUTPUT`) picks the last stage.

| Format | Looks like | Use it for |
|---|---|---|
| `json` | the full response, the default | scripts that parse it with `jq` or Python |
| `yaml` | the same data as YAML | reading by humans, config-like output |
| `yaml-stream` | YAML streamed page by page | very large results |
| `text` | tab-separated lines | `grep`, `awk`, `cut`, a single value in a shell variable |
| `table` | an ASCII table | a quick look at a small result |
| `off` | nothing on stdout | CI steps where only the exit code counts |

## Filter at AWS first: --filters

Most `describe-*` and `list-*` operations can filter on the server. The option name varies (`--filters`, `--filter`, `--filter-expression`, `--owner-ids`) so read the command's help. For EC2 the filter is a name and a list of values, and the tag filter is written `tag:KEY`:

```
$ aws ec2 describe-instances \
    --filters Name=tag:Service,Values=shop-api Name=instance-state-name,Values=running
```

Several filters are combined with AND; several values inside one filter with OR. The `Name=...,Values=...` form is the CLI's **shorthand syntax** for a JSON structure. A long list is easier to keep in a file:

```json
[
  {"Name": "tag:Service", "Values": ["shop-api"]},
  {"Name": "instance-state-name", "Values": ["running", "pending"]}
]
```

```
$ aws ec2 describe-instances --filters file://filters.json
```

The `file://` prefix reads a parameter value from a file, and the path is relative to the current directory (`file:///tmp/f.json` is absolute). The same trick feeds policies, task definitions and user data into commands. Server-side filtering makes the response smaller, which makes it faster and cheaper than fetching everything and discarding most of it.

## Query on the client: --query

`--query` takes a **JMESPath** expression and keeps only what it selects. It is applied to the whole response by the CLI, so use it to shape output, not to save bandwidth. The examples below run against the `describe-instances` response, where instances sit in `Reservations[].Instances[]`.

| Goal | Expression | Result |
|---|---|---|
| one field of every instance | `Reservations[].Instances[].InstanceId` | list of ids |
| several fields as rows | `Reservations[].Instances[].[InstanceId, InstanceType, State.Name]` | list of lists |
| named fields as objects | `Reservations[].Instances[].{Id: InstanceId, Type: InstanceType}` | list of objects |
| keep matching items | `Reservations[].Instances[?State.Name=='running'].InstanceId[]` | list of ids |
| a function in the filter | `Reservations[].Instances[?starts_with(InstanceType, 't3')][].InstanceId` | list of ids |
| a number compared | ``Volumes[?Size > `50`].VolumeId`` | list of ids |
| how many | `length(Reservations[].Instances[])` | a number |
| newest by a field | `sort_by(Reservations[].Instances[], &LaunchTime)[-1].InstanceId` | one id |
| a tag value by key | <code>Reservations[].Instances[].{Id: InstanceId, Name: Tags[?Key=='Name'] &#124; [0].Value}</code> | objects; `null` when no tag |

The pieces you need to read these:

- `[]` flattens one level of nesting. Without it you get a list of lists, one per reservation.
- `[?expression]` keeps the items for which the expression is true. Strings in it are written `'raw'` and numbers or booleans in backticks.
- `[a, b]` after a path builds a list per item, `{k: a}` builds an object.
- `|` pipes the result into the next expression, which is how `[0]` picks the first match of a filter.
- `&Field` in `sort_by`, `max_by` and `min_by` means "the value of that field"; `[-1]` is the last item.

> **Note:** Tags are a list of `{Key, Value}` pairs, not a map, so a tag lookup is always a filter on `Key`. An instance with no tags at all has no `Tags` key; the lookup gives `null`, and `[?!Tags]` finds those instances.

### Quoting in bash

The shell sees your expression first. Two forms are safe:

```
$ aws ec2 describe-volumes --query 'Volumes[?Size > `50`].VolumeId'
$ aws ec2 describe-instances --query "Reservations[].Instances[?State.Name=='running'].InstanceId[]"
```

Use single quotes around the expression when it contains backticks, and double quotes when it contains `'raw strings'`. Backticks inside double quotes are command substitution, which is the most common reason a copied query "does nothing".

### The text-output trap

Output goes through pagination before the query. With `--output json` or `yaml` the CLI waits for every page, merges them and runs your query **once**. With `--output text` it runs the query **once per page**, so a query like `[0]` returns the first match of every page, and you get extra lines. For scripts, either request one value that cannot repeat, or take `json` and let `jq` do the rest:

```
$ aws ec2 describe-instances --filters Name=instance-state-name,Values=running \
    --query 'Reservations[].Instances[].[InstanceId, PrivateIpAddress]' --output json \
  | jq -r '.[] | @tsv'
```

`jq` can do things JMESPath cannot, such as building new strings or reading a file along the way. The CLI's built-in `--query` is enough for selecting and renaming; use `jq` for the rest. The two meet well in a pipe (the pipes lesson in the Linux course covers the shell side: [Redirection & pipes]({{ site.baseurl }}{% link _modules/02-14-redirection-and-pipes.md %})).

## Files in, files out

Commands with many parameters can read all of them from a file. `--generate-cli-skeleton` prints an empty JSON template with every parameter of the operation, named as the API names them (`InstanceId`, not `instance-id`). Fill it in and pass it back with `--cli-input-json`:

```
$ aws ec2 describe-instances --generate-cli-skeleton input > describe.json
$ aws ec2 describe-instances --cli-input-json file://describe.json
```

Parameters you add on the command line are combined with the file, so a skeleton can hold the settings you reuse while the command carries the ones that change. Hand-written commands such as `aws s3 cp` do not support skeletons. For YAML use `yaml-input` and `--cli-input-yaml`. Binary parameters (a Lambda payload, KMS plaintext) are base64 by default; give a file as `fileb://path` to pass its raw bytes.

## Keep scripts quiet

CLI v2 sends output through a pager, and colors it for terminals. In a script or a CI job, switch both off so nothing blocks and logs stay clean:

```
$ export AWS_PAGER=""
$ aws ec2 describe-regions --no-cli-pager --color off --output json
```

> **Key idea:** Let AWS filter with `--filters`, let the CLI shape with `--query`, pick `json` plus `jq` for anything a script depends on, and mind the shell quoting.
