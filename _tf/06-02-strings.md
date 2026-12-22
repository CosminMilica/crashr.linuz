---
title: "Strings"
order: 2
level: expressions
summary: "Quoted strings and escapes, heredocs, interpolation, template directives with if and for, strip markers, and when to use jsonencode instead."
topics: ["heredoc", "interpolation", "template directive", "jsonencode"]
takeaways:
  - "Interpolation inserts a value and `%{if}` or `%{for}` directives choose or repeat text; doubling the opening symbol is literal."
  - "A string that is only one interpolation of `var.port` is just `var.port` with noise, and it turns a number into a string."
  - "Heredocs hold multi-line text; `<<-` strips the common leading spaces so it fits in an indented block."
  - "A `~` next to the braces strips whitespace and line breaks on its side, removing blank lines around `for` directives."
  - "Never hand-write JSON or YAML in strings; use `jsonencode` or `yamlencode`, and `templatefile` for long text."
---

## Quoted strings and escapes

A quoted string sits between straight double quotes. A backslash starts an escape:

| Write | Get |
|---|---|
| `\n`, `\r`, `\t` | newline, carriage return, tab |
| `\"` | a quote that does not end the string |
| `\\` | one backslash |
| `\u00e9`, `\U0001F600` | a Unicode character (4 or 8 hex digits) |
| `$${` | the three characters `${` (no interpolation) |
| `%%{` | the three characters `%{` (no directive) |

The last two matter when you generate files that use the same symbols, such as shell scripts or other template languages.

## Interpolation and directives

Inside a quoted string or a heredoc, two sequences start the template language. Everything else is literal text.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>"Hello, </code><small>literal</small></span>
    <span class="part part--1"><code>${var.name}</code><small>interpolation</small></span>
    <span class="part part--plain"><code>: </code><small>literal</small></span>
    <span class="part part--2"><code>%{if var.admin}</code><small>directive</small></span>
    <span class="part part--plain"><code>admin</code><small>literal</small></span>
    <span class="part part--2"><code>%{endif}</code><small>directive</small></span>
    <span class="part part--plain"><code>"</code><small>end</small></span>
  </div>
  <figcaption>One string with an interpolation and an if directive: <code>${ }</code> inserts a value, <code>%{ }</code> controls which text is produced</figcaption>
</figure>

**Interpolation** `${ expression }` evaluates the expression, converts the result to a string if needed and inserts it. Any expression works, including function calls and conditionals: `"${var.prefix}-${upper(var.env)}"`.

> **Note:** a string that is only one interpolation, `"${var.port}"`, is just `var.port` with extra noise (and it turns a number into a string). Write the bare reference.

**Directives** `%{ ... }` choose or repeat text. There are two:

| Directive | Meaning |
|---|---|
| `%{if COND}` ... `%{else}` ... `%{endif}` | include one text or the other (`else` is optional; without it the result is empty) |
| `%{for x in COLLECTION}` ... `%{endfor}` | repeat the text once per element, joining the results (`for k, v in map` and `for i, v in list` also work) |

```hcl
locals {
  greeting = "Hello, %{if var.name != ""}${var.name}%{else}stranger%{endif}!"
}
```

With the default empty `name`, `local.greeting` is `"Hello, stranger!"`.

## Heredocs

For multi-line text use a **heredoc**: `<<` and a word you pick, the lines, then the word alone on a line. By habit the word is `EOT` (end of text). Backslashes are not escapes inside a heredoc, so paths and regular expressions stay as written; only `${`, `%{` and their doubled forms are special.

The plain form keeps every space, so the text must start at the left margin, which looks wrong inside an indented block. The **indented** form `<<-` removes the common leading spaces of all lines:

```hcl
resource "local_file" "motd" {
  filename = "${path.module}/motd.txt"
  content  = <<-EOT
    Welcome to ${terraform.workspace}.
      Indented lines stay relatively indented.
  EOT
}
```

The file contains the two lines with four spaces removed from both, so the second is still two spaces deeper than the first.

> **Note:** do not build JSON or YAML from strings or heredocs. A missing quote or comma is a runtime error far from the cause. Let Terraform write valid syntax: `jsonencode({ a = 1, b = "hello" })` gives `{"a":1,"b":"hello"}`, and `yamlencode` does the same for YAML.

## Directives on many lines, and the strip marker

A `for` directive over several lines leaves the line breaks around the directives in the output. Take this template, written flush left in a plain heredoc:

```hcl
raw_hosts = <<EOT
%{for h in var.hosts}
server ${h}
%{endfor}
EOT
```

With two hosts the result has blank lines around every entry:

```
"\nserver 10.0.0.4\n\nserver 10.0.0.9\n\n"
```

Add a **strip marker** `~` next to the braces. It deletes all whitespace, including line breaks, on its side of the sequence: after `%{for ...~}` it eats the newline that follows, and before `~}` it eats the whitespace that precedes.

```hcl
hosts_file = <<EOT
%{for i, h in var.hosts~}
server${i} ${h}
%{endfor~}
EOT
```

```
"server0 10.0.0.4\nserver1 10.0.0.9\n"
```

One line per host, no blank lines. The marker works on `${ }` too.

When a template needs directives, use a heredoc and write it over several lines. Keep quoted strings for plain interpolation. For anything longer than a screen, move the text into its own file and render it with `templatefile` (the Functions section).

> **Key idea:** `${ }` inserts a value and `%{ }` makes an if or a for inside text. Use heredocs for multi-line text, `~` to remove the stray line breaks around directives, `$${` and `%%{` for literal symbols, and `jsonencode` or `yamlencode` instead of hand-written JSON or YAML.
