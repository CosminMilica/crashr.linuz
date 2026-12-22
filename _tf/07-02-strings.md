---
title: "String functions"
order: 2
level: functions
summary: "Build, split, search and clean strings: format, join, split, replace, regex, trim functions and case."
topics: ["format", "join", "regex", "trimprefix"]
takeaways:
  - "`format(\"%s-%03d\", \"web\", 7)` gives `web-007`; `join` and `split` convert lists and strings, and `split` keeps empty items."
  - "`startswith`, `endswith` and `strcontains` return bools, which fit straight into validation conditions."
  - "`trimprefix` and `trimsuffix` remove an exact word, `trim` a set of characters, and `chomp(file(...))` the trailing newline."
  - "`regex` fails when nothing matches; test with `can(regex(...))` or `regexall`, and prefer named groups."
  - "In a quoted string double the backslashes (`\"\\\\d+\"`); the dialect is RE2, with no look-ahead or back-references."
---

## Build a string

You have already met `"${var.a}-${var.b}"` interpolation. Reach for a function when you need padding, number formatting or a whole list at once.

| Function | What it does | Example | Result |
|---|---|---|---|
| `format(spec, args...)` | printf-style formatting | `format("%s-%03d", "web", 7)` | `"web-007"` |
| `formatlist(spec, lists...)` | one string per element | `formatlist("%s:%d", ["a", "b"], 80)` | `["a:80", "b:80"]` |
| `join(sep, list)` | glue a list into one string | `join(",", ["a", "b"])` | `"a,b"` |
| `split(sep, str)` | cut a string into a list | `split(",", "a,b,,c")` | `["a", "b", "", "c"]` |

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>format(</code><small>function</small></span>
    <span class="part part--2"><code>"%s-%03d"</code><small>spec: text + verbs</small></span>
    <span class="part part--3"><code>"web", 7</code><small>values</small></span>
    <span class="part part--4"><code>)</code><small>"web-007"</small></span>
  </div>
  <figcaption>The spec holds the verbs, the remaining arguments fill them in order</figcaption>
</figure>

The verbs you need: `%s` string, `%d` whole number, `%f` decimal, `%t` bool, `%v` any value in a default form, `%q` quoted string, and `%%` for a literal percent sign. A width and zero padding go between: `%03d`. `formatlist` works like `format` but returns a list; if you pass lists, they must have the same length, and plain values are repeated for each element.

`join` and `split` are the usual pair for turning a comma-separated variable into a list and back. Note that `split` keeps empty items, and `compact` (the Collections lesson) removes them.

```hcl
variable "zones" {
  type    = string
  default = "eu-west-1a, eu-west-1b"
}

locals {
  zone_list = [for z in split(",", var.zones) : trimspace(z)]
  zone_ids  = formatlist("zone-%s", local.zone_list)
}
```

## Search and test

| Function | Question it answers | Example |
|---|---|---|
| `startswith(s, p)` | does it begin with `p`? | `startswith("prod-db", "prod")` is `true` |
| `endswith(s, x)` | does it end with `x`? | `endswith("main.tf", ".tf")` is `true` |
| `strcontains(s, x)` | is `x` anywhere inside? | `strcontains("abc", "b")` is `true` |
| `length(s)` | how many characters? | `length("héllo")` is `5` |

They return a bool, so they fit straight into a variable `validation` condition or a conditional.

## Change a string

| Function | Effect | Example | Result |
|---|---|---|---|
| `lower`, `upper` | change case | `upper("abc")` | `"ABC"` |
| `title` | capital first letter of each word | `title("hello big world")` | `"Hello Big World"` |
| `substr(s, offset, length)` | cut a piece; a negative offset counts from the end | `substr("terraform", 0, 4)` | `"terr"` |
| `replace(s, old, new)` | replace every occurrence | `replace("hello world", "o", "0")` | `"hell0 w0rld"` |
| `strrev` | reverse the characters | `strrev("abc")` | `"cba"` |
| `urlencode` | escape for a URL query | `urlencode("a b&c")` | `"a+b%26c"` |

`replace` has a second mode: if the search text starts and ends with `/`, it is a regular expression, and `$1` style references work in the replacement.

```
> replace("a.b.c", "/\\./", "-")
"a-b-c"
```

## Trim

Cleaning input is the most common job of all. Pick the trimmer by what you remove.

