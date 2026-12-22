---
title: "The request path"
order: 1
level: access-control
summary: "Every call to the API server passes TLS, authentication, authorization and admission before it is stored: what each stop asks, how it fails and where the other security layers fit."
topics: ["API server", "authentication", "authorization", "admission"]
takeaways:
  - "Each API request passes TLS, authentication (`401`), authorization (`403`) and admission before it is stored."
  - "Reads skip admission; it only acts on requests that create, change, delete or proxy an object."
  - "The API server serves HTTPS on `6443` by default, and clients need the private CA in their kubeconfig to trust it."
  - "Kubelet port, etcd and static Pod files bypass authorization, admission and audit, so each needs its own protection."
  - "Kubernetes has no `User` object: a username exists only for the length of a request, taken from the credential."
---

## One door, four checks

Everything in a cluster happens through the API server: `kubectl`, controllers, the kubelet and your own code all send it HTTP requests. That makes it the place to control who may do what. A request goes through a fixed series of stops, and each stop has its own question.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="A client connects over TLS, then the request passes authentication, authorization and admission, then object validation, and is stored in etcd. A failed authentication returns 401, a failed authorization returns 403 and an admission plugin can reject the request.">
    <defs><marker id="acc1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H151" marker-end="url(#acc1-head)" />
    <path class="edge" d="M251 40H281" marker-end="url(#acc1-head)" />
    <path class="edge" d="M381 40H411" marker-end="url(#acc1-head)" />
    <path class="edge" d="M521 40H551" marker-end="url(#acc1-head)" />
    <path class="edge" d="M651 40H681" marker-end="url(#acc1-head)" />
    <path class="edge" d="M201 65V125" marker-end="url(#acc1-head)" />
    <path class="edge" d="M331 65V125" marker-end="url(#acc1-head)" />
    <path class="edge" d="M466 65V125" marker-end="url(#acc1-head)" />
    <g class="node node--proc"><rect x="1" y="15" width="120" height="50" rx="8" /><text x="61" y="35">client</text><text x="61" y="53">over TLS</text></g>
    <g class="node node--call"><rect x="151" y="15" width="100" height="50" rx="8" /><text x="201" y="35">1 authn</text><text x="201" y="53">who?</text></g>
    <g class="node node--call"><rect x="281" y="15" width="100" height="50" rx="8" /><text x="331" y="35">2 authz</text><text x="331" y="53">allowed?</text></g>
    <g class="node node--call"><rect x="411" y="15" width="110" height="50" rx="8" /><text x="466" y="35">3 admit</text><text x="466" y="53">object ok?</text></g>
    <g class="node node--call"><rect x="551" y="15" width="100" height="50" rx="8" /><text x="601" y="35">validate</text><text x="601" y="53">schema</text></g>
    <g class="node node--ok"><rect x="681" y="15" width="76" height="50" rx="8" /><text x="719" y="45">etcd</text></g>
    <g class="node node--muted"><rect x="151" y="125" width="100" height="40" rx="8" /><text x="201" y="145">401</text></g>
    <g class="node node--muted"><rect x="281" y="125" width="100" height="40" rx="8" /><text x="331" y="145">403</text></g>
    <g class="node node--muted"><rect x="411" y="125" width="110" height="40" rx="8" /><text x="466" y="145">rejected</text></g>
  </svg>
  <figcaption>The API server pipeline: a request that fails any stop never reaches etcd</figcaption>
</figure>

| Stop | Question | If it fails | Details in |
|---|---|---|---|
| TLS | Is this really the API server, and can the client present a certificate? | connection error | this module |
| 1. Authentication | Who is calling? | `401 Unauthorized` | Authentication module |
| 2. Authorization | May this identity do this verb on this resource? | `403 Forbidden` | RBAC module |
| 3. Admission | Is this particular object acceptable, and should it be changed first? | request rejected with the plugin's message | Admission module |
| Validation, then storage | Is the object well formed? Then write it | `422` for a malformed object | the API section |

Audit logging runs alongside all of this and records what happened at each stop. Reads skip admission: it only acts on requests that create, change, delete or open a connection to (proxy) an object.

## Transport security

The API server serves HTTPS only. The defaults and flags worth knowing:

| Setting | Meaning |
|---|---|
| port `6443` | default listening port; many production clusters put a load balancer in front on `443` |
| `--secure-port` | change the port |
| `--bind-address` | change the address it listens on |
| `--tls-cert-file`, `--tls-private-key-file` | the serving certificate and its key |

The serving certificate can come from a private certificate authority. Then each client needs that CA in its kubeconfig (the Configuration section shows the file), or it cannot tell the real server from an interceptor. A client may also present its own TLS certificate at this point, which is one of the ways to authenticate.

## Not everything uses the door

The pipeline protects only what goes through the API server. The kubelet has its own port, etcd has its own, and the kubelet reads static Pod files straight from disk. Those routes skip authorization, admission and audit unless you secure them separately: the last module of this section lists them. The Container & Kubernetes Security course walks the same pipeline from the attacker's side in [the API server]({{ site.baseurl }}{% link _ctr/08-02-api-server.md %}).

## Where access control sits in the bigger picture

The cloud-native security model sorts controls into lifecycle phases: develop, distribute, deploy and runtime. Runtime protection has three parts, and only the first belongs to this section.

| Runtime area | Typical controls | Covered |
|---|---|---|
| Access | authentication, authorization, service accounts, TLS, audit | this section |
| Compute | Pod Security Standards, node isolation, sandboxed runtimes, quotas | the Pod security & tenancy and Requests, limits & quotas sections |
| Storage | encryption at rest for API objects and volumes, backups | the ConfigMaps & Secrets and Persistent volumes sections |

> **Note:** Kubernetes has no `User` object. It does not store usernames or user information in its API: a name only exists for the length of a request, taken from the credential. Service accounts are the exception, covered in their own module.

> **Key idea:** A request must pass authentication, authorization and admission before it is stored. Anything that reaches the cluster by another route skips those checks, so every route needs its own protection.
