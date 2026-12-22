---
title: "Generators"
order: 5
level: kustomize
summary: "Generate ConfigMaps and Secrets from literals or files; the content hash in the name rolls Pods on every config change."
topics: ["configMapGenerator", "secretGenerator", "hash suffix"]
takeaways:
  - "Pods do not restart when a ConfigMap changes; a generator appends a content hash to its name so they roll."
  - "`configMapGenerator` and `secretGenerator` build objects from literals, files or env files."
  - "In an overlay, `behavior: merge` adds or overrides keys and `replace` discards the base content."
  - "`disableNameSuffixHash: true` keeps the plain name but gives up the automatic rollout."
  - "`secretGenerator` literals sit in Git as base64, not encrypted."
---

## Config that restarts Pods

Pods do not restart when a ConfigMap they use changes. A **generator** solves this: it creates the ConfigMap from literals or files and appends a **hash of the content** to its name, then rewrites every reference. New content gives a new name, so the Deployment spec changes and Kubernetes rolls the Pods.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 134" role="img" aria-label="Literals or files go through the configMapGenerator and produce a ConfigMap with a hash suffix in its name. The deployment reference is rewritten to that name. When the content changes, the hash changes, and new Pods roll out.">
    <defs><marker id="g0405-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 23H246" marker-end="url(#g0405-arrow)" />
    <path class="edge" d="M446 23H501" marker-end="url(#g0405-arrow)" />
    <path class="edge" d="M631 45V84" marker-end="url(#g0405-arrow)" />
    <g class="node node--muted"><rect x="1" y="1" width="170" height="44" rx="8" /><text x="86" y="23">literals, files</text></g>
    <g class="node node--proc"><rect x="246" y="1" width="200" height="44" rx="8" /><text x="346" y="23">ConfigMap + hash</text></g>
    <g class="node node--proc"><rect x="501" y="1" width="260" height="44" rx="8" /><text x="631" y="23">Deployment refs</text></g>
    <g class="node node--ok"><rect x="481" y="84" width="280" height="44" rx="8" /><text x="621" y="106">new hash: Pods roll</text></g>
  </svg>
  <figcaption>The name carries the content, so a change in config is a change in the Deployment</figcaption>
</figure>

## Generate from literals and files

```yaml
configMapGenerator:
  - name: shop-config
    literals:
      - LOG_LEVEL=info
    files:
      - app.properties          # file name becomes the key
secretGenerator:
  - name: shop-db
    literals:
      - password=change-me
    type: Opaque
```

The Deployment keeps the plain name:

```yaml
envFrom:
  - configMapRef:
      name: shop-config
```

Rendered (trimmed):

```yaml
apiVersion: v1
data:
  LOG_LEVEL: info
kind: ConfigMap
metadata:
  name: shop-config-hf678c7m2b
---
      containers:
      - envFrom:
        - configMapRef:
            name: shop-config-hf678c7m2b
```

## Per overlay: `behavior`

An overlay that lists the same generator name needs a `behavior`:

| Value | Result |
|---|---|
| `create` | default: make a new object |
| `merge` | add or override keys of the base object |
| `replace` | throw away the base content and use this one |

```yaml
configMapGenerator:
  - name: shop-config
    behavior: merge
    literals:
      - LOG_LEVEL=debug     # dev only; other keys stay
```

Each overlay renders its own content, so each gets its own hash and its own rollout.

## Options

| Option | Use |
|---|---|
| `options: { disableNameSuffixHash: true }` | keep the plain name (for objects read by name from outside, no automatic roll) |
| `options: { labels: … , annotations: … }` | metadata on the generated object |
| `envs: [file.env]` | read `KEY=value` lines from a file |

> **Note:** a `secretGenerator` with literals puts the secret value in Git, base64 is not encryption. Use it for non-sensitive test values only. For real secrets use [Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}) and [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}).

> **Key idea:** `configMapGenerator` and `secretGenerator` build objects from literals or files and add a content hash to the name, so any config change automatically becomes a rolling update; use `behavior: merge` to adjust them per overlay.
