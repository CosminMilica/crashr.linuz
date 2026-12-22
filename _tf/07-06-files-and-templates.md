---
title: "Files & templates"
order: 6
level: functions
summary: "Read files, list them with fileset, and render text with templatefile, including loops and conditions."
topics: ["file", "fileset", "templatefile", "path.module"]
takeaways:
  - "Build file paths from `path.module`; a bare relative path resolves against where you ran Terraform."
  - "`file` and `templatefile` run while validating, so the file must exist before the run starts."
  - "`for_each = fileset(dir, \"*.json\")` makes one instance per file, keyed by file name."
  - "`templatefile(path, vars)` fills a `.tftpl` file; a `~` inside a directive strips the blank lines it would leave."
  - "For JSON or YAML output put one `jsonencode` call in the template, and use `templatestring` for a template held in a value."
---

## Reading files

| Function | Returns | Example |
|---|---|---|
| `file(path)` | the content as text (UTF-8 only) | `file("${path.module}/motd.txt")` |
| `filebase64(path)` | the content as Base64, for binary files | `filebase64("${path.module}/logo.png")` |
| `fileexists(path)` | `true` or `false` | `fileexists("${path.module}/extra.tf")` |
| `fileset(dir, pattern)` | a set of matching file names, relative to `dir` | `fileset(path.module, "conf/*.json")` |
| `basename`, `dirname` | last part, or everything before it | `basename("/a/b/c.txt")` is `"c.txt"` |
| `abspath`, `pathexpand` | make a path absolute, or expand a leading `~` | `pathexpand("~/key.pem")` |

Always build the path from `path.module` (the folder of the current module), as in the table. A bare relative path such as `"motd.txt"` is resolved against the directory where you *ran* Terraform, so it breaks as soon as the code becomes a module. `path.root` is the root module's folder and `path.cwd` is the working directory; `path.module` is almost always the one you want.

Two limits catch beginners:

- **The file must exist before the run starts.** `file` and `templatefile` execute while Terraform validates the configuration, so they cannot read something another resource creates in the same run. If a resource writes a file, read it with a data source from the provider instead, such as `local_file`.
- **`file` text is not secret.** A key read with `file` and passed to a resource ends up in plan and state like any value (the Secrets section).

`chomp(file(...))` removes a trailing newline when the file holds one value, such as a version string.

## Recipe: one resource per file

`fileset` is the way to say "for every file in this folder". It returns a set of strings, which is exactly what `for_each` accepts.

```hcl
resource "terraform_data" "config" {
  for_each = fileset("${path.module}/conf", "*.json")
  input    = file("${path.module}/conf/${each.key}")
}
```

With `conf/a.json` and `conf/b.json`, you get two instances, keyed `a.json` and `b.json`. Adding a third file adds a third instance, and nothing else changes. The pattern understands `*`, `?`, `[...]` and `**` for any depth.

## Templates

A **template** is a text file with holes. `templatefile(path, vars)` fills the holes from an object you pass in and returns the text.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 174" role="img" aria-label="A template file named app.tftpl and a vars object are the two inputs of templatefile. It returns a rendered string. The string goes into a resource argument, for example the content of a local file or a cloud-init user data field.">
    <defs><marker id="tpl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="14" width="190" height="44" rx="8" /><text x="96" y="36">app.tftpl</text></g>
    <g class="node node--muted"><rect x="1" y="108" width="190" height="44" rx="8" /><text x="96" y="130">vars object</text></g>
    <g class="node node--proc"><rect x="266" y="62" width="190" height="44" rx="8" /><text x="361" y="84">templatefile()</text></g>
    <g class="node node--ok"><rect x="531" y="62" width="168" height="44" rx="8" /><text x="615" y="84">rendered text</text></g>
    <path class="edge" d="M193 36C230 36 230 76 264 76" marker-end="url(#tpl-head)" />
    <path class="edge" d="M193 130C230 130 230 92 264 92" marker-end="url(#tpl-head)" />
    <path class="edge" d="M458 84H529" marker-end="url(#tpl-head)" />
    <text class="edge-label" x="494" y="72">string</text>
  </svg>
  <figcaption>The template stays in its own file, the variables come from the configuration</figcaption>
</figure>

The file uses the same syntax as strings in `.tf` files: `${name}` inserts a value, and `%{ ... }` starts a directive for loops and conditions. Name the file with a `.tftpl` suffix so editors can recognise it. Inside, every key of the vars object is a variable, and every built-in function is available (except `templatefile` itself).

`app.tftpl`:

```
server {
  name = "${name}"
%{ if tls ~}
  listen = 443
%{ else ~}
  listen = 80
%{ endif ~}
  upstreams = ${jsonencode([for h in hosts : "${h}:${port}"])}
}
```

Called like this:

```hcl
output "rendered" {
  value = templatefile("${path.module}/app.tftpl", {
    name  = "api"
    tls   = true
    hosts = ["a", "b"]
    port  = 8080
  })
}
```

The result:

```
server {
  name = "api"
  listen = 443
  upstreams = ["a:8080","b:8080"]
}
```

Directives in short:

| Syntax | Meaning |
|---|---|
| `%{ for x in list }` ... `%{ endfor }` | repeat the text for every element (also `for k, v in map`) |
| `%{ if cond }` ... `%{ else }` ... `%{ endif }` | include text conditionally |
| a `~` inside the braces: `%{ if tls ~}` | strip the whitespace and newline next to the directive |

Without the `~`, each directive line leaves a blank line in the output. Add it to every directive and the output is tight. A loop looks like this:

```
%{ for addr in ip_addrs ~}
backend ${addr}:${port}
%{ endfor ~}
```

> **Note:** If the output is JSON or YAML, do not write the loops as template directives. Make the whole template one `${jsonencode(...)}` or `${yamlencode(...)}` call, like the `upstreams` line above. The function handles quotes, commas and escaping, and the result is always valid.

## Templates held in a string: `templatestring`

`templatefile` reads from disk. `templatestring(value, vars)` renders a template that you already have as a string value, for example one returned by a data source or kept in a variable. Its first argument must be a reference to such a value, not a literal.

```hcl
variable "greeting" {
  type    = string
  default = "Hello, $${who}!"
}

output "message" {
  value = templatestring(var.greeting, { who = "world" })
}
```

The `$${` in the default is how you write a literal `${` inside a Terraform string, so that the template is stored unrendered. Building a template dynamically from other strings and then rendering it is possible, but hard to read and easy to feed with unexpected input, so avoid it when a file or an inline `jsonencode` will do.

## Which one?

| You need | Use |
|---|---|
| the file as is | `file()` |
| every file in a folder | `fileset()` with `for_each` |
| text with a few values inserted | `templatefile()` or a heredoc with `${}` |
| JSON or YAML output | `jsonencode`/`yamlencode`, inline or inside a template |
| a template that comes from a data source | `templatestring()` |

> **Key idea:** Read files with paths built from `path.module`, remember they must exist before the run starts, and keep generated text in a `.tftpl` template or, for JSON and YAML, in one `jsonencode` call.
