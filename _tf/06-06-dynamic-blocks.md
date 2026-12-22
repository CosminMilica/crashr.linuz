---
title: "dynamic blocks"
order: 6
level: expressions
summary: "Generate repeated nested blocks from a collection with dynamic, the iterator and content, optional blocks with [*], nesting, and why to use them sparingly."
topics: ["dynamic", "content", "iterator", "nested blocks"]
takeaways:
  - "A `for` makes values, not blocks; `dynamic \"name\"` with `for_each` and `content` generates one nested block per element."
  - "The iterator is named after the block unless you set `iterator`; `.value` is the element and `.key` the map key or list position."
  - "`for_each = var.license[*]` makes an optional block that appears zero or one times."
  - "It cannot generate meta-argument blocks like `lifecycle`; give nested levels distinct iterator names."
  - "Use it only when the block count is a module input; write blocks literally when the count is fixed."
---

## The problem: blocks are not arguments

An argument takes an expression: `length = var.size * 2`. A **nested block** does not. In a resource, `source { ... }` or `ingress { ... }` is written literally, and you cannot loop over it with a `for` expression, because a `for` produces a value and a block is part of the structure of the resource. When the number of blocks depends on input, you need `dynamic`.

## Anatomy

`dynamic` is a block that **generates** blocks. You label it with the name of the block to create, give it a collection, and describe one block in `content`:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 190" role="img" aria-label="A map variable with two entries is the for_each of a dynamic block named source. For every entry the content block is evaluated once, so the resource ends up with two source blocks, one for motd.txt and one for readme.txt.">
    <defs><marker id="dyn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 95H290" marker-end="url(#dyn-head)" />
    <path class="edge" d="M510 95H530V45H550" marker-end="url(#dyn-head)" />
    <path class="edge" d="M510 95H530V145H550" marker-end="url(#dyn-head)" />
    <text class="edge-label" x="240" y="82">map</text>
    <g class="node node--proc"><rect x="10" y="70" width="180" height="50" rx="8" /><text x="100" y="95">var.files</text></g>
    <g class="node node--call"><rect x="290" y="60" width="220" height="70" rx="8" /><text x="400" y="83">dynamic "source"</text><text x="400" y="108">for_each + content</text></g>
    <g class="node node--ok"><rect x="550" y="20" width="160" height="50" rx="8" /><text x="630" y="45">motd.txt</text></g>
    <g class="node node--ok"><rect x="550" y="120" width="160" height="50" rx="8" /><text x="630" y="145">readme.txt</text></g>
  </svg>
  <figcaption>One <code>dynamic</code> block, one generated block per element of the collection</figcaption>
</figure>

```hcl
variable "files" {
  type = map(string)
  default = {
    "motd.txt"   = "welcome"
    "readme.txt" = "read me"
  }
}

data "archive_file" "bundle" {
  type        = "zip"
  output_path = "${path.module}/bundle.zip"

  dynamic "source" {
    for_each = var.files
    content {
      filename = source.key
      content  = source.value
    }
  }
}
```

After `apply`, the zip contains exactly the two files. The pieces:

| Part | Meaning |
|---|---|
| label `"source"` | the kind of nested block to generate |
| `for_each` | the collection: one block per element |
| `content { }` | the body of one block; expressions here can use the iterator |
| iterator | a temporary name for the current element: by default the label (`source`) |
| `iterator = name` | optional, to choose a different iterator name |
| `labels = [...]` | optional, for block types that take labels |

The iterator has two attributes. `.value` is the element. `.key` is the map key, or the position in a list; for a **set**, `.key` equals `.value`, so do not rely on it.

## An optional block

A block that must appear zero or one times is a `dynamic` over a collection of zero or one items. The splat trick from the last lesson makes that from a nullable object:

```hcl
variable "license" {
  type = object({
    text = string
  })
  default = null
}

data "archive_file" "bundle" {
  type        = "zip"
  output_path = "${path.module}/bundle.zip"

  source {
    filename = "main.txt"
    content  = "always here"
  }

  dynamic "source" {
    for_each = var.license[*]
    iterator = lic
    content {
      filename = "LICENSE"
      content  = lic.value.text
    }
  }
}
```

With the default `null`, the zip holds `main.txt` only. Pass `-var 'license={text="MIT"}'` and a second entry, `LICENSE`, appears. Literal blocks and `dynamic` blocks of the same type can sit side by side, as here.

## Nesting

`dynamic` blocks can contain `dynamic` blocks inside `content`, for resources whose blocks have blocks. The only thing to watch is the iterator name: each level has its own, so the outer one is `outer.value` and the inner one `inner.value`. When two levels have the same block name, give each an `iterator` so they cannot be confused.

## What it cannot do

- It generates only blocks that belong to the resource, data source, provider or provisioner in which it appears.
- It cannot generate meta-argument blocks such as `lifecycle`: Terraform has to read those before it evaluates any expression.

## Use it sparingly

Dynamic blocks hide what a resource looks like: a reader has to run the loop in their head to know what will be created. Use them where the number of blocks is the **input** of a reusable module (the firewall rules a caller passes in, the files in a bundle) and write the blocks out literally everywhere else. If a module just copies every argument of one resource from one variable, the module adds nothing; let the caller write the resource.

> **Key idea:** `dynamic "name" { for_each = ...; content { ... } }` produces one nested block per element, and the iterator is called by the block's name unless you rename it. Pair it with `var.x[*]` for an optional block, and prefer plain literal blocks whenever the count is fixed.
