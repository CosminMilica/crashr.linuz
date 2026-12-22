---
title: "Admission policy"
order: 5
level: pod-security
summary: "Where admission control sits in an API request, and the three ways to write your own rules: ValidatingAdmissionPolicy with CEL, Kyverno and OPA Gatekeeper. Plus the risks of mutating and validating webhooks."
topics: ["admission control", "ValidatingAdmissionPolicy", "Kyverno", "Gatekeeper"]
takeaways:
  - "Admission is the last gate before etcd and only sees create, update and delete, not `exec` or existing objects."
  - "ValidatingAdmissionPolicy runs inside the API server with CEL, so it has no webhook to go down; it validates only."
  - "Kyverno adds mutation, generation and image verification; Gatekeeper uses Rego and `ConstraintTemplate`s."
  - "Start policies with `Warn` and `Audit`, then move to `Deny` once clean."
  - "A webhook with `failurePolicy: Ignore` fails open; one with `Fail` must exclude its own namespace or it can deadlock the cluster."
---

## Where admission sits

When a client creates or changes an object, the API server runs it through a fixed pipeline. Authentication and authorization decide **who may ask**. **Admission control** decides **whether this object is acceptable**, and may change it. Only after that is the object stored in etcd.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 180" role="img" aria-label="The API server request pipeline. A request passes authentication and authorization, then mutating admission, then schema validation, then validating admission, and then it is stored in etcd. Mutating admission is made of mutating webhooks and mutating policies. Validating admission is made of Pod Security Admission, ValidatingAdmissionPolicy and validating webhooks. A rejection at any stage stops the request.">
    <defs><marker id="ap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 32H171" marker-end="url(#ap-head)" />
    <path class="edge" d="M301 32H341" marker-end="url(#ap-head)" />
    <path class="edge" d="M481 32H521" marker-end="url(#ap-head)" />
    <path class="edge" d="M651 32H691" marker-end="url(#ap-head)" />
    <path class="edge" d="M236 54V100" marker-end="url(#ap-head)" />
    <path class="edge" d="M586 54V100" marker-end="url(#ap-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="130" height="44" rx="8" /><text x="66" y="32">authn, authz</text></g>
    <g class="node node--call"><rect x="171" y="10" width="130" height="44" rx="8" /><text x="236" y="32">mutating</text></g>
    <g class="node node--muted"><rect x="341" y="10" width="140" height="44" rx="8" /><text x="411" y="32">schema check</text></g>
    <g class="node node--call"><rect x="521" y="10" width="130" height="44" rx="8" /><text x="586" y="32">validating</text></g>
    <g class="node node--ok"><rect x="691" y="10" width="68" height="44" rx="8" /><text x="725" y="32">etcd</text></g>
    <g class="node node--muted"><rect x="136" y="100" width="200" height="64" rx="8" /><text x="236" y="120">mutating webhooks</text><text x="236" y="144">mutating policies</text></g>
    <g class="node node--muted"><rect x="476" y="100" width="220" height="64" rx="8" /><text x="586" y="120">PSA, VAP policies</text><text x="586" y="144">validating webhooks</text></g>
  </svg>
  <figcaption>Mutating admission runs first, so validating admission sees the final object</figcaption>
</figure>

