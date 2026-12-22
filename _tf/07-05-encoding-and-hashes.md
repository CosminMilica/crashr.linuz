---
title: "Encoding & hashes"
order: 5
level: functions
summary: "Turn values into JSON, YAML, CSV and Base64 and back, and hash strings and files for change detection."
topics: ["jsonencode", "yamldecode", "base64encode", "sha256"]
takeaways:
  - "Build JSON and YAML from values with `jsonencode` and `yamlencode`, not hand-written text; keys are sorted, so no spurious diffs."
  - "`jsondecode` and `yamldecode` return tuples and objects, and `csvdecode` gives strings only, so wrap numbers in `tonumber`."
  - "Base64 is an encoding, not encryption; the decoded string still lands in state."
  - "File hashes like `filesha256(...)` make a resource react to content changes."
  - "`uuid()` and `bcrypt()` change on every call, so use the random provider, `uuidv5` or a hash for stable values."
---

## Why encode instead of writing text

Many resources want a JSON or YAML *string*: an IAM policy, a container definition, a Kubernetes manifest. You can write the text by hand in a heredoc, and then you own every quote, comma and indent. A better way is to build the value as a normal Terraform object and let a function produce the text. It is always valid, and you can use variables, `for` expressions and `merge` inside it.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="A Terraform value (object, list, number, bool) is turned into a string by jsonencode or yamlencode and passed to a resource argument such as a policy. In the other direction, jsondecode, yamldecode and csvdecode turn text read from a file or a data source back into a Terraform value.">
    <defs><marker id="enc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="40" width="190" height="64" rx="8" /><text x="96" y="62">Terraform</text><text x="96" y="84">value</text></g>
    <g class="node node--ok"><rect x="509" y="40" width="190" height="64" rx="8" /><text x="604" y="62">JSON or YAML</text><text x="604" y="84">string</text></g>
    <path class="edge" d="M193 56H507" marker-end="url(#enc-head)" />
    <path class="edge" d="M507 90H193" marker-end="url(#enc-head)" />
    <text class="edge-label" x="350" y="44">jsonencode, yamlencode</text>
    <text class="edge-label" x="350" y="116">jsondecode, yamldecode, csvdecode</text>
  </svg>
  <figcaption>Encode to hand text to a resource, decode to read structured files into values</figcaption>
</figure>

| Function | Direction | Notes |
|---|---|---|
| `jsonencode(value)` | value to JSON | compact, keys sorted alphabetically |
| `jsondecode(text)` | JSON to value | objects become objects, arrays become tuples |
| `yamlencode(value)` | value to YAML | block style, ends with a newline |
| `yamldecode(text)` | YAML to value | a subset of YAML (plain data, no custom tags) |
| `csvdecode(text)` | CSV to list of maps | first row is the header; every value is a string |

```
> jsonencode({b = 1, a = [true, null]})
"{\"a\":[true,null],\"b\":1}"
> yamlencode({name = "web", ports = [80, 443]})
<<EOT
"name": "web"
"ports":
- 80
- 443

EOT
> jsondecode("[1, \"a\"]")
[1, "a"]
```

Because `jsonencode` sorts keys and drops formatting, two configurations that mean the same thing produce the same string, so you get no spurious diffs from whitespace. (When a plan shows a policy, it prints the decoded structure instead of the escaped string, which is easier to read.)

## Recipe: an IAM-style policy from data

```hcl
variable "buckets" {
  type    = list(string)
  default = ["logs", "data"]
}

locals {
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [for b in var.buckets : {
      Effect   = "Allow"
      Action   = ["s3:GetObject"]
      Resource = "arn:aws:s3:::${b}/*"
    }]
  })
}
```

The `for` expression builds one statement per bucket, so adding a bucket to the variable adds a statement. Hand-writing that in a heredoc needs template loops and careful commas. Pass `local.policy` to the resource's `policy` argument.

## Recipe: read data files

Keeping data in a YAML or CSV file next to the code lets non-Terraform people edit it. `yamldecode(file(...))` loads it; `try` supplies defaults for optional keys (the Safe access lesson).

```hcl
locals {
  raw = yamldecode(file("${path.module}/settings.yaml"))
}
```

With a file `name: api` and `groups: [ops, dev]`, `local.raw.groups` is a tuple `["ops", "dev"]`. For CSV, `csvdecode(file("users.csv"))` returns a list of maps, and `{ for u in csvdecode(...) : u.name => u }` makes it a map for `for_each`. Remember that every CSV value is a string: wrap numbers in `tonumber`.

> **Note:** `jsondecode` and `yamldecode` produce tuples and objects, not lists and maps, because the shape is only known at run time. If a `for_each` or a type constraint complains, convert with `tolist` or `tomap`.

## Base64

| Function | Use |
|---|---|
| `base64encode(s)` / `base64decode(s)` | text to Base64 and back |
| `base64gzip(s)` | gzip, then Base64: for payloads with a size limit such as user data |
| `filebase64(path)` | a file's bytes as Base64: for binary content |
| `textencodebase64(s, charset)` | encode in another character set, such as `UTF-16LE`, then Base64 |

```
> base64encode("hello")
"aGVsbG8="
> base64decode("aGVsbG8=")
"hello"
```

Base64 is an encoding, not encryption. Anyone can decode it, and the decoded string still lands in state.

## Hashes

A hash is a fixed-size fingerprint of its input. In Terraform it has two jobs: detect that something changed, and produce a stable short identifier.

| Function | Output |
|---|---|
| `md5`, `sha1`, `sha256`, `sha512` | hex string |
| `base64sha256`, `base64sha512` | Base64 of the digest |
| `filemd5`, `filesha1`, `filesha256`, `filesha512`, `filebase64sha256`, `filebase64sha512` | the same, computed over a file |
| `uuidv5(namespace, name)` | a stable UUID derived from a name |
| `bcrypt(s)` | a salted password hash |
| `uuid()` | a random UUID |

```
> sha256("hello")
"2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
> uuidv5("dns", "example.com")
"cfbff0d1-9375-5685-968c-48ce8b15ae17"
```

The file variants are for change detection. If a resource takes a file but does not notice when it changes, give it the file's hash, and the resource updates when the content does:

```hcl
resource "terraform_data" "config" {
  triggers_replace = filesha256("${path.module}/app.conf")
}
```

Pitfalls:

- **`uuid()` and `bcrypt()` return a new value on every call.** The plan shows a change every time. Create a random value once with the random provider (the Providers section) or derive a stable one with `uuidv5` or a hash.
- **MD5 and SHA-1 are fine for fingerprints and unsuitable for security.**
- **Hash values of secrets land in state**, the same as any other value (the Secrets section).

> **Key idea:** Build JSON and YAML from Terraform values with `jsonencode` and `yamlencode` instead of hand-written text, decode data files with `yamldecode(file(...))`, and use file hashes to make a resource react to content changes.
