---
title: "Patches"
order: 3
level: kustomize
summary: "Change any field with the patches list: JSON Patch for exact edits, strategic merge for partial YAML, plus the replicas shortcut."
topics: ["patches", "JSON Patch", "strategic merge", "replicas"]
takeaways:
  - "Prefer the `images` and `replicas` fields; use `patches` only when they are not enough."
  - "A JSON Patch (`op`, `path`, `value`) is for one exact edit; a strategic merge patch is a partial manifest."
  - "Strategic merge matches container lists by `name`, not position."
  - "A JSON Patch with a missing path fails `kustomize build`, so typos are caught in CI."
---

## Pick the lightest tool

<figure class="flow" style="--w: 556px">
  <svg viewBox="-2 -2 556 198" role="img" aria-label="A field to change leads to three choices. An image tag uses the images field. A replica count uses the replicas field. Anything else uses the patches field.">
    <defs><marker id="g0403-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 97H221V23H271" marker-end="url(#g0403-arrow)" />
    <path class="edge" d="M171 97H271" marker-end="url(#g0403-arrow)" />
    <path class="edge" d="M171 97H221V171H271" marker-end="url(#g0403-arrow)" />
    <g class="node node--proc"><rect x="1" y="75" width="170" height="44" rx="8" /><text x="86" y="97">field to change</text></g>
    <g class="node node--ok"><rect x="271" y="1" width="280" height="44" rx="8" /><text x="411" y="23">image tag: images:</text></g>
    <g class="node node--ok"><rect x="271" y="75" width="280" height="44" rx="8" /><text x="411" y="97">replica count: replicas:</text></g>
    <g class="node node--call"><rect x="271" y="149" width="280" height="44" rx="8" /><text x="411" y="171">anything else: patches:</text></g>
  </svg>
  <figcaption>Use a dedicated field when one exists; fall back to a patch</figcaption>
</figure>

The `replicas` shortcut:

```yaml
replicas:
  - name: shop      # name of the Deployment or StatefulSet
    count: 3
```

## `patches`: one list, two styles

Every entry has a **target** (which objects) and a **patch** (what to do). Kustomize detects the style from the content. The old `patchesJson6902` and `patchesStrategicMerge` fields are deprecated in favor of this list.

| Style | Looks like | Best for |
|---|---|---|
| JSON Patch (RFC 6902) | a list of `op` / `path` / `value` | adding or replacing one exact field, removing a field, editing a list item by index |
| Strategic merge | a small, partial manifest | adding a block (probe, resources, sidecar) that you would rather read as YAML |

### JSON Patch

```yaml
patches:
  - target:
      kind: Deployment
      name: shop
    patch: |-
      - op: add
        path: /spec/template/spec/containers/0/resources
        value:
          limits:
            memory: 256Mi
```

Operations: `add`, `replace`, `remove`, `copy`, `move`, `test`. A path is a JSON pointer: `/spec/replicas`, list items by index (`/containers/0`).

### Strategic merge

Write only what you want to change, plus the identity (`apiVersion`, `kind`, `name`). Lists of containers are matched **by `name`**, not by position:

```yaml
# probe.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
spec:
  template:
    spec:
      containers:
        - name: shop
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
```

```yaml
patches:
  - path: probe.yaml     # target is read from the patch itself
```

Rendered (trimmed, both patches above applied):

```yaml
      containers:
      - image: registry.example.com/team/shop:1.0.3
        name: shop
        readinessProbe:
          httpGet:
            path: /ready
            port: 8080
        resources:
          limits:
            memory: 256Mi
```

## Targets

| Selector | Matches |
|---|---|
| `kind`, `name`, `namespace`, `group`, `version` | exact (names also accept regular expressions) |
| `labelSelector: "app=shop"` | by label |
| `annotationSelector` | by annotation |

Leave `target` out of a strategic merge patch and Kustomize uses the object named in the patch. Put the patch in a file (`path:`) when it is longer than a few lines.

> **Note:** a JSON Patch fails the build if the path does not exist (for example `replace` on a missing field, or an index past the end). That is good: a typo is caught by `kustomize build` in CI, not in production.

For fixed values like the image or replicas, prefer the dedicated fields: they survive manifest refactors better than an index-based path.

> **Key idea:** use `images` and `replicas` when you can; otherwise use `patches`, with a JSON Patch for one precise edit and a strategic merge patch for a partial manifest, selected by `target`.
