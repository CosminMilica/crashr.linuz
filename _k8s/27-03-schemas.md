---
title: "Schemas"
order: 3
level: extending
summary: "Make a CRD safe and pleasant to use: validation, defaulting, CEL rules, the status and scale subresources, printer columns, selectable fields and versions."
topics: ["openAPIV3Schema", "subresources", "validation", "selectableFields"]
takeaways:
  - "An OpenAPI v3 schema rejects bad objects at `kubectl apply` and prunes unknown fields, so typos are not stored."
  - "`default` fills missing fields, and CEL rules in `x-kubernetes-validations` handle checks across fields."
  - "A CEL rule using `oldSelf` is a transition rule that checks an update, which is how you make a field immutable."
  - "The status subresource separates what users want from what controllers report, so RBAC can grant `databases/status` alone."
  - "One version is the storage version; serving several needs identical schemas or a conversion webhook."
---

## From a loose shape to a contract

The minimal CRD in the last module accepts any text in `engine`. A real CRD turns the schema into a contract, so mistakes are rejected at `kubectl apply` and not discovered later by a controller. This module grows the `Database` CRD step by step. Every feature below is declared in the CRD, and the API server enforces it; none of it needs code.

## Validation and defaults

The schema is **OpenAPI v3**. You describe types and limits per field, and the API server rejects objects that do not match. Unknown fields are not stored (the schema is *structural*, so the server prunes what it does not know). That also protects users from misspelled field names.

| Keyword | Effect |
|---|---|
| `type` | `string`, `integer`, `number`, `boolean`, `object`, `array` |
| `required` | list of field names that must be present |
| `enum` | only these values |
| `minimum`, `maximum` | numeric range |
| `pattern`, `minLength`, `maxLength` | string rules |
| `default` | value filled in when the field is missing |
| `x-kubernetes-validations` | rules written in CEL, for checks that need several fields or the old value |

**Defaulting** fills fields the user left out, also when an old object is read back. Where defaults are not enough, a mutating webhook can set values, but note that it does not run when objects are read from storage.

**CEL rules** go where JSON Schema cannot reach. A rule is an expression with `self` bound to the value at that place in the schema. A rule that uses `oldSelf` is a *transition rule* and checks an update against the previous value, which is how you make a field immutable.

> **Note:** adding validation later can make existing objects invalid. With **validation ratcheting** (stable, on by default), an update is not rejected for a failing part of the object that the update did not change, so people can still edit the rest of an old object.

## Status and scale subresources

Two parties write to most objects: a person sets the desired state, a controller reports the actual state. The **status subresource** keeps them apart. With it enabled:

- the main endpoint ignores changes to `.status`, and a write to `.status` goes to a separate `/status` endpoint
- RBAC can give users `databases` and controllers `databases/status`
- `metadata.generation` goes up when the spec changes, so a controller can tell whether it has seen the latest spec

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 220" role="img" aria-label="One Database object with two parts, spec and status. A user or Git writes the spec through the main endpoint. A controller writes the status through the status endpoint, and reads the spec by watching.">
    <defs><marker id="sch-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="30" width="170" height="50" rx="8" /><text x="95" y="60">user or Git</text></g>
    <g class="node node--call"><rect x="10" y="140" width="170" height="50" rx="8" /><text x="95" y="170">controller</text></g>
    <g class="node node--muted"><rect x="400" y="20" width="290" height="70" rx="8" /><text x="545" y="48">spec</text><text x="545" y="72">what is wanted</text></g>
    <g class="node node--ok"><rect x="400" y="130" width="290" height="70" rx="8" /><text x="545" y="158">status</text><text x="545" y="182">what is true now</text></g>
    <path class="edge" d="M180 55H398" marker-end="url(#sch-head)" />
    <path class="edge" d="M180 165H398" marker-end="url(#sch-head)" />
    <text class="edge-label" x="290" y="46">PUT /databases/orders-db</text>
    <text class="edge-label" x="285" y="156">PUT .../orders-db/status</text>
  </svg>
  <figcaption>One object, two writers: each goes through its own endpoint, and each can have its own RBAC rule</figcaption>
</figure>

The **scale subresource** lets generic tools treat your kind as something with replicas. You point at three paths in the object (the replica count in the spec, the count in the status, and a label selector), and `kubectl scale` and the HorizontalPodAutoscaler can then work with it, as can PodDisruptionBudgets.

## A fuller CRD

```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: databases.db.example.com
spec:
  group: db.example.com
  scope: Namespaced
  names:
    kind: Database
    listKind: DatabaseList
    plural: databases
    singular: database
    shortNames: ["db"]
  versions:
    - name: v1
      served: true
      storage: true
      subresources:
        status: {}
        scale:
          specReplicasPath: .spec.replicas
          statusReplicasPath: .status.readyReplicas
          labelSelectorPath: .status.selector
      additionalPrinterColumns:
        - name: Engine
          type: string
          jsonPath: .spec.engine
        - name: Replicas
          type: integer
          jsonPath: .spec.replicas
        - name: Phase
          type: string
          jsonPath: .status.phase
        - name: Age
          type: date
          jsonPath: .metadata.creationTimestamp
      selectableFields:
        - jsonPath: .spec.engine
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              required: ["engine", "version"]
              properties:
                engine:
                  type: string
                  enum: ["postgres", "mysql"]
                version:
                  type: string
                replicas:
                  type: integer
                  minimum: 1
                  maximum: 5
                  default: 1
                storage:
                  type: string
                  default: 10Gi
              x-kubernetes-validations:
                - rule: "self.replicas <= 3 || self.engine == 'postgres'"
                  message: "only postgres supports more than 3 replicas"
            status:
              type: object
              properties:
                phase:
                  type: string
                readyReplicas:
                  type: integer
                selector:
                  type: string
```

The pieces, in the order they appear:

| Piece | What it does |
|---|---|
| `subresources.status: {}` | turns on the `/status` endpoint (the empty object is how you switch it on) |
| `subresources.scale` | maps the generic scale API onto your fields |
| `additionalPrinterColumns` | the columns `kubectl get databases` prints, each taken from a JSONPath |
| `selectableFields` | fields that clients may filter on server-side with `--field-selector` |
| `required`, `enum`, `minimum`, `maximum`, `default` | validation and defaulting from the table above |
| `x-kubernetes-validations` | a CEL rule over the whole `spec` |

With the selectable field declared, you can ask the server to filter for you:

```
$ kubectl get databases -n shop --field-selector spec.engine=postgres
```

Every custom resource supports `metadata.name` and `metadata.namespace` field selectors without any declaration. Other fields must be listed in `selectableFields` first. (Selectable fields have been stable since v1.32.)

## Versions

A CRD can serve several versions of the same kind (for example `v1beta1` and `v1`), each with its own schema. Exactly one version is the **storage version**: the one in which objects are written to the datastore. When you serve more than one version you need a way to convert between them. Either the schemas are identical apart from the version name (nothing to do), or you configure a conversion webhook.

Versions matter most when other people write clients for your API. If you control all clients and can upgrade them together with the CRD, a single `v1` is simpler. The Objects & metadata section explains how storage versions are migrated in a cluster.

> **Key idea:** put the contract in the CRD: types, limits, defaults and CEL rules for validation, a status subresource to separate what users want from what controllers report, printer columns and selectable fields for usability, and one storage version among the versions you serve.
