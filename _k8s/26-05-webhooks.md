---
title: "Webhooks"
order: 5
level: api-operations
summary: "Running admission webhooks without hurting the cluster: choosing the lightest mechanism, narrow scope, fast and idempotent mutations, safe failure and a careful roll-out."
topics: ["admission webhooks", "failurePolicy", "matchConditions", "idempotence"]
takeaways:
  - "A webhook sits in every matching write, so if it is slow writes slow down, and if it is down with `Fail` they are refused."
  - "Prefer CEL admission policies; keep webhook calls cheap with a small `timeoutSeconds`, several replicas and few API calls inside."
  - "Narrow what reaches it with selectors and `matchConditions`, and skip `kube-system`, node leases and its own namespace."
  - "Mutations must be idempotent and patch only needed fields; let them fail open with `Ignore` behind a validating check."
  - "Never let a webhook guard itself or its dependencies, and roll out with a canary `namespaceSelector`, widening step by step."
---

## A webhook is part of every write

An admission webhook is a service that the API server calls during every matching create, update or delete. If it is slow, writes are slow. If it is down and its `failurePolicy` is `Fail`, the writes it matches are refused. If it changes objects in a way that clashes with a controller, the two can fight for ever. The mechanism itself is explained in the Access control section and, from the security side, in [Admission policy]({{ site.baseurl }}{% link _ctr/11-05-admission-policy.md %}) and [Admission verification]({{ site.baseurl }}{% link _ctr/12-06-admission-verification.md %}); for the request path around it see [The API server]({{ site.baseurl }}{% link _ctr/08-02-api-server.md %}). This module is about running them well.

First find out which ones you already have. Third-party add-ons, such as policy engines, certificate managers and service meshes, often install their own.

```bash
kubectl get mutatingwebhookconfigurations
kubectl get validatingwebhookconfigurations
```

## Use the lightest tool

| Mechanism | Logic written as | Use it when |
|---|---|---|
| Validating admission policy | CEL expressions inside the API server | a rule can be a CEL expression, and you need no service |
| Mutating admission policy | CEL expressions inside the API server | a simple, essential change such as a label or a replica count |
| Validating webhook | your own code in an HTTPS service | complex policy, or checks that need outside data |
| Mutating webhook | your own code in an HTTPS service | complex changes, such as calling an outside API |

The project recommends CEL-based admission where it is enough, because a policy has no server to keep alive and nothing in the request path to time out. For your own custom resources you need neither: put validation rules and default values into the CustomResourceDefinition itself.

## Keep each call cheap

Mutating webhooks run **one after another**, and one can run more than once. Validating webhooks run **in parallel**. So every extra mutating webhook adds to the latency of the whole request, and the more there are, the likelier is a slowdown.

| Do | Why |
|---|---|
| merge webhooks that make similar changes into one server and one configuration | fewer hops, simpler ordering |
| make as few API calls as you can inside the handler | each one adds to the wait |
| set a small `timeoutSeconds` | the default is 10 seconds and the maximum is 30; a good webhook answers in milliseconds |
| run several replicas behind a `ClusterIP` Service | availability, and the load is spread |
| keep your own handling light when nodes or zones fail | pods turn `NotReady` all at once, and each update can trigger your mutation |

## Narrow what reaches the webhook

Every request that matches is a call. Cut the matches down in layers, from coarse to fine.

<figure class="flow" style="--w: 762px">
  <svg viewBox="-2 -2 762 166" role="img" aria-label="A request is tested against the webhook's rules and matchPolicy, then its namespace and object label selectors, then its matchConditions written in CEL. Only a request that passes all three reaches the webhook call, which has a timeout and a failure policy.">
    <defs><marker id="k26e-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 40H138" marker-end="url(#k26e-head)" />
    <path class="edge" d="M330 40H368" marker-end="url(#k26e-head)" />
    <path class="edge" d="M465 65V108" marker-end="url(#k26e-head)" />
    <path class="edge" d="M560 135H588" marker-end="url(#k26e-head)" />
    <g class="node node--muted"><rect x="1" y="15" width="100" height="50" rx="8" /><text x="51" y="45">request</text></g>
    <g class="node node--proc"><rect x="140" y="15" width="190" height="50" rx="8" /><text x="235" y="35">rules and</text><text x="235" y="53">matchPolicy</text></g>
    <g class="node node--proc"><rect x="370" y="15" width="190" height="50" rx="8" /><text x="465" y="35">label selectors</text><text x="465" y="53">ns, object</text></g>
    <g class="node node--proc"><rect x="370" y="110" width="190" height="50" rx="8" /><text x="465" y="130">matchConditions</text><text x="465" y="148">CEL</text></g>
    <g class="node node--call"><rect x="590" y="110" width="166" height="50" rx="8" /><text x="673" y="130">webhook call</text><text x="673" y="148">timeout, policy</text></g>
  </svg>
  <figcaption>Each stage removes requests the webhook never needed to see</figcaption>
</figure>

Things that should almost never reach a webhook:

- Objects in `kube-system`. If you run your own pods there, use an `objectSelector` so you do not touch a critical workload.
- Node leases in the `kube-node-lease` namespace. Changing them can break node upgrades.
- The virtual review resources (`TokenReview`, `SubjectAccessReview` and similar). They are read-only calls, and webhooks are no longer called for them by default.
- The namespace where the webhook itself runs, and other webhooks and the add-ons it depends on (see below).
- Mirror pods, which carry the annotation `kubernetes.io/config.mirror`. They only reflect a static pod, so a change to them does nothing.