Many built-in checks are admission plugins in the same pipeline: `NodeRestriction` (stops a kubelet changing other nodes' objects; see the Securing the cluster section), `LimitRanger` and `ResourceQuota` (resource limits; see Detection and operations), `ServiceAccount`, and `PodSecurity` (the previous module). The old `DenyEscalatingExec` plugin that the 2018 book lists was removed in 1.18 and `PodSecurityPolicy` in 1.25: write your own rules instead.

Admission only fires on **create, update and delete** of API objects. It does not see `exec`, existing objects, or static pods. A policy is a gate for what enters the cluster, not a scanner of what is already in it.

## Three ways to write a rule

| | ValidatingAdmissionPolicy | Kyverno | OPA Gatekeeper |
|---|---|---|---|
| Runs | inside the API server (no extra service) | a controller and webhook in the cluster | a controller and webhook in the cluster |
| Rule language | CEL expressions in YAML | YAML patterns, plus CEL and JMESPath | Rego, in a `ConstraintTemplate` |
| Validate | yes | yes | yes |
| Mutate | no (a mutating variant is newer and less mature) | yes | yes (`Assign`, `ModifySet` and others) |
| Generate or verify images | no | yes: `generate` rules, `verifyImages` for signatures | no (use other tools) |
| Audit existing objects | no: only requests as they arrive | yes, background scan and reports | yes, an audit loop lists violations |
| If it is down | nothing to be down: the API server evaluates it | the webhook's `failurePolicy` decides | same |

Pick the **built-in** policy when the rule is a check on one object's fields: it has no webhook, no TLS, no latency outside the API server. Pick **Kyverno** when teams want to write Kubernetes-shaped YAML, need mutation, generation or image-signature checks. Pick **Gatekeeper** when you already use OPA and Rego across your stack, or need rules that look at other objects in the cluster. Use one engine as the main one; mixing three makes it hard to know why a request was refused.

### ValidatingAdmissionPolicy (CEL)

`ValidatingAdmissionPolicy` is built into the API server and has been stable (`admissionregistration.k8s.io/v1`) since Kubernetes 1.30. A **policy** holds the rules; a **binding** chooses where they apply and what happens on a violation. This one requires a sandbox runtime class in namespaces labelled for it:

```
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: require-sandbox-runtime
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
    - apiGroups: [""]
      apiVersions: ["v1"]
      operations: ["CREATE", "UPDATE"]
      resources: ["pods"]
  validations:
  - expression: "has(object.spec.runtimeClassName) && object.spec.runtimeClassName == 'gvisor'"
    message: "pods in this namespace must use runtimeClassName: gvisor"
    reason: Forbidden
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: require-sandbox-runtime-untrusted
spec:
  policyName: require-sandbox-runtime
  validationActions: ["Deny", "Audit"]
  matchResources:
    namespaceSelector:
      matchLabels:
        isolation: sandbox
```

Another useful one forbids host namespaces on any workload: `!has(object.spec.hostNetwork) || !object.spec.hostNetwork`. Notes:

- `validationActions` can be `Deny`, `Warn` and `Audit`: start with `["Warn", "Audit"]` and move to `Deny` when clean, like PSA.
- The same pod spec lives at different paths in a Pod (`object.spec`), a Deployment (`object.spec.template.spec`) and a CronJob (`object.spec.jobTemplate.spec.template.spec`). Match the controllers too, or users will create a Deployment whose pods are rejected one by one. A common approach is to check only Pods and add `warn` for the controllers.
- A policy can read a **parameter** object (`paramKind`, `paramRef`) so that one policy serves many namespaces with different values, such as an allowed registry list.
- Use `variables` for repeated expressions, and write `has(...)` guards: an expression that errors on a missing field fails the request according to `failurePolicy`.

### Kyverno

A Kyverno `ClusterPolicy` is written in the shape of the object it checks. This one refuses images that are not from the company registry:

```
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: allowed-registries
spec:
  background: true
  rules:
  - name: registry
    match:
      any:
      - resources:
          kinds: ["Pod"]
    validate:
      failureAction: Enforce
      message: "images must come from registry.example.com"
      pattern:
        spec:
          containers:
          - image: "registry.example.com/*"
```

`failureAction` is `Audit` (report only) or `Enforce` (reject). In older Kyverno releases it is set once for the whole policy as `spec.validationFailureAction`, so check the version you run. Kyverno also mutates (add default `securityContext` values), generates (a default `NetworkPolicy` for every new namespace) and verifies image signatures. See the Supply chain section.

### OPA Gatekeeper

Gatekeeper separates the **rule** (a `ConstraintTemplate` with Rego) from its **use** (a `Constraint` object of the kind the template defines):

```
apiVersion: templates.gatekeeper.sh/v1
kind: ConstraintTemplate
metadata:
  name: k8sdenyprivileged
spec:
  crd:
    spec:
      names:
        kind: K8sDenyPrivileged
  targets:
  - target: admission.k8s.gatekeeper.sh
    rego: |
      package k8sdenyprivileged
      violation[{"msg": msg}] {
        c := input.review.object.spec.containers[_]
        c.securityContext.privileged
        msg := sprintf("container %v is privileged", [c.name])
      }
---
apiVersion: constraints.gatekeeper.sh/v1beta1
kind: K8sDenyPrivileged
metadata:
  name: no-privileged
spec:
  enforcementAction: deny
  match:
    kinds:
    - apiGroups: [""]
      kinds: ["Pod"]
    excludedNamespaces: ["kube-system"]
```

`enforcementAction` can be `deny`, `warn` or `dryrun`. The Gatekeeper project keeps a library of ready templates (privileged containers, host namespaces, allowed repos, required labels): start there before writing Rego. This example checks only `containers`; a full rule also covers `initContainers` and `ephemeralContainers`, which is why you should use the library.

## Mutating and validating webhooks

All three engines work through the same API: a **dynamic admission webhook**. The API server calls an HTTPS service with an `AdmissionReview` request and applies the answer. You register it with a `MutatingWebhookConfiguration` or `ValidatingWebhookConfiguration`. You can also write your own webhook, for a rule none of the engines express.

The fields that decide whether it is safe:

| Field | Why it matters |
|---|---|
| `failurePolicy` | `Fail`: if the webhook is down or slow, matching requests are rejected. `Ignore`: they are accepted, so an attacker who can crash the webhook, or a timeout, turns the control off. Security rules want `Fail`; availability pays for it |
| `namespaceSelector`, `objectSelector` | what the webhook sees. Always exclude the webhook's own namespace and `kube-system`: a `Fail` webhook that must admit its own pods can deadlock the cluster at the next restart |
| `timeoutSeconds` | every matching API request waits this long; keep it short |
| `sideEffects` | `None` or `NoneOnDryRun` lets `--dry-run` calls be safe |
| `matchPolicy`, `rules` | which API versions and resources match; cover all versions, and the controllers that create pods |
| `clientConfig.caBundle` | the CA the API server trusts for the webhook: pin it to the webhook's own CA |
| `reinvocationPolicy` | a mutating webhook can be called again after another one changes the object |

### Risks of mutating webhooks

A mutating webhook can change **any** field of any object it matches, silently. This is useful (inject a sidecar, set defaults) and very powerful for an attacker:

- A webhook that matches pods **sees every pod spec**, including environment variables and mounted secret names, and can add a container, a volume or `privileged: true`. The MITRE ATT&CK matrix for containers lists "malicious admission controller" as a persistence technique.
- Whoever can create or edit a webhook configuration controls what runs in the cluster. Treat `create`, `update` and `patch` on `mutatingwebhookconfigurations` and `validatingwebhookconfigurations` as cluster-admin rights.
- The webhook's service account and TLS key are crown jewels: if the service is compromised, so is every request it matches. Run it in a locked namespace, with its own NetworkPolicy, as non-root, with few replicas of a small image.
- Mutating webhooks run in no guaranteed order, and validating policies run after them. If you mutate to fix a field, validate it afterward: do not rely on the mutation having run.
- A webhook that is broken (bad certificate, down) with `failurePolicy: Fail` takes API writes with it. Run at least two replicas, with a pod disruption budget, and test an outage in a non-production cluster.

> **Note:** a policy engine is a **guard rail, not a sandbox**. It stops accidents and obvious abuse, but its rules only see the fields the API shows. Keep it together with least-privilege RBAC and runtime hardening.

> **Key idea:** admission control is the last gate before etcd: mutating first, then validating. Use the built-in ValidatingAdmissionPolicy for simple field checks, Kyverno or Gatekeeper for mutation, generation or complex rules, and treat webhooks as security-critical software: `failurePolicy`, namespace exclusions and who may edit the webhook configuration decide whether they protect or break the cluster.
