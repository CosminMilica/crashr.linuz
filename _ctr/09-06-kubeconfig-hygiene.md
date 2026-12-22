---
title: "Kubeconfig & impersonation"
order: 6
level: authn
summary: "The kubeconfig file as a credential store: what it holds, exec plugins instead of secrets, contexts that cause mistakes, CI credentials, impersonation as a concept, and an audit checklist."
topics: ["kubeconfig", "exec plugin", "impersonation", "least privilege"]
takeaways:
  - "A kubeconfig is a credential store and a program launcher; prefer an `exec` plugin over a static token or admin certificate."
  - "A kubeconfig you receive is executable, because the `exec` command runs with your rights; read it first."
  - "Use one kubeconfig per environment, a visible context in your prompt, and never share one between people."
  - "Give CI its own narrow identity per pipeline and environment, never a developer's file."
  - "Impersonation (`--as`, `--as-group`) tests access, but whoever may impersonate can become anyone; alert on `impersonatedUser`."
---

## What a kubeconfig is

A kubeconfig (`~/.kube/config` by default, or the path in `$KUBECONFIG`) ties together three lists. A **context** picks one entry from each.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="A kubeconfig has three lists: clusters, which hold a server URL and a CA; users, which hold a credential or an exec plugin; and contexts, which pair one cluster with one user and a default namespace. The current-context field selects the context kubectl uses. The user entry can hold a client certificate, a token, or an exec command that fetches a token on demand.">
    <defs><marker id="kc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="20" width="200" height="44" rx="8" /><text x="101" y="42">clusters: server + CA</text></g>
    <g class="node node--call"><rect x="1" y="124" width="200" height="44" rx="8" /><text x="101" y="146">users: credential</text></g>
    <g class="node node--proc"><rect x="271" y="72" width="200" height="44" rx="8" /><text x="371" y="94">context: pair + ns</text></g>
    <g class="node node--ok"><rect x="541" y="72" width="158" height="44" rx="8" /><text x="620" y="94">current-context</text></g>
    <path class="edge" d="M201 42H236V94H271" marker-end="url(#kc-head)" />
    <path class="edge" d="M201 146H236V94H271" marker-end="url(#kc-head)" />
    <path class="edge" d="M471 94H541" marker-end="url(#kc-head)" />
  </svg>
  <figcaption>The users list is the sensitive part: anything stored there is a credential on disk</figcaption>
</figure>

## What belongs in the user entry

| In `user:` | Risk | Better |
|---|---|---|
| `token:` a static bearer token | permanent password in a file; copied in backups and chat | exec plugin that fetches a fresh token |
| `client-certificate-data` and `client-key-data` for an admin | cannot be revoked; the whole key travels with the file | short-lived certificate through the CSR API, or SSO |
| `username` and `password` | removed in current Kubernetes | none |
| `exec:` plugin | the credential is created on demand and cached briefly; only the command is in the file | **default choice** for people and CI |

The exec plugin API (`client.authentication.k8s.io/v1`) works like this: kubectl runs the command, the command prints a JSON `ExecCredential` with a token or certificate and an expiry, kubectl uses it until it expires. This is how OIDC logins and the cloud CLIs hand out tokens. Two cautions that come with running a program from a config file:

- **A kubeconfig that you receive is executable.** The `command` field runs on your machine with your rights the moment you use that context. A kubeconfig from a stranger, a ticket attachment or a compromised repository is therefore code. Read the `exec` blocks before you use it, and set a policy for which commands may be used where your kubectl supports one (for example the credential plugin policy in recent kubectl versions).
- The plugin's cache (token files in `~/.kube/cache` or the plugin's own directory) is a credential store. It deserves the same file permissions (`0600`) as the kubeconfig.

## Contexts: mistakes are a security problem

A person with a production context in their kubeconfig is one forgotten `kubectl config use-context` away from the wrong cluster. Habits that help:

- show the active context in your shell prompt, and use one kubeconfig file **per environment** (`KUBECONFIG=~/.kube/prod`), loaded only when needed;
- give production a **different, shorter-lived** identity than development, with separate roles; developers read-only by default and elevate for changes (a time-boxed role binding or a privileged-access tool);
- never share a kubeconfig between people: shared credentials destroy the audit trail, and you cannot disable one person;
- CI systems should get their own identity (a ServiceAccount with a narrow role and a short token, or cloud workload identity) per pipeline and per environment, never a developer's file.

## Impersonation

Kubernetes lets an authenticated caller **act as another identity**, with the request headers `Impersonate-User`, `Impersonate-Group` and `Impersonate-Uid`, and `Impersonate-Extra-*`. In kubectl they are flags:

```
kubectl auth can-i list secrets --as alice --as-group dev-team -n shop
```

The API server first authenticates the real caller, then authorizes the **impersonate** action, and only then treats the request as the target identity. The audit log records both: the real user in the audit event's `user` field and the target in `impersonatedUser`. It is the right tool to **test** what someone can do without borrowing their credential, and for gateways that forward a user's identity.

Impersonation is also a privilege: whoever may `impersonate` a user or a group can become it, including `system:masters`. Its RBAC side, how to restrict it with `resourceNames`, and why it is a dangerous verb are in the Authorization section. For this section: **list who can impersonate**, and treat the audit field `impersonatedUser` as an event worth alerting on.

## Audit checklist

| Question | Where to look |
|---|---|
| Who authenticates, by which method? | API server flags or the authentication configuration; every enabled authenticator |
| Is there a static token file or an anonymous binding? | API server flags; bindings to `system:anonymous`, `system:unauthenticated` |
| Which human has a certificate or token that cannot expire? | kubeconfigs, CSR history, `system:masters` holders |
| Do all admins come from SSO with MFA? | IdP group of cluster admins versus the list of bindings to `cluster-admin` |
| Which Pods mount a token they do not use? | list Pods without `automountServiceAccountToken: false`; check what their account can do |
| Do any legacy token Secrets exist? | Secrets of type `kubernetes.io/service-account-token` |
| Is any cloud role assumable by "any ServiceAccount"? | trust policies and federated credentials |
| Is the cluster CA, `admin.conf` and the IdP client secret guarded? | file permissions, vault, access reviews |
| Are authentication failures and impersonation logged and alerted? | audit policy: see the Detection section |

> **Key idea:** a kubeconfig is a credential store and a program launcher, so keep secrets out of it with exec plugins, one identity per person and per pipeline, and treat impersonation as the privilege to become another user.
