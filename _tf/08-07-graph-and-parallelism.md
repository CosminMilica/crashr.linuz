---
title: "The graph"
order: 7
level: cli-workflow
summary: "How Terraform turns references into a dependency graph, runs independent work in parallel, and how to draw the graph and read cycle errors."
topics: ["dependency graph", "-parallelism", "terraform graph", "cycle"]
takeaways:
  - "References between expressions build the dependency graph; you never set order by file position."
  - "Independent nodes run in parallel, 10 at a time by default; `-parallelism=1` makes logs read in order."
  - "Destroy runs in reverse of create order, because the graph is walked backwards."
  - "A cycle is an error even in `validate`; break it with a local, a split resource or separate rule resources."
  - "`depends_on` is only for dependencies no reference shows; using it everywhere makes runs needlessly serial."
---

## Order comes from references

You never tell Terraform the order of resources. The files are not read top to bottom. Instead Terraform scans every expression, and each reference (`random_pet.name.id`, `var.greeting`) becomes a dependency: the thing that uses a value must wait for the thing that produces it. The result is a **dependency graph**, and plan, apply and destroy are all walks over it.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="The dependency graph of the demo, drawn in execution order. The random pet name and the greeting variable come first. The motd file needs both of them. The note needs only the greeting. The file output needs the file. Independent items can run at the same time.">
    <defs><marker id="graph-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M192 40H268" marker-end="url(#graph-head)" />
    <path class="edge" d="M192 142L268 60" marker-end="url(#graph-head)" />
    <path class="edge" d="M192 150H268" marker-end="url(#graph-head)" />
    <path class="edge" d="M468 40H538" marker-end="url(#graph-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="190" height="40" rx="8" /><text x="96" y="40">random_pet.name</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="190" height="40" rx="8" /><text x="96" y="150">var.greeting</text></g>
    <g class="node node--proc"><rect x="270" y="20" width="198" height="40" rx="8" /><text x="369" y="40">local_file.motd</text></g>
    <g class="node node--proc"><rect x="270" y="130" width="198" height="40" rx="8" /><text x="369" y="150">terraform_data.note</text></g>
    <g class="node node--ok"><rect x="540" y="20" width="158" height="40" rx="8" /><text x="619" y="40">output.file</text></g>
  </svg>
  <figcaption>Arrows point in the order things run: a node starts when everything pointing at it is done</figcaption>
</figure>

Where do edges come from?

| Source of an edge | Example |
|---|---|
| a reference in an argument | `content = "... ${random_pet.name.id}"` makes the file wait for the pet |
| `depends_on` | an explicit edge for a dependency that no value shows |
| a provider | every resource waits until its provider is configured, and the provider closes after the last resource |
| state "orphans" | objects in state but no longer in the code get a destroy node |
| a replacement | the object is split into a destroy node and a create node, because the two orders differ |

That last point explains why destroy order is the reverse of create order: when `local_file.motd` depends on `random_pet.name`, the destroy of the pet waits for the destroy of the file. Terraform checks that the graph has no loops before it does anything.

## Parallel by default

Because the order is a graph and not a list, everything that does not depend on something unfinished can run at once. In the demo, `random_pet.name` and `terraform_data.note` have no reason to wait for each other. Terraform walks the graph depth first, starting each node as soon as its dependencies are complete, but never more than **10 nodes at the same time**.

| Flag | Effect |
|---|---|
| `-parallelism=N` | change the limit for `plan`, `apply` and `destroy` |

`-parallelism=1` is a useful debugging trick: operations happen one at a time, so the log reads in order. Raising the limit rarely helps, because the slow part is usually one long resource, such as a database that needs ten minutes. Do not use it to solve API rate limits. Providers already retry with backoff, and Terraform does not use the limit for that. If a plan is slow because it makes thousands of calls, the real fix is a smaller state or fewer resources per run.

## Drawing it

`terraform graph` prints the graph in the DOT language, which the Graphviz `dot` tool turns into an image:

```
$ terraform graph | dot -Tsvg > graph.svg
```

Without `dot` you can still read the text. Each line with an arrow says "this depends on that":

```
$ terraform graph
...
    "[root] local_file.motd (expand)" -> "[root] random_pet.name (expand)"
    "[root] local_file.motd (expand)" -> "[root] var.greeting (expand, reference)"
    "[root] terraform_data.note (expand)" -> "[root] var.greeting (expand, reference)"
...
```

The same graph with the arrows turned around is the one in the picture above.

Other graph types show what plan and apply really walk:

| Option | Draws |
|---|---|
| (none) | resources and data sources and how they depend on each other |
| `-type=plan` | the graph of a plan, with expansion and provider nodes |
| `-type=plan-destroy` | the same for destroy: there you can see the pet's destroy node depend on the file's destroy node |
| `-type=plan-refresh-only` | the refresh-only walk |
| `-type=apply` | the graph of an apply |
| `-plan=tfplan` | the apply graph of a saved plan |
| `-draw-cycles` | paint any loop in colour (with a real `-type`) |

The more detailed types expose how the engine works inside, so their shape may change between versions. For understanding your own code, the default is enough.

## Cycles

If A needs B and B needs A, nothing can go first. Terraform reports it as soon as it builds the graph, even in `validate`:

```hcl
resource "terraform_data" "a" {
  input = terraform_data.b.id
}

resource "terraform_data" "b" {
  input = terraform_data.a.id
}
```

```
$ terraform validate

Error: Cycle: terraform_data.b, terraform_data.a
```

The message lists the nodes in the loop. Break it by removing one reference: move the shared value into a `locals` entry or a variable, split one of the resources, or drop an unneeded `depends_on`. A real-world example is two security groups that each allow the other: put the rules in separate rule resources, which depend on both groups. `terraform graph -draw-cycles -type=plan` shows the loop in colour when the list of names is not enough.

> **Note:** `depends_on` is only for dependencies that no reference expresses. Using it everywhere to "be safe" makes the graph needlessly serial and slows every plan. The Resources section shows when it is needed.

> **Key idea:** references build a dependency graph; Terraform runs independent nodes in parallel (10 by default), destroys in reverse order, and `terraform graph` plus `-draw-cycles` show why an order, or an error, happens.