`matchPolicy: Equivalent` (the default) makes the webhook see a resource through every API version that serves it, which is what you want. `Exact` would let a request in an old version slip past.

## A configuration that follows the rules

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: MutatingWebhookConfiguration
metadata:
  name: default-limits.shop.example.com
webhooks:
  - name: default-limits.shop.example.com
    admissionReviewVersions: ["v1"]
    sideEffects: None
    failurePolicy: Ignore
    timeoutSeconds: 2
    matchPolicy: Equivalent
    reinvocationPolicy: IfNeeded
    rules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE"]
        resources: ["pods"]
    namespaceSelector:
      matchLabels:
        webhook-canary: "true"
    matchConditions:
      - name: skip-node-requests
        expression: '!("system:nodes" in request.userInfo.groups)'
    clientConfig:
      service:
        namespace: webhooks
        name: default-limits
        path: /mutate
        port: 443
```

| Setting | Why it is there |
|---|---|
| `failurePolicy: Ignore` | a down webhook lets pods through; a separate validating check enforces the policy |
| `timeoutSeconds: 2` | a bad day costs two seconds, not ten |
| `sideEffects: None` | the webhook changes nothing outside the object, so dry runs are allowed |
| `reinvocationPolicy: IfNeeded` | the webhook runs again if a later plugin changed the object; it must be idempotent |
| `namespaceSelector` | the canary: only labelled namespaces see the webhook |
| `matchConditions` | a CEL filter that drops requests the webhook has no use for |
| `clientConfig.service` | an in-cluster server; the CA that signs its certificate goes in `caBundle`, see the Certificates module |

## Mutate with care

The rules for the code of a mutating webhook:

| Rule | Detail |
|---|---|
| patch only the fields you need | a webhook that makes sure `web-server` Deployments have three replicas should touch `spec.replicas` and nothing else |
| use JSON Patch `add`, not `replace`, on arrays | the order of an array such as `args` can matter, and `replace` can erase a required value |
| treat unkeyed arrays as sets | do not rely on positions |
| be careful with labels | a changed label can break a selector somewhere else |
| no side effects outside the review | if there must be some, set `sideEffects: NoneOnDryRun` and skip them when `dryRun` is true |
| do not depend on the order of webhooks | the order is not stable; another webhook may change your result afterwards |
| do not edit objects that cannot change | for example mirror pods |
| expect the API to grow | new fields appear in new versions, such as the `restartPolicy` of init containers; a webhook that rewrites whole structures can erase them |

### Idempotent means safe to repeat

A mutating webhook must be able to run again on its own output and change nothing. The whole set of mutating webhooks should also be stable together: after the mutation phase, running any one of them again must change nothing.

| Idempotent | Not idempotent |
|---|---|
| set `runAsNonRoot: true` | add a sidecar named with the current time, so a rerun adds another |
| set default limits only when none are set | reject a pod that has the label `env`, otherwise add `env: prod`, so a rerun rejects its own output |
| add the `foo-sidecar` container only if there is none of that name | append `foo-sidecar` without checking, so a rerun creates a duplicate, which the API server then rejects |

### Loops

A loop starts when your webhook adds a label and another controller removes it: the object changes, your webhook runs again, and so on. To see one, log audit events at level `RequestResponse` for verb `patch` on the resources you change, leave out the `RequestReceived` stage, and look for the same patch on the same object again and again. A webhook that creates Events can also trigger itself: label what it creates and exclude that label in its match.

## Do not lock yourself out

A webhook that sits in the way of its own pods can deadlock. If it only admits pods with a label that its own Deployment lacks, then when its node dies the replacement pod is refused by the old, still-running copy. The same happens when two webhooks check each other's pods, or when a webhook guards a network or storage add-on that it needs in order to run.

| Do | How |
|---|---|
| exclude the webhook's own namespace | a `namespaceSelector` |
| keep it off its dependencies | an `objectSelector`, and no matching on other webhooks |
| prefer policies where a dependency would be created | CEL policies need no server |

Because a **mutating** webhook with `Fail` blocks every compliant request while it is down, let mutating webhooks fail open (`Ignore`) and add a **validating** check, a policy or webhook, that makes sure the result is what you wanted. The policy is the one that enforces; the mutation is a convenience.

## Roll out in steps

1. Start the webhook server and let it become ready.
2. Create the configuration with `failurePolicy: Ignore` and a `namespaceSelector` that selects only a test namespace.
3. Watch that namespace. If requests are caught that should not be, stop and narrow the scope.
4. Widen the selector to more namespaces step by step.

Test in a staging cluster first and again before every minor version upgrade of Kubernetes. Check also that a mutation never makes an object fail validation: a default request that is higher than the limit set by the user makes the pod invalid.

> **Note:** Whoever can write a webhook configuration, or change the namespace of an in-cluster webhook server, controls what gets admitted. Limit `create`, `update`, `patch`, `delete` and `deletecollection` on `mutatingwebhookconfigurations` in the `admissionregistration.k8s.io` group to trusted accounts, and limit write access to the namespace of the server too.

> **Key idea:** A webhook is code in the path of every matching write: prefer CEL policies, keep the calls rare, fast and idempotent, never let a webhook guard itself or its dependencies, let mutations fail open behind a validating check, and roll out by namespace.
