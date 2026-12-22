---
title: "Who is calling"
order: 1
level: authn
summary: "How the API server turns a credential into a username and groups: users that Kubernetes does not store, service accounts that it does, the authenticator chain, 401 versus 403 and the anonymous user."
topics: ["authentication", "users and groups", "service accounts", "anonymous"]
takeaways:
  - "The API server asks three questions in order: authentication (401), authorization (403), admission."
  - "Kubernetes stores no users; it trusts a credential and reads username and groups out of it, so the credential source matters."
  - "Several authenticators can run and the first to accept wins; each extra one is another way in."
  - "Unauthenticated requests become `system:anonymous`; check bindings to `system:unauthenticated` and `system:authenticated`."
  - "`kubectl auth whoami` shows your identity; a static token file never expires and is legacy."
---

## Authentication is the first gate

Every call to the Kubernetes API server (a `kubectl` command, a kubelet, a controller, an application inside a Pod) must say who it is. The API server then asks three questions in a fixed order:

1. **Authentication**: who are you? The result is an identity, or a refusal (HTTP `401`).
2. **Authorization**: may this identity do this? See the Authorization section. A refusal is `403`.
3. **Admission**: is the object itself acceptable? See the Pod security section.

NIST SP 800-190 names the risk in this area: the orchestrator often has its **own** account directory, separate from the one the organisation already runs. Accounts in it are weakly managed, never removed when a person leaves, and many are highly privileged, so one stolen credential becomes system-wide compromise. The countermeasure is the same in every platform: strong authentication (multifactor, not only a password) for cluster-wide administrators, and single sign-on to the existing directory so that access is centrally managed, centrally logged and revoked in one place. The rest of this section is how to do that in Kubernetes.

## Two kinds of caller

| | Humans and outside tools | Workloads inside the cluster |
|---|---|---|
| Identity object in the API | **none**: there is no `User` or `Group` resource | `ServiceAccount`, namespaced |
| Where the identity lives | outside: an identity provider (IdP), a CA, a cloud IAM | in the cluster, in one namespace |
| Credential | client certificate, OIDC token, webhook-checked token | signed JWT issued by the API server |
| Name looks like | whatever the authenticator says, e.g. `alice@example.com` | `system:serviceaccount:<namespace>:<name>` |
| Groups | from the credential (certificate `O`, token claim) | `system:serviceaccounts` and `system:serviceaccounts:<namespace>` |

The first row is the surprise. You cannot `kubectl get users`. Kubernetes does not store people: it **trusts a credential** and reads the username and groups out of it. Whoever controls the credential source (the CA, the IdP, the webhook) controls who can claim any name, including `system:masters`.

Names are plain strings, and they are cluster-wide: `alice` in a certificate is the same `alice` everywhere. The prefix `system:` is reserved for Kubernetes' own identities (`system:node:<name>`, `system:kube-scheduler`, `system:serviceaccount:...`); a good IdP mapping also **prefixes** external names (`oidc:alice`) so that an IdP cannot mint a name that collides with a built-in one.

## The authenticator chain