| Function | Removes | Example | Result |
|---|---|---|---|
| `trimspace` | whitespace at both ends | `trimspace("  hi \n")` | `"hi"` |
| `trimprefix` | one exact prefix, if present | `trimprefix("refs/heads/main", "refs/heads/")` | `"main"` |
| `trimsuffix` | one exact suffix, if present | `trimsuffix("main.tf", ".tf")` | `"main"` |
| `trim` | any of a set of characters, both ends | `trim("--x--", "-")` | `"x"` |
| `chomp` | trailing newlines only | `chomp("hi\n")` | `"hi"` |

`chomp` is the one for file contents: `chomp(file("version.txt"))`. `trim` takes a *set of characters*, not a word, so `trim("abcxcba", "abc")` strips from both ends until a character outside the set. When you mean a word, use `trimprefix` or `trimsuffix`.

`indent(n, text)` adds `n` spaces to every line except the first. You need it when you paste a multi-line string into YAML:

```
> indent(2, "a\nb")
<<EOT
a
  b
EOT
```

## Regular expressions

`regex(pattern, string)` finds the first match, and what it returns depends on the groups in the pattern.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="A flow for the result of regex. A pattern with no groups gives a string. A pattern with unnamed groups gives a list of strings. A pattern with named groups gives a map from group name to string. If nothing matches, regex raises an error, and regexall returns an empty list instead.">
    <defs><marker id="str-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="6" width="210" height="44" rx="8" /><text x="106" y="28">no groups</text></g>
    <g class="node node--muted"><rect x="1" y="78" width="210" height="44" rx="8" /><text x="106" y="100">( ) groups</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="210" height="44" rx="8" /><text x="106" y="172">(?P&lt;n&gt;) groups</text></g>
    <path class="edge" d="M213 28H278" marker-end="url(#str-head)" />
    <path class="edge" d="M213 100H278" marker-end="url(#str-head)" />
    <path class="edge" d="M213 172H278" marker-end="url(#str-head)" />
    <g class="node node--ok"><rect x="280" y="6" width="220" height="44" rx="8" /><text x="390" y="28">string</text></g>
    <g class="node node--ok"><rect x="280" y="78" width="220" height="44" rx="8" /><text x="390" y="100">list of strings</text></g>
    <g class="node node--ok"><rect x="280" y="150" width="220" height="44" rx="8" /><text x="390" y="172">map name to string</text></g>
    <g class="node node--call"><rect x="540" y="62" width="158" height="76" rx="8" /><text x="619" y="88">no match:</text><text x="619" y="112">regex fails</text></g>
  </svg>
  <figcaption>The shape of the result follows the capture groups; a non-matching pattern is an error, not an empty value</figcaption>
</figure>

```
> regex("^(\\d+)\\.(\\d+)", "1.17.3")
["1", "17"]
> regex("(?P<major>\\d+)\\.(?P<minor>\\d+)", "1.17.3")
{
  "major" = "1"
  "minor" = "17"
}
> length(regexall("^v\\d", "v1")) > 0
true
```

Use named groups when you read several parts: `local.v.major` beats `local.v[0]`. Three rules save time:

- Backslashes are doubled in a quoted string: `"\\d+"`, because the string itself uses `\` as an escape. A heredoc avoids that.
- Named and unnamed groups cannot be mixed in one pattern.
- `regex` fails when nothing matches. To *test* a match, use `regexall`, which returns a list of all matches (empty if none), and check the length. In a validation, `can(regex(...))` does the same job in one call.

The pattern syntax is the RE2 dialect (the same as Go): no look-ahead or back-references.

> **Note:** Prefer `startswith`, `trimprefix` and `split` when they are enough. A regex in a configuration is harder to read than three plain function calls, and a reader has to run it in their head.

## Test it

```hcl
variable "release" {
  type    = string
  default = "v1.17.3"

  validation {
    condition     = can(regex("^v\\d+\\.\\d+\\.\\d+$", var.release))
    error_message = "release must look like v1.2.3."
  }
}

locals {
  version = trimprefix(var.release, "v")
  parts   = regex("^(?P<major>\\d+)\\.(?P<minor>\\d+)", local.version)
  name    = format("app-%s-%s", local.parts.major, local.parts.minor)
}
```

Here `local.name` is `app-1-17`.

> **Key idea:** Use `format`, `join` and `split` to build and cut strings, the `trim*` family to clean them, and `regex` with named groups only when plain string functions are not enough; remember that `regex` fails on no match.
