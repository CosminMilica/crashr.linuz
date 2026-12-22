---
title: "SSO with OIDC"
order: 3
level: authn
summary: "Logging people in through an identity provider: OIDC tokens, the structured authentication configuration, claim mappings with prefixes, webhook token authentication, authenticating proxies and the cloud variants."
topics: ["OIDC", "structured authentication", "webhook", "SSO"]
takeaways:
  - "Connect your existing directory with OIDC instead of a second user store: one place to disable, log and group people."
  - "The API server checks signature, `iss`, `aud` and `exp`; a token stays valid until expiry, so keep lifetimes at minutes."
  - "Use the `--authentication-config` file with `audiences`, claim validation rules and an `oidc:` prefix on names and groups."
  - "`kubectl` gets tokens through an exec credential plugin like `kubelogin`, so the kubeconfig holds no secret."
  - "Webhook and proxy authenticators are trusted components; bind roles to IdP groups, not people."
---

## Why SSO is the answer for people

Both the NIST guide and the Kubernetes book arrive at the same advice: do not run a second user directory inside the cluster, connect the one you already have. With **single sign-on** (SSO):

- people use the strong login they already have (multifactor, passkeys: see [Managers & passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %}));
- when someone leaves, one account is disabled and the cluster login stops at the next token refresh;
- group membership lives in the directory, and RBAC binds roles to groups;
- the audit log shows real names, and anomaly detection has one place to look.

Kubernetes supports this through **OpenID Connect** (OIDC), an identity layer on OAuth 2.0. The identity provider (Keycloak, Dex in front of LDAP or SAML, Entra ID, Google, Okta, GitHub through Dex) issues a signed **ID token**, a JWT. The API server never talks to the user's browser: it only checks the token's signature against the issuer's public keys and reads claims out of it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="The user runs kubectl. A credential plugin opens the identity provider login in a browser, where the user signs in with multifactor authentication. The identity provider returns an ID token. kubectl sends the token as a bearer token to the API server. The API server fetches the issuer's public keys, checks signature, issuer, audience and expiry, maps claims to a username and groups, and passes the identity on to authorization.">
    <defs><marker id="oidc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="50" rx="8" /><text x="76" y="40">kubectl +</text><text x="76" y="58">exec plugin</text></g>
    <g class="node node--call"><rect x="311" y="20" width="190" height="50" rx="8" /><text x="406" y="40">identity provider</text><text x="406" y="58">login + MFA</text></g>
    <path class="edge" d="M151 45H311" marker-end="url(#oidc-head)" />
    <text class="edge-label" x="231" y="35">browser</text>
    <path class="edge" d="M406 70V110H101V70" marker-end="url(#oidc-head)" />
    <text class="edge-label" x="256" y="102">ID token (JWT)</text>
    <g class="node node--proc"><rect x="311" y="160" width="190" height="60" rx="8" /><text x="406" y="182">API server</text><text x="406" y="204">checks the token</text></g>
    <path class="edge" d="M51 70V190H311" marker-end="url(#oidc-head)" />
    <text class="edge-label" x="181" y="182">Bearer token</text>
    <path class="edge" d="M501 190H561" marker-end="url(#oidc-head)" />
    <g class="node node--ok"><rect x="561" y="160" width="198" height="60" rx="8" /><text x="660" y="182">oidc:alice</text><text x="660" y="204">groups from claims</text></g>
    <path class="edge" d="M611 70V125H460V160" marker-end="url(#oidc-head)" />
    <text class="edge-label" x="535" y="118">fetch keys</text>
    <g class="node node--muted"><rect x="561" y="20" width="198" height="50" rx="8" /><text x="660" y="40">issuer public keys</text><text x="660" y="58">(JWKS, cached)</text></g>
  </svg>
  <figcaption>The API server trusts the issuer's signature, not the user's browser: the token is the credential</figcaption>
</figure>

## What the API server checks

| Check | Why |
|---|---|
| signature against the issuer's keys | proves the IdP issued it |
| `iss` equals the configured issuer URL | stops tokens from another IdP |
| `aud` contains the configured audience (the client ID) | stops tokens issued for another application |
| `exp` and `nbf` | tokens are short; ID tokens often live minutes to an hour |
| claim rules | decide username, groups and whether the token is accepted at all |

Because the API server cannot reach a user to ask again, **a token is valid until it expires**. Choose a short lifetime, and let the plugin refresh it with a refresh token held by the IdP-aware client. Disabling the user at the IdP stops the next refresh; it does not kill a token already issued. The same "no revocation" gap as in certificates exists in smaller form, which is why lifetimes are minutes, not days.

## The structured authentication configuration