You can enable several authenticators at once. The API server tries them in turn on each request, and the **first one that accepts the credential wins**. If none accepts it, the request is anonymous or refused.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 304" role="img" aria-label="A request enters the API server with a credential. It is tried against the authenticators in turn: client certificate, bearer token checked as a service account token, OIDC or JWT token, webhook token review, and authenticating proxy. The first one that accepts produces an identity made of a username, groups, a UID and extra data, which goes on to authorization. If none accepts and anonymous access is off, the answer is 401. If anonymous access is on, the request becomes system:anonymous in the group system:unauthenticated.">
    <defs><marker id="who-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="110" width="130" height="60" rx="8" /><text x="66" y="132">request +</text><text x="66" y="152">credential</text></g>
    <path class="edge" d="M131 140H181" marker-end="url(#who-head)" />
    <g class="node node--call"><rect x="181" y="1" width="230" height="278" rx="10" /><text x="296" y="24">authenticators</text></g>
    <g class="node node--muted"><rect x="201" y="40" width="190" height="34" rx="6" /><text x="296" y="57">client certificate</text></g>
    <g class="node node--muted"><rect x="201" y="84" width="190" height="34" rx="6" /><text x="296" y="101">service account JWT</text></g>
    <g class="node node--muted"><rect x="201" y="128" width="190" height="34" rx="6" /><text x="296" y="145">OIDC / JWT issuer</text></g>
    <g class="node node--muted"><rect x="201" y="172" width="190" height="34" rx="6" /><text x="296" y="189">webhook review</text></g>
    <g class="node node--muted"><rect x="201" y="216" width="190" height="34" rx="6" /><text x="296" y="233">authenticating proxy</text></g>
    <path class="edge" d="M411 90H531" marker-end="url(#who-head)" />
    <text class="edge-label" x="471" y="80">first ok</text>
    <g class="node node--ok"><rect x="531" y="50" width="228" height="80" rx="8" /><text x="645" y="74">identity</text><text x="645" y="96">username, groups,</text><text x="645" y="116">uid, extra: to authz</text></g>
    <path class="edge" d="M411 195H531" marker-end="url(#who-head)" />
    <path class="edge" d="M411 251H531" marker-end="url(#who-head)" />
    <text class="edge-label" x="471" y="185">none</text>
    <g class="node node--muted"><rect x="531" y="175" width="228" height="40" rx="8" /><text x="645" y="195">anonymous off: 401</text></g>
    <g class="node node--call"><rect x="531" y="226" width="228" height="50" rx="8" /><text x="645" y="244">anonymous on:</text><text x="645" y="264">system:anonymous</text></g>
  </svg>
  <figcaption>Authenticators are independent: the identity is whatever the first one that accepts the credential says</figcaption>
</figure>

An identity has four parts: a **username**, a list of **groups**, a stable **uid** (optional) and **extra** key-value data that authorizers and audit logs can use. Kubernetes adds the group `system:authenticated` to every identity that passed an authenticator.

> **Note:** each extra authenticator is another way in. Enable what you use, and nothing else. A weak authenticator (an old static file, an unvalidated webhook) is not made safe by a strong one next to it: the API server accepts whichever says yes first.

## Anonymous requests

With `--anonymous-auth=true` (the default for the API server), a request with **no** credential is not refused at this stage: it becomes user `system:anonymous` in group `system:unauthenticated`. What it may then do is decided by authorization. In a sane cluster RBAC allows it almost nothing (some health and discovery endpoints), but one careless `ClusterRoleBinding` to `system:unauthenticated` turns the API open to the internet. Two habits:

- check bindings that mention `system:anonymous`, `system:unauthenticated` or `system:authenticated` (the last one is "any valid credential", which on a cloud-federated cluster can mean anyone with an account at the cloud provider);
- the structured authentication configuration (next modules) can limit anonymous access to a short list of paths such as `/livez`, `/readyz` and `/healthz`, which is what load balancers need. This is a recent feature: treat it as available on current versions and check your own.

The kubelet has its own anonymous-auth switch: see the Securing the cluster section.

## Asking "who am I?"

Debugging authentication is easier when you can see the identity the server computed:

```
kubectl auth whoami
kubectl auth whoami -o json     # includes groups and extra
```

This calls the `SelfSubjectReview` API and is available on current clusters. Before it existed people decoded the certificate or token by hand. The `401` versus `403` split also tells you where to look: `401` is an authentication problem (credential wrong, expired, issuer not trusted), `403` means the identity is known and not allowed (RBAC).

## What is gone

The 2018 book lists *static password files*. The Basic-auth variant (`--basic-auth-file`) was **removed** from the API server in Kubernetes 1.19. A static *token* file (`--token-auth-file`) still exists, but it is the worst bearer credential you can have: plain text on the control-plane disk, no expiry, no revocation without a restart of the API server, and it cannot be changed on a managed service. Treat it as legacy, not as an option. Bootstrap tokens (used by `kubeadm join`) are short-lived and meant only for adding nodes. The next modules cover what replaced these.

> **Key idea:** Kubernetes does not store people: it accepts a credential, reads a username and groups out of it, and the first authenticator that says yes decides who you are, so every enabled authenticator is part of your attack surface.
