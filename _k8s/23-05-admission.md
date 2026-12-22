---
title: "Admission"
order: 5
level: access-control
summary: "The last gate before storage: admission plugins that change or refuse requests by looking at the object itself, webhooks, CEL policies and what admission cannot see."
topics: ["admission control", "webhook", "ValidatingAdmissionPolicy", "CEL"]
takeaways:
  - "Admission opens the object: mutating plugins can change it, and one refusal is enough, where authorization needs one yes."
  - "Prefer a CEL `ValidatingAdmissionPolicy` to a webhook; a webhook is another service that can be down and block the cluster."
  - "A policy needs a binding, and `validationActions` `Warn` or `Audit` is the safe way to try a rule on a live cluster."
  - "Admission skips reads and anything that bypasses the API server, and a new rule does not touch objects already stored."
  - "Whoever edits webhook configurations can read every object passing through, so treat that right as cluster-admin."
---

## Rules about the object

Authorization looks at who, which verb and which resource. It cannot say "no privileged containers" or "every Deployment needs an owner label", because it never opens the object. **Admission control** does open it. After a request is authenticated and authorized, admission plugins can read the whole object in the request, change it and refuse it.

| Property | Authorization | Admission |
|---|---|---|
| Sees | user, verb, resource, namespace | all of that plus the object's contents |
| Can change the request | no | yes (mutating plugins, for example to set defaults) |
| Runs on | every request | create, update, delete and connect (proxy) requests, not on plain reads |
| Several modules | one allow is enough | one refusal is enough |

The last row is the important one: for authorization any one module may say yes, but for admission any one plugin may say no, and the request is rejected at once.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 140" role="img" aria-label="After authorization a request goes through mutating admission, which may change the object, then schema validation, then validating admission, which can only accept or reject, and then it is written to etcd. A rejection at any admission step ends the request.">
    <defs><marker id="acc5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 40H141" marker-end="url(#acc5-head)" />
    <path class="edge" d="M271 40H301" marker-end="url(#acc5-head)" />
    <path class="edge" d="M411 40H441" marker-end="url(#acc5-head)" />
    <path class="edge" d="M571 40H601" marker-end="url(#acc5-head)" />
    <path class="edge" d="M206 65V100" marker-end="url(#acc5-head)" />
    <path class="edge" d="M506 65V100" marker-end="url(#acc5-head)" />
    <g class="node node--muted"><rect x="1" y="15" width="110" height="50" rx="8" /><text x="56" y="35">authorized</text><text x="56" y="53">request</text></g>
    <g class="node node--call"><rect x="141" y="15" width="130" height="50" rx="8" /><text x="206" y="35">mutating</text><text x="206" y="53">can change</text></g>
    <g class="node node--muted"><rect x="301" y="15" width="110" height="50" rx="8" /><text x="356" y="35">schema</text><text x="356" y="53">validation</text></g>
    <g class="node node--call"><rect x="441" y="15" width="130" height="50" rx="8" /><text x="506" y="35">validating</text><text x="506" y="53">can refuse</text></g>
    <g class="node node--ok"><rect x="601" y="15" width="98" height="50" rx="8" /><text x="650" y="45">etcd</text></g>
    <g class="node node--muted"><rect x="141" y="100" width="130" height="30" rx="8" /><text x="206" y="115">reject</text></g>
    <g class="node node--muted"><rect x="441" y="100" width="130" height="30" rx="8" /><text x="506" y="115">reject</text></g>
  </svg>
  <figcaption>Mutating plugins run first so that the validating ones see the final object</figcaption>
</figure>

## Three ways to add rules

| Mechanism | What it is | Use it for |
|---|---|---|
| Built-in plugins | compiled into the API server and switched on or off with flags; examples: `NamespaceLifecycle`, `LimitRanger`, `ResourceQuota`, `NodeRestriction`, `PodSecurity` | basics every cluster needs; you mostly leave the defaults |
| Admission webhooks | the API server calls an HTTPS service you run, which answers allow or deny, and may patch the object; registered with `MutatingWebhookConfiguration` and `ValidatingWebhookConfiguration` | logic that needs code or outside data |
| Admission policies | rules written as CEL expressions inside the API server: `ValidatingAdmissionPolicy` to refuse, `MutatingAdmissionPolicy` to patch | most rules: no service to run, nothing to keep alive |

Prefer a policy to a webhook where it is enough: a webhook is another thing that can be down, slow or wrong, and a broken one with a strict failure policy can block the whole cluster. The Running the API server section has the good practices for webhooks.

## A policy in two objects

A `ValidatingAdmissionPolicy` holds the rule. A `ValidatingAdmissionPolicyBinding` says where it applies and what to do on a violation. This one limits Deployments to five replicas in namespaces labelled `tier: capped`.

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: max-replicas
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: ["apps"]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["deployments"]
  validations:
    - expression: "object.spec.replicas <= 5"
      message: "a Deployment may not have more than 5 replicas"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: max-replicas-capped
spec:
  policyName: max-replicas
  validationActions: ["Deny"]
  matchResources:
    namespaceSelector:
      matchLabels:
        tier: capped
```

| Field | Notes |
|---|---|
| `matchConstraints` | which requests the policy looks at |
| `validations[].expression` | CEL; it must be `true` for the request to pass; `object` is the new object |
| `failurePolicy` | what happens if the policy itself cannot be evaluated |
| `validationActions` | `Deny` refuses; `Warn` and `Audit` only report, which is the safe way to try a rule on a live cluster |

Pod Security admission, the built-in plugin for rules about Pods, is covered in the Pod security & tenancy section.

## What admission cannot do

- It does not see reads: `get`, `list` and `watch` skip it.
- It does not see anything that skips the API server (the last module).
- It cannot undo what is already stored: a new rule does not touch existing objects until they are changed.
- Anyone who can edit webhook configurations can read every object that passes through the webhook, and with a mutating one can change it. Treat those permissions as cluster-admin level.

> **Key idea:** Admission is the stop that reads the object: mutating plugins change it, validating plugins and policies can refuse it, and one refusal is enough. Write rules as CEL policies when you can and keep webhooks for what code must decide.