Older clusters set OIDC with API server flags: `--oidc-issuer-url`, `--oidc-client-id`, `--oidc-username-claim`, `--oidc-groups-claim`, and so on. They allow one issuer and little logic. Current Kubernetes replaces them with a **structured authentication configuration**, a file that the API server loads with `--authentication-config`. It supports several issuers at once, claim validation rules and expression-based mappings (CEL), and it can be reloaded without restarting the API server. It reached beta in 1.30 and general availability in 1.34 (medium confidence on the GA version). It cannot be mixed with the `--oidc-*` flags. On a managed cluster you set the same things through the provider's own console or API.

```
apiVersion: apiserver.config.k8s.io/v1
kind: AuthenticationConfiguration
jwt:
- issuer:
    url: https://idp.example.com/realms/corp
    audiences: ["kubernetes"]
  claimValidationRules:
  - expression: "claims.email_verified == true"
    message: "email must be verified"
  claimMappings:
    username:
      expression: "'oidc:' + claims.email"
    groups:
      expression: "claims.groups.map(g, 'oidc:' + g)"
  userValidationRules:
  - expression: "!user.username.startsWith('system:')"
    message: "username must not look like a built-in identity"
anonymous:
  enabled: true
  conditions:
  - path: /livez
  - path: /readyz
  - path: /healthz
```

Why each part is there:

- **`audiences`** binds the token to this cluster. Without it a token your IdP issued for another app can log in here.
- **`claimValidationRules`** reject tokens that are valid for the IdP but not for you (unverified email, wrong tenant).
- **Prefixes** (`oidc:`) keep the IdP's names in their own namespace, so a user called `system:kube-scheduler` at the IdP is not the scheduler. The `userValidationRules` check is a second guard.
- Use a **stable claim** for the username (an immutable subject ID or a verified email), not a display name that users can change.
- Map **groups** from IdP groups and bind roles to groups, not to people: onboarding and offboarding become directory work.
- The `anonymous` block (recent, in the same configuration file) limits unauthenticated access to health endpoints.

> **Note:** the issuer URL must be reachable by the API server over TLS (or you pass its CA). If the IdP is down, new logins fail but existing certificate and service-account identities keep working: keep a break-glass path that does not depend on the IdP.

## Getting the token to kubectl

`kubectl` obtains credentials from the kubeconfig. For OIDC the standard approach is an **exec credential plugin**: a helper program that kubectl runs to get a token each time it needs one. Popular ones are `kubelogin` (the `oidc-login` plugin) and the cloud CLIs. The kubeconfig holds no secret at all, only the command.

```
users:
- name: alice
  user:
    exec:
      apiVersion: client.authentication.k8s.io/v1
      command: kubectl
      args:
      - oidc-login
      - get-token
      - --oidc-issuer-url=https://idp.example.com/realms/corp
      - --oidc-client-id=kubernetes
      interactiveMode: IfAvailable
```

The plugin opens the browser login, caches the token in a protected directory, and refreshes it. The older `auth-provider` mechanism with built-in OIDC and cloud providers was removed from kubectl, so exec plugins are the way. The credentials your kubeconfig can fetch are only as safe as that plugin and its cache.

## Other ways to say "who is this"

| Method | How it works | Use when |
|---|---|---|
| **Webhook token authentication** | the API server sends the bearer token to your service as a `TokenReview` and gets back user, groups, uid | a proprietary token format, or a cloud IAM; you run the service, so secure it like the API server itself |
| **Authenticating proxy** | a trusted front proxy authenticates and sets headers such as `X-Remote-User` and `X-Remote-Group`; the API server trusts them if the proxy shows a client certificate from a configured CA | existing SAML or Kerberos gateways. Anything that can reach the API server and present that certificate can claim any identity |
| **Cloud IAM authenticators** | the cloud's tokens or CLI produce a token that a webhook or built-in authenticator validates; on EKS this is now managed through **access entries**, replacing the old `aws-auth` ConfigMap | managed clusters: map cloud roles to Kubernetes groups, keep admin mappings few |
| **Dex, Keycloak, Guard** | IdPs or brokers that turn LDAP, SAML or GitHub into OIDC | you have no OIDC-capable IdP |

The webhook and proxy cases share one rule: they are **trusted components**. A webhook that accepts any token, or a proxy header that clients can set directly, is an authentication bypass. Put them behind network controls and monitor them.

## Lifecycle checklist

- Remove access at the source: disable the IdP account, remove the group. RBAC bindings to **groups** need no change.
- Keep tokens short and refresh-based; do not hand out "long-lived tokens" for convenience.
- Keep local break-glass credentials few, offline and audited.
- Regularly list who has cluster-admin and compare with the directory: orphaned accounts are the NIST risk in the first module.

> **Key idea:** for people, trust an identity provider through OIDC: short signed tokens, validated issuer and audience, prefixed names and group-based roles, so that joining or leaving the company changes the cluster's access without touching the cluster.
