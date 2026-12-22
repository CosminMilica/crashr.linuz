---
title: "Selectors"
order: 4
level: objects
summary: "How label selectors pick objects: equality and set-based requirements, matchLabels and matchExpressions, where kinds use them, and field selectors."
topics: ["label selector", "matchLabels", "matchExpressions", "field selector"]
takeaways:
  - "A selector is a comma-separated list of requirements, and the comma means AND; there is no OR."
  - "`tier!=frontend` also matches objects with no `tier` label, and `in`, `notin`, `key` and `!key` are the set-based forms."
  - "Use `-l` with `get`, `delete`, `label` and `logs`; run the `get` first when the next command is a `delete`."
  - "A Deployment selector must match its pod template labels and cannot change later, so pick stable labels like `app`, not `version`."
  - "`--field-selector` filters on object fields such as `status.phase` or `spec.nodeName`, with only `=`, `==` and `!=`."
---

## The grouping primitive

A label by itself does nothing. A **selector** turns labels into a group: "every object whose labels satisfy this rule". Selectors are how Kubernetes finds things: a Service finds its pods, a Deployment finds the pods it owns, you find what to delete.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 194" role="img" aria-label="A Service with the selector app=shop,tier=backend. Three pods have both labels and receive an arrow from the Service. A fourth pod has tier=cache and gets no arrow, because it does not match.">
    <defs><marker id="sel-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M261 83L401 18" marker-end="url(#sel-head)" />
    <path class="edge" d="M261 93L401 68" marker-end="url(#sel-head)" />
    <path class="edge" d="M261 103L401 118" marker-end="url(#sel-head)" />
    <g class="node node--call"><rect x="1" y="53" width="260" height="80" rx="8" /><text x="131" y="75">Service api</text><text x="131" y="108">app=shop,tier=backend</text></g>
    <g class="node node--ok"><rect x="401" y="0" width="338" height="36" rx="8" /><text x="570" y="18">api-1  app=shop tier=backend</text></g>
    <g class="node node--ok"><rect x="401" y="50" width="338" height="36" rx="8" /><text x="570" y="68">api-2  app=shop tier=backend</text></g>
    <g class="node node--ok"><rect x="401" y="100" width="338" height="36" rx="8" /><text x="570" y="118">api-3  app=shop tier=backend</text></g>
    <g class="node node--muted"><rect x="401" y="150" width="338" height="36" rx="8" /><text x="570" y="168">cache-0  app=shop tier=cache</text></g>
  </svg>
  <figcaption>All requirements must hold: the cache pod shares <code>app=shop</code> but fails <code>tier=backend</code></figcaption>
</figure>

A selector is a list of **requirements** separated by commas. The comma means AND: an object must satisfy every one. Extra labels on the object do not matter.

> **Note:** there is no OR between requirements. For "this or that" on one key, use a set-based requirement with several values (below).

## Equality-based requirements

The operators are `=`, `==` (the same thing) and `!=`.

| Selector | Matches |
|---|---|
| `env=production` | objects with `env` equal to `production` |
| `tier!=frontend` | objects with `tier` set to something else, **and** objects with no `tier` label at all |
| `env=production,tier!=frontend` | both conditions together |

The second row is a common surprise: `!=` includes objects that lack the key.

## Set-based requirements

These match a key against a set of values.

| Selector | Matches |
|---|---|
| `env in (production, qa)` | `env` is `production` or `qa` |
| `tier notin (frontend, backend)` | `tier` is another value, or missing |
| `partition` | the key `partition` exists, with any value |
| `!partition` | the key `partition` does not exist |

`env=production` is the same as `env in (production)`. You can mix both styles: `partition in (customer-a, customer-b),env!=qa`.

## Using selectors in kubectl

Pass a selector with `-l` (long form `--selector`). Quote it when it contains spaces or parentheses.

