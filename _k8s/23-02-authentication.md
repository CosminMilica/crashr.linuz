---
title: "Authentication"
order: 2
level: access-control
summary: "How a credential becomes a username and groups: the authenticator chain, the methods Kubernetes offers, which ones suit people and which suit machines, and a structured OIDC configuration."
topics: ["authentication", "OIDC", "client certificate", "AuthenticationConfiguration"]
takeaways:
  - "Authentication turns a credential into a username plus groups, and later stops never see the credential again."
  - "With anonymous access on, a request with no credential continues as `system:anonymous`, and only authorization can stop it."
  - "Use OIDC for people; keep client certificates and tokens for components, and static token files out of production."
  - "Each extra auth method is one more place a forgotten account can survive, so enable as few as you can."
  - "In `--authentication-config` set claim `prefix` and user validation rules so a token cannot take an `admin` or `system:` name."
---

## From credential to identity

Authentication turns the credential in a request into two things: a **username** and a list of **groups**. Nothing more. Later stops use those strings and never see the credential again.

The API server can run several authenticators at once. It tries each one in turn until one accepts the request. If none does, the answer is `401 Unauthorized`. If one does, the request carries on as that user.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 138" role="img" aria-label="A request enters a group of authenticators: client certificate, bearer token, OIDC token and webhook. They are tried until one accepts. If one accepts, the result is a username and groups, which go on to authorization. If none accepts, the API server answers 401.">
    <defs><marker id="acc2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="171" y="1" width="300" height="130" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-dasharray="5 4" />
    <text class="edge-label" x="321" y="22">tried until one accepts</text>
    <path class="edge" d="M121 66H171" marker-end="url(#acc2-head)" />
    <path class="edge" d="M471 36H521" marker-end="url(#acc2-head)" />
    <path class="edge" d="M471 100H521" marker-end="url(#acc2-head)" />
    <text class="edge-label" x="496" y="28">yes</text>
    <text class="edge-label" x="496" y="92">none</text>
    <g class="node node--proc"><rect x="1" y="41" width="120" height="50" rx="8" /><text x="61" y="61">request</text><text x="61" y="79">+ credential</text></g>
    <g class="node node--call"><rect x="186" y="34" width="130" height="34" rx="6" /><text x="251" y="51">client cert</text></g>
    <g class="node node--call"><rect x="326" y="34" width="130" height="34" rx="6" /><text x="391" y="51">bearer token</text></g>
    <g class="node node--call"><rect x="186" y="80" width="130" height="34" rx="6" /><text x="251" y="97">OIDC JWT</text></g>
    <g class="node node--call"><rect x="326" y="80" width="130" height="34" rx="6" /><text x="391" y="97">webhook</text></g>
    <g class="node node--ok"><rect x="521" y="11" width="178" height="50" rx="8" /><text x="610" y="31">username + groups</text><text x="610" y="49">to authorization</text></g>
    <g class="node node--muted"><rect x="521" y="80" width="178" height="40" rx="8" /><text x="610" y="100">401</text></g>
  </svg>
  <figcaption>Authenticators work side by side; the first one that recognises the credential decides. The order between them is not a guarantee</figcaption>
</figure>

Because there is no user database, the only way to know who has access is to look at every credential source you have enabled. Every extra method is one more place where a forgotten account can survive. Enable as few as you can.

> **Note:** A request that presents no credential is not always refused at this stop. If anonymous access is on, it continues as the user `system:anonymous` in the group `system:unauthenticated`, and only authorization can stop it. The [Container & Kubernetes Security course]({{ site.baseurl }}{% link _ctr/09-01-who-is-calling.md %}) covers that trap and the 401 versus 403 split in depth.

## Methods and what they suit

| Method | Where the identity comes from | Good for | Weak points |
|---|---|---|---|
| X.509 client certificate | the certificate: `CN` is the username, each `O` is a group | system components such as the kubelet | cannot be revoked one by one; groups are fixed until it expires; key is not password protected; needs a direct TLS path to the API server |
| Static token file | a file on the control-plane disk | nothing in production | plain text; a change needs an API server restart; no rotation; no lockout |
| Bootstrap token | a token with fixed group membership | joining nodes to a cluster | wrong groups for general use; hand-made tokens can be guessed; no lockout |
| Service account token | a signed JWT for a ServiceAccount | workloads in the cluster | meant for machines, not people; see the Service accounts module |
| OIDC token | claims of a JWT from your identity provider | people | needs a provider; keep tokens short-lived |
| Webhook token | an external service you run answers yes or no | custom schemes | needs access to the control-plane files, so not on most managed clusters |
| Authenticating proxy | headers set by a trusted proxy | single sign-on in front of the API | anyone who can forge those headers becomes anyone; needs TLS between proxy and API server |

For production clusters where people use the API directly, use an external identity provider through OIDC. Client certificates and service account tokens are not the right tool for people. Software that handles the OIDC or webhook side runs with high privilege, so keep it away from ordinary workloads.

The [client certificate]({{ site.baseurl }}{% link _ctr/09-02-client-certificates.md %}) and [SSO with OIDC]({{ site.baseurl }}{% link _ctr/09-03-sso-oidc.md %}) modules of the security course go deeper into each.

## Structured authentication configuration

Instead of a set of `--oidc-*` flags, you can give the API server one file with `--authentication-config`. It is stable and it supports several issuers, CEL expressions and validation rules. You cannot combine it with the `--oidc-*` flags.

```yaml
apiVersion: apiserver.config.k8s.io/v1
kind: AuthenticationConfiguration
jwt:
  - issuer:
      url: https://idp.example.com
      audiences:
        - kubernetes-api
    claimMappings:
      username:
        claim: email
        prefix: "oidc:"
      groups:
        claim: groups
        prefix: "oidc:"
    claimValidationRules:
      - expression: "claims.email_verified == true"
        message: "the email address must be verified"
    userValidationRules:
      - expression: "!user.username.startsWith('system:')"
        message: "OIDC users may not take a system: name"
```

| Part | Purpose |
|---|---|
| `issuer.url` | must equal the `iss` claim in the token; the public keys are found from it by OIDC discovery; unique across authenticators |
| `issuer.audiences` | the token's `aud` must contain one of these |
| `claimMappings` | which claims become the username and groups; `prefix` is required with `claim` and can be empty |
| `claimValidationRules` | extra conditions on the token's claims, as a required value or a CEL expression |
| `userValidationRules` | conditions on the resulting user, so a token cannot claim a reserved name |

The prefix matters: without it a token whose `email` is `admin` would be the same user as an existing one named `admin`.

## Look at your own identity

`kubectl auth whoami` asks the API server how it sees you: your username, your groups and any extra attributes. It is the quickest way to check that a login works and to see which groups RBAC will match.

> **Key idea:** Authentication only produces a username and groups from a credential. Pick as few methods as you can, give people an external identity provider through OIDC, and keep client certificates and static tokens for components.
