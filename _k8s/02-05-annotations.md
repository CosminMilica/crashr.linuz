---
title: "Annotations"
order: 5
level: objects
summary: "Annotations attach larger, unstructured, non-identifying data to objects: how they differ from labels, their limits, typical uses and the quoting trap."
topics: ["annotations", "kubectl annotate", "metadata", "last-applied"]
takeaways:
  - "Labels identify and group; annotations only carry information, and nothing selects on them."
  - "Annotation values can be any string (spaces, JSON, URLs), up to 256 KiB for all annotations on one object together."
  - "Quote values like `\"3\"` and `\"true\"`: keys and values must be strings, or the API server rejects the manifest."
  - "`kubectl annotate` mirrors `kubectl label`: `--overwrite` replaces, a trailing `-` removes."
  - "A typo in an annotation key is silently ignored, so prefer a real field when the kind has one."
---

## Notes for tools and people

An **annotation** is a key/value pair in `metadata.annotations`, just like a label. The difference is the job. A label identifies and groups: selectors read it. An annotation only **carries information**: nothing selects on it, and Kubernetes does not use it to find objects.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 134" role="img" aria-label="Two rows. Labels are short strings that selectors use to find groups of objects. Annotations can be long, unstructured text that tools and people read, and that no selector uses.">
    <defs><marker id="ann-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 25H351" marker-end="url(#ann-head)" />
    <path class="edge" d="M251 95H351" marker-end="url(#ann-head)" />
    <text class="edge-label" x="301" y="14">used by</text>
    <text class="edge-label" x="301" y="84">read by</text>
    <g class="node node--proc"><rect x="1" y="5" width="250" height="40" rx="8" /><text x="126" y="25">labels: short strings</text></g>
    <g class="node node--ok"><rect x="351" y="5" width="370" height="40" rx="8" /><text x="536" y="25">selectors: find groups of objects</text></g>
    <g class="node node--call"><rect x="1" y="75" width="250" height="40" rx="8" /><text x="126" y="95">annotations: any text</text></g>
    <g class="node node--muted"><rect x="351" y="75" width="370" height="40" rx="8" /><text x="536" y="95">tools and people: no selection</text></g>
  </svg>
  <figcaption>Same place in the manifest, different readers</figcaption>
</figure>

| | Labels | Annotations |
|---|---|---|
| Purpose | identify, group, select | describe, hand data to tools |
| Used in selectors | yes | no |
| Value size | up to 63 characters, restricted characters | any string, up to 256 KiB for all annotations on one object together |
| Value content | letters, digits, `-`, `_`, `.` | anything: spaces, JSON, URLs |
| Key syntax | optional prefix, name | the same |

The key rules are the ones from [Labels]({{ site.baseurl }}{% link _k8s/02-03-labels.md %}): a name of up to 63 characters, an optional DNS-subdomain prefix, and `kubernetes.io/` and `k8s.io/` reserved. A tool that writes annotations on your objects must use a prefix.

If you want to store binary data, encode it with base64 first.

## What goes in annotations

| Use | Example key |
|---|---|
| build and release data: commit, pipeline run, image digest | `shop.example.com/git-commit` |
| pointers to a dashboard, runbook or owning team | `shop.example.com/runbook` |
| how a tool should treat the object: a setting for an ingress controller, a scrape toggle for a metrics system | whatever the tool documents |
| state kept by a client tool | `kubectl.kubernetes.io/last-applied-configuration` |
| a note on why a rollout happened | `kubernetes.io/change-cause` |

`kubectl apply` stores the last manifest you applied in `last-applied-configuration`, and compares your next manifest with it to know what you removed (the [Managing objects]({{ site.baseurl }}{% link _k8s/02-07-managing-objects.md %}) module uses this).

You could keep this data in an outside database, but then every tool would need its own client for it. An annotation travels with the object, through every `get`, backup and copy.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: api-debug
  annotations:
    shop.example.com/runbook: "https://wiki.example.com/shop/api-runbook"
    shop.example.com/git-commit: "9f3a7c1"
    shop.example.com/on-call: "platform team, +1 555 0100"
    shop.example.com/replicas-hint: "3"
spec:
  containers:
    - name: api
      image: busybox:1.37
      command: ["sleep", "3600"]
```

## The quoting trap

Both keys and values must be **strings**. YAML turns `3`, `true` and `1.0` into a number or boolean, and the API server rejects the manifest. Quote every value that is not obviously text: `"3"`, `"true"`.

```
kubectl annotate pod api-debug shop.example.com/owner=platform
kubectl annotate pod api-debug shop.example.com/owner=sre --overwrite
kubectl annotate pod api-debug shop.example.com/owner-
```

`kubectl annotate` has the same forms as `kubectl label`: `--overwrite` to replace, and a trailing `-` to remove.

> **Note:** annotations tend to turn into a hidden configuration language. A controller that reads dozens of them acts on data that has no schema and no validation: a typo in the key is silently ignored. Prefer a real field when the kind has one, and use annotations for what has no field.

> **Key idea:** annotations are strings of any content (256 KiB per object in total) for tools and people, and nothing selects on them. Put identifying data in labels, everything else in annotations, and quote the values.
