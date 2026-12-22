---
title: "Flow schemas"
order: 3
level: api-operations
summary: "FlowSchema: the rules that match requests by subject and resource, the precedence order, the distinguisher, an isolation example and the health-check exemption."
topics: ["FlowSchema", "matchingPrecedence", "distinguisherMethod", "rules"]
takeaways:
  - "The lowest `matchingPrecedence` that matches wins, so give each schema its own number, ahead of the one it must beat."
  - "A rule matches only if both its subject and its resource or non-resource half match."
  - "`clusterScope: true` is needed to match cluster-wide lists, because `*` in `namespaces` does not match them."
  - "`distinguisherMethod` of `ByUser`, `ByNamespace` or omitted decides what counts as one flow."
  - "To isolate a noisy client, write a schema for it that points at a level with a small share."
---

## From request to level

A **FlowSchema** is a matching rule with a destination. It says "requests like this go to that priority level, and are split into flows like so". Every request is tried against all FlowSchemas, lowest `matchingPrecedence` first, and the **first match wins**.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 190" role="img" aria-label="A request is tested against FlowSchemas in order of matchingPrecedence. The schema with precedence 8000 named reports-list-pods matches, so the request goes to the priority level reports-low. The service-accounts schema with precedence 9000 would also match, but it is never reached.">
    <defs><marker id="k26c-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 50H171" marker-end="url(#k26c-head)" />
    <path class="edge" d="M391 50H441" marker-end="url(#k26c-head)" />
    <path class="edge" d="M281 80V120" marker-end="url(#k26c-head)" />
    <text class="edge-label" x="410" y="106">only if the first misses</text>
    <g class="node node--muted"><rect x="1" y="25" width="120" height="50" rx="8" /><text x="61" y="45">request</text><text x="61" y="63">in order</text></g>
    <g class="node node--call"><rect x="171" y="25" width="220" height="50" rx="8" /><text x="281" y="45">reports-list-pods</text><text x="281" y="63">precedence 8000: match</text></g>
    <g class="node node--ok"><rect x="441" y="25" width="140" height="50" rx="8" /><text x="511" y="45">reports-low</text><text x="511" y="63">priority level</text></g>
    <g class="node node--muted"><rect x="171" y="120" width="220" height="50" rx="8" /><text x="281" y="140">service-accounts</text><text x="281" y="158">precedence 9000</text></g>
  </svg>
  <figcaption>The numerically lowest precedence is tried first, and it stops the search</figcaption>
</figure>

If two schemas have the same precedence and both match, the one with the alphabetically smaller name wins. Do not rely on that: give every schema its own number.

## Writing one

This isolates a reporting job. It lists pods all over the cluster every few seconds. The schema steers it into its own small level, `reports-low` from the last module, so that its expensive lists queue behind each other and nobody else.

```yaml
apiVersion: flowcontrol.apiserver.k8s.io/v1
kind: FlowSchema
metadata:
  name: reports-list-pods
spec:
  matchingPrecedence: 8000
  priorityLevelConfiguration:
    name: reports-low
  distinguisherMethod:
    type: ByUser
  rules:
    - subjects:
        - kind: ServiceAccount
          serviceAccount:
            name: exporter
            namespace: reports
      resourceRules:
        - verbs: ["list"]
          apiGroups: [""]
          resources: ["pods"]
          clusterScope: true
          namespaces: ["*"]
```

The precedence of 8000 is lower than the 9000 of the suggested `service-accounts` schema, so this one is tested first and catches the exporter before the general rule.

| Field | Meaning |
|---|---|
| `matchingPrecedence` | 1 to 10000, lower is tried first; default 1000 |
| `priorityLevelConfiguration.name` | the destination level; if it does not exist the schema is ignored and its status says it is invalid |
| `distinguisherMethod.type` | `ByUser`: each user is its own flow. `ByNamespace`: each target namespace is a flow. Omitted: all matching requests form one flow |
| `rules` | the schema matches if any one rule matches |

## How a rule matches

A rule has two halves, and **both** must match.

| Half | Fields | Matches on |
|---|---|---|
| `subjects` (at least one) | `kind` with `user`, `group` or `serviceAccount` | who made the request; `*` as a name matches all |
| `resourceRules` or `nonResourceRules` | `verbs`, `apiGroups`, `resources`, `namespaces`, `clusterScope`; or `verbs` and `nonResourceURLs` | what the request is about |

Within one half, any element matching is enough. In `verbs`, `apiGroups` and `resources`, `*` stands for everything and must then be the only entry. For a resource rule, `namespaces` lists the namespaces the request may target, and `clusterScope: true` also matches requests that name no namespace: a cluster-wide object, or a list across all namespaces. A `*` in `namespaces` does not match those, so the exporter rule above sets both.

The choice of distinguisher depends on who could flood. If a single user can generate the load, use `ByUser`. If it is a team's namespace, use `ByNamespace`.

## Keep traffic apart, in two steps

1. Write a FlowSchema that matches the troublemaker, either by subject (a user or service account) or by what it asks for (resource rules).
2. Point it at a level with a small share. The `catch-all` level is a quick, blunt choice: tiny share, no queue.

Do not forget the order: your schema must have a lower precedence number than the schema that would otherwise catch the traffic.

## The health-check exemption

The kubelet's local health probes to an API server often use the secure port without credentials. In the suggested setup they fall into `global-default`, where a busy period can crowd them out and make the API server look unhealthy. You can add a FlowSchema that sends them to the `exempt` level. The cost is that anyone, hostile or not, can then send requests that match it at any volume. If the API server is reachable from outside, filter such requests at the edge.

## Servers that call back

APF needs care when server A, while serving a request, calls server B, and B may call A again, because the limits then apply at several steps and can deadlock or invert priorities. The usual examples are an admission webhook that calls back into the API server, and an aggregated API server behind an `APIService`. The remedies are to give the second-leg requests a higher level, to exempt them, or to turn APF off on server B.

> **Key idea:** FlowSchemas map requests to levels: the lowest precedence number that matches wins, a rule needs both a matching subject and a matching resource, and the distinguisher chooses what counts as one flow. Isolate a noisy client with its own schema and a small level, ahead of the general schema.
