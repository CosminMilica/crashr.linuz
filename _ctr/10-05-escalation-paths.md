---
title: "Escalation paths"
order: 5
level: authz
summary: "Walk three real routes from a weak namespace permission to cluster-admin: create pods, list secrets and impersonate, and where each one can be cut."
topics: ["privilege escalation", "service account", "attack path"]
takeaways:
  - "With `create pods` in a namespace you can run as any strong service account there, since RBAC does not check `serviceAccountName`."
  - "Treat each namespace as a trust boundary and keep privileged service accounts where weak subjects cannot write."
  - "Cluster-wide `list secrets` is cluster-admin in practice, because tokens, cloud keys and CI tokens sit in Secrets."
  - "`create` on bindings plus `bind` on `cluster-admin` lets a subject bind itself to admin; `impersonate` skips the binding."
  - "Ask four questions per subject: run as, read, mint or impersonate, or write RBAC for a stronger identity?"
---

## Path 1: from "edit in one namespace" to cluster-admin

The most common route needs nothing exotic. The attacker holds `edit` (or only `create pods`) in a namespace, say through a stolen CI token or a compromised developer account. Some other namespace, often `kube-system` or an operator's namespace, runs a service account with strong rights.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 134" role="img" aria-label="Five steps. First the attacker can create pods in a namespace. The pod is set to run as a strong service account that lives in that namespace. The attacker reads the mounted token from inside the pod. The attacker calls the API server with that token. The service account's rights are cluster-admin or can grant it.">
    <defs><marker id="az5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126 60H156" marker-end="url(#az5-head)" />
    <path class="edge" d="M281 60H311" marker-end="url(#az5-head)" />
    <path class="edge" d="M436 60H466" marker-end="url(#az5-head)" />
    <path class="edge" d="M591 60H621" marker-end="url(#az5-head)" />
    <g class="node node--muted"><rect x="1" y="25" width="125" height="70" rx="8" /><text x="63" y="53">create pod</text><text x="63" y="73">in namespace</text></g>
    <g class="node node--proc"><rect x="156" y="25" width="125" height="70" rx="8" /><text x="218" y="53">runs as a</text><text x="218" y="73">strong SA</text></g>
    <g class="node node--proc"><rect x="311" y="25" width="125" height="70" rx="8" /><text x="373" y="53">read token</text><text x="373" y="73">in the pod</text></g>
    <g class="node node--proc"><rect x="466" y="25" width="125" height="70" rx="8" /><text x="528" y="53">call API as</text><text x="528" y="73">that SA</text></g>
    <g class="node node--call"><rect x="621" y="25" width="138" height="70" rx="8" /><text x="690" y="53">cluster-</text><text x="690" y="73">admin</text></g>
  </svg>
  <figcaption>No bug is exploited: every step is an allowed API call</figcaption>
</figure>

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: helper
  namespace: ops                         # holds a strong service account
spec:
  serviceAccountName: deployer-admin     # picked by the attacker
  containers:
  - name: sh
    image: alpine
    command: ["sleep", "3600"]
```

The token sits at `/var/run/secrets/kubernetes.io/serviceaccount/token`. Every link can be cut:

| Cut here | How |
|---|---|
| Who can create pods in `ops` | Treat a namespace as the trust boundary: give developers no write access to namespaces that hold privileged service accounts |
| Which pods may use `deployer-admin` | There is no RBAC check on `serviceAccountName`; use admission (ValidatingAdmissionPolicy, Kyverno or Gatekeeper, Pod security section) to tie a service account to named workloads |
| Whether the SA token is mounted | `automountServiceAccountToken: false` on pods that do not need the API |
| What the SA can do | Small, namespaced roles; no `cluster-admin` for in-cluster automation |

## Path 2: from "list secrets" to anything

`list secrets` in a namespace returns every Secret, including the token Secrets of manually created long-lived tokens, registry credentials and database passwords. Looking for a Secret of type `kubernetes.io/service-account-token` yields a never-expiring credential for that account. Current clusters do not create these automatically (the Authentication section explains bound tokens), so the loot is smaller than in 2018, but **cloud keys, Git deploy keys and CI tokens** stored as Secrets are the same prize. Cluster-wide `list secrets` is cluster-admin in practice.

## Path 3: from "bind" or "impersonate" to admin

```yaml
rules:
- apiGroups: ["rbac.authorization.k8s.io"]
  resources: ["clusterrolebindings"]
  verbs: ["create"]
- apiGroups: ["rbac.authorization.k8s.io"]
  resources: ["clusterroles"]
  verbs: ["bind"]
  resourceNames: ["cluster-admin"]        # the trap
```

A subject with this pair creates a ClusterRoleBinding for itself to `cluster-admin`, and the server accepts it because of `bind`. `impersonate` is the same trick without leaving a binding behind: `kubectl --as=system:admin --as-group=system:masters ...`. A holder of `create serviceaccounts/token` or of CSR approval gets to the same place by minting a token or certificate for a stronger identity.

> **Note:** impersonation is logged: the audit event shows the real user and the impersonated one. Alert on it (the Detection & operations section), because normal use is rare and comes from a few known accounts.

## Reading a role the attacker's way

For each subject, ask four questions in order:

1. Can it create or change a **pod or controller** in a namespace with a strong service account? If yes, it is that account.
2. Can it **read** a Secret or token that outranks it?
3. Can it **mint** a token, certificate or impersonation for a stronger identity?
4. Can it **write RBAC** with `escalate`, `bind` or by editing a binding?

A "no" to all four, with no wildcard rules, means the subject is boxed in by RBAC. The same chain-of-trust thinking, in general form, is in [Policy models]({{ site.baseurl }}{% link _sec/09-01-policy-models.md %}).

> **Key idea:** escalation in Kubernetes is usually plain API use: write a pod that wears a stronger service account, read a stronger secret, mint or impersonate a stronger identity, or bind a stronger role. Defend by making each namespace a trust boundary and keeping powerful service accounts where weak subjects cannot reach them.
