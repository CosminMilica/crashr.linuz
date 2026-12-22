---
title: "Heredocs"
order: 9
level: shell-scripts
summary: "Here documents: feed a block of text to a command's standard input, with or without variables."
topics: ["here document", "EOF", "cat"]
takeaways:
  - "`cmd <<EOF` feeds the following lines, up to a line holding only `EOF`, to the command's standard input."
  - "The closing marker must stand alone: no spaces before or after it."
  - "Variables and `$( )` expand inside; quote the marker as `<<'EOF'` to keep everything literal."
  - "`<<-EOF` strips leading tabs (not spaces); redirect as usual, e.g. `cat > app.conf <<EOF`."
---

## A block of text as input

To print or pass on many lines of text, a **here document** beats a pile of `echo` commands:

```sh
#!/bin/sh
now=$(date)
cat <<EOF
Date: $now
The line above came from the date command.
It's still not a very interesting command.
EOF
```

`<<EOF` tells the shell: "the lines that follow, up to a line that is only `EOF`, are this command's standard input."

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 70" role="img" aria-label="The lines between &lt;&lt;EOF and EOF go to the standard input of cat, which writes them to standard output.">
    <defs><marker id="heredocs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 35H298" marker-end="url(#heredocs-head)" />
    <path class="edge" d="M402 35H498" marker-end="url(#heredocs-head)" />
    <text class="edge-label" x="260" y="25">stdin</text>
    <text class="edge-label" x="450" y="25">stdout</text>
    <g class="node node--muted"><rect x="1" y="15" width="220" height="40" rx="8" /><text x="111" y="35">lines up to EOF</text></g>
    <g class="node node--proc"><rect x="300" y="15" width="100" height="40" rx="8" /><text x="350" y="35">cat</text></g>
    <g class="node node--muted"><rect x="500" y="15" width="138" height="40" rx="8" /><text x="569" y="35">terminal</text></g>
  </svg>
  <figcaption>A here document is just another way to fill standard input</figcaption>
</figure>

| Rule | Detail |
|---|---|
| the marker | any word, the same at both ends. `EOF` or `END` in capitals by convention |
| the closing line | the marker alone: no spaces before or after it |
| inside | variables and `$( )` expand, like in double quotes. Quotes themselves are kept as typed |
| `<<'EOF'` | quoting the marker turns expansion off: everything is literal |
| `<<-EOF` | strips leading **tabs** (not spaces), so you can indent the block |

## Any command, any destination

The command doesn't have to be `cat`, and you can redirect its output as usual (see [Redirection & pipes]({{ site.baseurl }}{% link _modules/02-14-redirection-and-pipes.md %})). Writing a small config file:

```sh
#!/bin/sh
port=${1:-8080}
cat > app.conf <<EOF
listen = 0.0.0.0:$port
log    = /var/log/app.log
EOF
```

`${1:-8080}` means "`$1`, or `8080` if it is empty". Keeping a literal block, for example a script snippet full of `$`:

```sh
cat <<'EOF'
Usage: run with $HOME set, e.g. HOME=/tmp ./tool
EOF
```

> **Key idea:** `cmd <<EOF ... EOF` sends the lines in between to `cmd`'s standard input. Variables expand inside unless you quote the marker as `<<'EOF'`.