```
kubectl get pods -l app=shop,tier=backend
kubectl get pods -l 'env in (production, qa)'
kubectl get pods -l 'partition,env notin (qa)'
kubectl delete pods -l track=canary
kubectl get pods,services -l app=shop -A
```

The same flag works on `get`, `delete`, `label`, `annotate` and `logs`, and `-A` searches every namespace. Run the `get` first when the next command is a `delete`: it shows what the selector really matches.

## Selectors inside objects

Objects that manage other objects carry a selector in their `spec`. The syntax depends on the kind's age.

| Kind | Field | Style |
|---|---|---|
| Service | `spec.selector` | a plain map; equality only |
| ReplicationController (a legacy kind) | `spec.selector` | a plain map; equality only |
| Deployment, ReplicaSet, DaemonSet, Job | `spec.selector` | `matchLabels` and/or `matchExpressions` |
| Pod (to choose a node) | `spec.nodeSelector` | a plain map of node labels |

The newer form has two parts. `matchLabels` is a map, and each pair means `key In [value]`. `matchExpressions` is a list of rules with an `operator` of `In`, `NotIn`, `Exists` or `DoesNotExist`; `In` and `NotIn` need a non-empty `values` list. Everything in both parts is ANDed.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: shop
    matchExpressions:
      - key: tier
        operator: In
        values: ["backend"]
      - key: env
        operator: NotIn
        values: ["qa"]
  template:
    metadata:
      labels:
        app: shop
        tier: backend
        env: dev
    spec:
      containers:
        - name: api
          image: nginx:1.29
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector:
    app: shop
    tier: backend
  ports:
    - port: 80
      targetPort: 80
```

The Service sends traffic to every ready pod with both labels, whoever created it. The Services section covers ports and endpoints.

Three rules save you from the usual mistakes:

- The Deployment's selector must match the labels of its own pod template. The API server checks this and rejects the object otherwise.
- The selector of a Deployment cannot be changed after creation. Pick labels that will not change, such as `app`, and not `version`.
- Do not let two ReplicaSets or Deployments in one namespace select the same pods. Each controller then sees pods it did not create, and they fight over the replica count.

Node placement with `nodeSelector` and the richer affinity rules belong to the Scheduling section.

## Field selectors

A label selector filters on labels. A **field selector** filters on the value of a field of the object itself, such as its phase or the node it runs on. It is a plain filter: with no selector, everything is returned.

```
kubectl get pods --field-selector status.phase=Running
kubectl get pods --field-selector spec.nodeName=worker-1
kubectl get services -A --field-selector metadata.namespace!=default
kubectl get pods --field-selector status.phase!=Running,spec.restartPolicy=Always
kubectl get statefulsets,services -A --field-selector metadata.namespace!=default
```

Rules:

- Only `=`, `==` and `!=` work. There are no `in`, `notin` or `exists`.
- Commas chain several requirements, again as AND.
- Every kind supports `metadata.name` and `metadata.namespace`. Other fields depend on the kind, and asking for an unsupported one is an error from the server.
- You can list several kinds in one command, as long as every kind supports the fields you name.

| Kind | Some supported fields |
|---|---|
| Pod | `spec.nodeName`, `spec.restartPolicy`, `spec.serviceAccountName`, `status.phase`, `status.podIP` |
| Event | `involvedObject.kind`, `involvedObject.name`, `reason`, `type` |
| Service | `spec.type`, `spec.clusterIP` |
| Node | `spec.unschedulable` |
| Secret | `type` |
| Namespace | `status.phase` |
| Job | `status.successful` |

A CustomResourceDefinition can name extra fields that its custom resources allow in field selectors (`selectableFields` on a version).

> **Key idea:** a selector is a list of requirements ANDed together. Use equality or set-based requirements on labels with `-l` and in `spec.selector`, use `matchLabels` and `matchExpressions` in newer kinds, and use `--field-selector` to filter on a few fields of the object itself.
