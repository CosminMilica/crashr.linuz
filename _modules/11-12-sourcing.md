---
title: "Sourcing files"
order: 12
level: shell-scripts
summary: "Pull another file's variables and definitions into your script with the dot command, and how that differs from running it."
topics: [". file", "source", "config"]
takeaways:
  - "`. ./config.sh` runs a file in the current shell, so its variables and definitions stay afterwards."
  - "Running `./file` starts a child shell: its `cd`, variables and `exit` do not affect you."
  - "`. config.sh` without a slash searches `PATH`; use `. ./config.sh` or `. \"$(dirname \"$0\")/config.sh\"` to be exact."
  - "`source` is bash's name for `.`; only source files you trust and only trusted users can write."
---

## The dot command

`.` (a single dot) reads another file and runs its commands **in the current shell**, as if they were pasted into your script. This is called **sourcing** the file. It is the usual way to share settings between scripts:

```sh
# config.sh
backup_dir=/srv/backup
keep_days=14
```

```sh
#!/bin/sh
. ./config.sh
echo "Backing up to $backup_dir, keeping $keep_days days"
```

## Sourcing vs running

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 140" role="img" aria-label="Sourcing with dot runs the file in the same shell, so its variables stay. Running ./other.sh starts a new shell, and only its output and exit code come back.">
    <defs><marker id="sourcing-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 62L338 32" marker-end="url(#sourcing-head)" />
    <path class="edge" d="M172 78L338 108" marker-end="url(#sourcing-head)" />
    <text class="edge-label" x="255" y="34">. ./config.sh</text>
    <text class="edge-label" x="255" y="122">./other.sh</text>
    <g class="node node--proc"><rect x="1" y="50" width="170" height="40" rx="8" /><text x="86" y="70">your script</text></g>
    <g class="node node--ok"><rect x="340" y="10" width="378" height="40" rx="8" /><text x="529" y="30">same shell: variables stay</text></g>
    <g class="node node--muted"><rect x="340" y="90" width="378" height="40" rx="8" /><text x="529" y="110">new shell: output + exit code</text></g>
  </svg>
  <figcaption>A script you run can't change your variables; a file you source can</figcaption>
</figure>

| | `. ./file` | `./file` or `sh file` |
|---|---|---|
| Runs in | the current shell | a new shell process |
| Variables it sets | stay afterwards | are gone |
| `cd` inside it | moves you too | moves only the child |
| `exit` inside it | ends **your** script | ends only the child |
| Needs the `x` bit | no | yes for `./file` |

That is also how your shell loads startup files such as `.bashrc` (see [Dot files]({{ site.baseurl }}{% link _modules/02-07-dot-files.md %})).

## Finding the file

| Form | Notes |
|---|---|
| `. ./config.sh` | relative to the **current directory**, not the script's |
| `. "$(dirname "$0")/config.sh"` | next to the script, wherever you run it from |
| `. config.sh` | no slash: `sh` searches `PATH` for it, not the current directory |
| `source config.sh` | bash's name for `.`; not available in plain `sh` |

> **Note:** a sourced file runs with all the power of your script. Only source files you trust, and that only trusted users can write.

> **Key idea:** `. file` runs a file inside the current shell, so its variables and definitions stay. Running a script starts a separate shell that can only hand back output and an exit code.
