---
title: "Service accounts"
order: 4
level: authn
summary: "How Pods authenticate to the API: bound, projected, expiring tokens from TokenRequest, audiences, automount off, the end of auto-created token Secrets, and how to read old advice."
topics: ["ServiceAccount", "TokenRequest", "projected token", "automount"]
takeaways:
  - "A Pod's ServiceAccount token sits at a known path, so anyone with code execution there can call the API as it."
  - "Bound projected tokens are short-lived and die with the Pod; legacy Secret tokens never expired."
  - "Project extra tokens with their own `audience`, and verifiers must check `aud` names themselves."
  - "Set `automountServiceAccountToken: false` unless the app calls the API; it is the cheapest hardening."
  - "Use one ServiceAccount per workload, never bind roles to `default`, and know that Pod create rights reach every account there."
---

## Every Pod has an identity

A **ServiceAccount** is a namespaced identity for a workload. Each namespace gets a `default` one, and a Pod uses it unless `serviceAccountName` says otherwise. The identity is the string `system:serviceaccount:<namespace>:<name>`, in the groups `system:serviceaccounts` and `system:serviceaccounts:<namespace>`.

The credential is a **JWT signed by the API server** (the key is `--service-account-signing-key-file`; its public half is published at the cluster's discovery endpoint). Inside a Pod it sits at:

```
/var/run/secrets/kubernetes.io/serviceaccount/token
/var/run/secrets/kubernetes.io/serviceaccount/ca.crt
/var/run/secrets/kubernetes.io/serviceaccount/namespace
```

Read that again as an attacker would: **anyone who gets code execution in the Pod can read the token** and call the API as that account. Remote code execution, a path traversal in the app, an SSRF into the file system and a compromised sidecar all end here. How much damage follows depends on RBAC, which is the Authorization section. This module is about making the token worth less when stolen, and not handing it out when it is not needed.

## Old tokens and bound tokens

The 2018 book shows a service account creating a Secret of type `kubernetes.io/service-account-token` with a token that never expires. That design is gone.

| | Legacy token Secret | Bound token (TokenRequest) |
|---|---|---|
| Created | automatically, one per ServiceAccount | on demand, by the kubelet or on request |
| Stored | a Secret in etcd, readable by anyone who can `get secrets` | not stored; signed when requested |
| Lifetime | **forever**, until the Secret or account is deleted | hours by default for projected tokens (1 hour, refreshed), at least 10 minutes |
| Bound to | only the ServiceAccount | the Pod (and Node): dies when the Pod is deleted |
| Audience | the API server only, implicit | explicit, can be anything |
| Status today | no longer auto-created (since Kubernetes 1.24); unused auto-created ones were cleaned up later | the default inside every Pod since the projected volume became standard (1.21 and after) |

A leaked legacy token was a permanent credential in the Secrets of a namespace, and a backup of etcd or a broad `get secrets` rule leaked all of them. A bound token is useless soon after theft, and useless immediately once the Pod is gone.

The Pod's token is now delivered by a **projected volume** that the kubelet manages and refreshes:

```
volumes:
- name: kube-api-access
  projected:
    sources:
    - serviceAccountToken:
        path: token
        expirationSeconds: 3607
    - configMap:
        name: kube-root-ca.crt
    - downwardAPI:
        items:
        - path: namespace
          fieldRef: {fieldPath: metadata.namespace}
```

The API server adds this volume itself unless you disable automount. Applications should re-read the file regularly; official client libraries do this. A program that reads it once at start-up and caches it forever breaks after the token expires, which shows up as `401` after about an hour.

> **Note:** you may still create a legacy Secret on purpose (`type: kubernetes.io/service-account-token` with the annotation `kubernetes.io/service-account.name`). Do this only for an external system that cannot fetch tokens any other way, treat the Secret as a permanent password, and keep a list of them. Everything else should use `kubectl create token NAME --duration=10m` or the workload identity in the next module.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 224" role="img" aria-label="The kubelet sends a TokenRequest for the Pod's service account to the API server, naming the Pod as the bound object, an audience and an expiry. The API server signs a JWT and returns it. The kubelet writes it into a projected volume in the Pod and refreshes it before expiry. The application reads the file and sends the token to the API server, which checks signature, expiry, audience and that the Pod still exists. When the Pod is deleted the token stops working.">
    <defs><marker id="sat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="130" height="50" rx="8" /><text x="66" y="55">kubelet</text></g>
    <g class="node node--call"><rect x="311" y="30" width="170" height="50" rx="8" /><text x="396" y="55">API server</text></g>
    <path class="edge" d="M131 45H311" marker-end="url(#sat-head)" />
    <path class="edge" d="M311 65H131" marker-end="url(#sat-head)" />
    <text class="edge-label" x="221" y="35">TokenRequest</text>
    <text class="edge-label" x="221" y="88">signed JWT</text>
    <g class="node node--proc"><rect x="1" y="150" width="190" height="50" rx="8" /><text x="96" y="175">Pod: token file</text></g>
    <path class="edge" d="M66 80V150" marker-end="url(#sat-head)" />
    <text class="edge-label" x="110" y="120">projected</text>
    <path class="edge" d="M191 175H311" marker-end="url(#sat-head)" />
    <text class="edge-label" x="251" y="165">Bearer</text>
    <g class="node node--ok"><rect x="311" y="150" width="270" height="50" rx="8" /><text x="446" y="168">valid? signature, expiry,</text><text x="446" y="188">audience, Pod still exists</text></g>
    <path class="edge" d="M396 150V80" marker-end="url(#sat-head)" />
    <g class="node node--muted"><rect x="611" y="150" width="148" height="50" rx="8" /><text x="685" y="168">Pod deleted:</text><text x="685" y="188">token dead</text></g>
    <path class="edge" d="M581 175H611" marker-end="url(#sat-head)" />
  </svg>
  <figcaption>A bound token is issued for one Pod, one audience and a short time, and it is not stored anywhere</figcaption>
</figure>

## Audiences: one token, one purpose

A JWT carries an **audience** (`aud`): who may accept it. The default Pod token is for the API server. You can project **additional tokens with a different audience** for other systems, such as a vault, a cloud STS or another service:

```
volumes:
- name: vault-token
  projected:
    sources:
    - serviceAccountToken:
        audience: vault
        expirationSeconds: 600
        path: token
```

A service that accepts tokens must check that `aud` names **itself**. Otherwise a token meant for service A can be replayed against service B, the replay problem described in [Replay]({{ site.baseurl }}{% link _sec/04-01-replay.md %}). The API server does this for its own audience (`--api-audiences`), and so should every verifier you build.

## Do not mount what you do not use

Most business applications never call the Kubernetes API. For them the token is pure risk.

```
apiVersion: v1
kind: ServiceAccount
metadata:
  name: web
  namespace: shop
automountServiceAccountToken: false
---
apiVersion: v1
kind: Pod
metadata:
  name: web
  namespace: shop
spec:
  serviceAccountName: web
  automountServiceAccountToken: false
  containers:
  - name: web
    image: registry.example.com/shop/web:1.4.2
```

The setting works at the ServiceAccount (default for its Pods) and at the Pod (overrides). It is the cheapest hardening in this section. Rules of thumb:

| Rule | Reason |
|---|---|
| one ServiceAccount per workload, not `default` | the `default` account in a namespace is shared by everything that forgot to set one; any permission you add to it, every Pod gets |
| never bind roles to `default` | if a binding is needed, create a dedicated account |
| `automountServiceAccountToken: false` unless the app calls the API | no token file to steal |
| give API-calling workloads only the verbs they use | the Authorization section |
| for tools that **must** use the API (CI, operators), set a short `expirationSeconds` | limits replay |
| list who can create Pods in a namespace | a person who can create a Pod can mount **any** ServiceAccount token of that namespace into it, so Pod creation is itself access to every account there |

Admission policy (ValidatingAdmissionPolicy, Kyverno or Gatekeeper, covered in the Pod security section) can reject Pods that mount tokens they should not.

## Verifying tokens outside the cluster

Because the tokens are signed JWTs and the API server publishes an OIDC discovery document and keys (`/.well-known/openid-configuration` and `/openid/v1/jwks`) under the service-account **issuer** URL, an external system can verify a Pod's identity **without calling the API server**. Cloud providers use exactly this for workload identity: the next module.

> **Key idea:** a ServiceAccount token is a stolen-file away from being an attacker's credential, so make it short-lived and bound to the Pod, give each audience its own token, and with `automountServiceAccountToken: false` do not create the credential for Pods that never call the API.
