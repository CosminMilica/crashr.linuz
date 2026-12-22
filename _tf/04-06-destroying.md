---
title: "Destroying"
order: 6
level: resources
summary: "How a resource leaves your infrastructure: delete the block, destroy everything, or forget it with a removed block; plus the provider meta-arguments in brief."
topics: ["destroy", "removed", "provider", "providers"]
takeaways:
  - "`provider = aws.virginia` on a resource and `providers = { aws = aws.virginia }` on a module are bare references, never quoted."
  - "Without them, the first word of the resource type picks the default configuration, so check it when a region looks wrong."
  - "Deleting a resource block plans a destroy, and `prevent_destroy` goes away with it."
  - "`terraform destroy` removes everything in state in reverse order but leaves your files, so `apply` rebuilds it all."
  - "A `removed` block with `destroy = false` forgets the object but keeps it; to manage it again you must import it."
---

## Two meta-arguments for providers

Two of the five meta-arguments choose provider configurations, and the Providers section explains them in full, with aliases and modules:

| Argument | Where | Selects |
|---|---|---|
| `provider = aws.virginia` | a `resource`, `data` or `import` block | one configuration for that block |
| `providers = { aws = aws.virginia }` | a `module` block | the configurations the whole module receives |

The value is always a bare reference, `<provider>.<alias>`: no quotes and no expressions, because Terraform resolves it while it builds the graph. Without the argument, the first word of the resource type picks the provider and its default configuration. Remember this when a resource lands in the wrong region.

## Ways out

Eventually a resource leaves. There are three exits, and they differ in what happens to the real object.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 192" role="img" aria-label="Stopping management of a resource has three paths. Deleting the block destroys the real object. A removed block with destroy set to false forgets the object but leaves it running. The destroy command removes every object in the configuration.">
    <defs><marker id="dst-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 92L399 30" marker-end="url(#dst-head)" />
    <path class="edge" d="M191 94H399" marker-end="url(#dst-head)" />
    <path class="edge" d="M191 96L399 158" marker-end="url(#dst-head)" />
    <g class="node node--muted"><rect x="1" y="70" width="190" height="48" rx="8" /><text x="96" y="94">stop managing</text></g>
    <g class="node node--call"><rect x="400" y="4" width="300" height="52" rx="8" /><text x="550" y="22">delete the block</text><text x="550" y="42">that object is destroyed</text></g>
    <g class="node node--ok"><rect x="400" y="68" width="300" height="52" rx="8" /><text x="550" y="86">removed + destroy = false</text><text x="550" y="106">forgotten, object stays</text></g>
    <g class="node node--call"><rect x="400" y="132" width="300" height="52" rx="8" /><text x="550" y="150">terraform destroy</text><text x="550" y="170">everything is destroyed</text></g>
  </svg>
  <figcaption>Only the removed block with <code>destroy = false</code> leaves the real object alone</figcaption>
</figure>

**Delete the block.** Remove the `resource` block, and any reference to it (`terraform validate` finds the ones you missed), then apply. Terraform sees an address in the state with no configuration and plans a destroy. This is the everyday way to retire a resource. It is also the way `prevent_destroy` does not stop.

**Destroy everything.** `terraform destroy` plans the destruction of every object in the state, in reverse dependency order, and applies it. It does not touch your files, so a later `terraform apply` rebuilds it all. For a single resource, `-target` narrows it, but treat that as a repair tool: the CLI workflow section explains why.

**Forget, but keep.** Replace the block with a `removed` block. With `destroy = false` the object is dropped from the state and left alone:

```hcl
removed {
  from = random_pet.keep

  lifecycle {
    destroy = false
  }
}
```

```
  # random_pet.keep will be removed from the state but will not be destroyed

Plan: 0 to add, 0 to change, 0 to destroy, 1 to forget.
```

Use this when another team or another configuration takes the object over, or when you split a configuration. If you later want it back, you have to import it. The Refactoring section treats `removed`, moving and importing together.

> **Note:** running extra commands while a resource is destroyed is done with a `removed` block and a destroy-time provisioner; the Actions & provisioners section covers it.

> **Key idea:** a resource leaves by deletion (destroyed), by `terraform destroy` (everything destroyed) or by a `removed` block with `destroy = false` (forgotten but kept).
