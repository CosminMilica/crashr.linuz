---
title: "Dangerous permissions"
order: 4
level: authz
summary: "The permissions that look small and equal cluster-admin: create pods, read secrets, escalate, bind, impersonate, nodes/proxy, pods/exec, service-account tokens, CSR approval and webhook edits."
topics: ["escalate", "impersonate", "secrets", "nodes/proxy"]
takeaways:
  - "Reviews that only hunt for `*` and `cluster-admin` miss permissions that lead to admin without being it."
  - "`create` on pods or workloads lets you pick any service account and mount any Secret in the namespace."
  - "`list` and `watch` on secrets return full contents, not names, so they leak every token and key."
  - "`escalate`, `bind`, `impersonate`, `nodes/proxy`, `pods/exec` and token minting each reach admin; grant them like root."
  - "Each risky rule lets you run code, read a credential, assume an identity, or rewrite the rules."
---

## Small verbs, big consequences

RBAC reviews usually look for `*` and `cluster-admin`. The real danger is a short list of permissions that **lead to** cluster-admin without being it. When you review a Role, ask of every rule: can the holder use this to run code as, read the credentials of, or become a stronger identity?

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 396" role="img" aria-label="Eight weak-looking permissions each lead to one of four means, and all four means lead to cluster-admin. Create pods, pods exec and nodes proxy let you run code as a stronger identity. Get secrets and editing webhooks let you read stronger credentials. Creating a service account token, impersonate and approving CSRs let you become another identity. Escalate and bind let you rewrite RBAC itself.">
    <defs><marker id="az4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 28L300 70" marker-end="url(#az4-head)" />
    <path class="edge" d="M211 74L300 74" marker-end="url(#az4-head)" />
    <path class="edge" d="M211 120L300 78" marker-end="url(#az4-head)" />
    <path class="edge" d="M211 166L300 186" marker-end="url(#az4-head)" />
    <path class="edge" d="M211 212L300 192" marker-end="url(#az4-head)" />
    <path class="edge" d="M211 258L300 278" marker-end="url(#az4-head)" />
    <path class="edge" d="M211 304L300 284" marker-end="url(#az4-head)" />
    <path class="edge" d="M211 350L300 350" marker-end="url(#az4-head)" />
    <path class="edge" d="M491 74L600 180" marker-end="url(#az4-head)" />
    <path class="edge" d="M491 189L600 195" marker-end="url(#az4-head)" />
    <path class="edge" d="M491 281L600 210" marker-end="url(#az4-head)" />
    <path class="edge" d="M491 350L600 225" marker-end="url(#az4-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="210" height="36" rx="8" /><text x="106" y="28">create pods</text></g>
    <g class="node node--muted"><rect x="1" y="56" width="210" height="36" rx="8" /><text x="106" y="74">pods/exec</text></g>
    <g class="node node--muted"><rect x="1" y="102" width="210" height="36" rx="8" /><text x="106" y="120">nodes/proxy</text></g>
    <g class="node node--muted"><rect x="1" y="148" width="210" height="36" rx="8" /><text x="106" y="166">get/list secrets</text></g>
    <g class="node node--muted"><rect x="1" y="194" width="210" height="36" rx="8" /><text x="106" y="212">edit webhooks</text></g>
    <g class="node node--muted"><rect x="1" y="240" width="210" height="36" rx="8" /><text x="106" y="258">create SA token</text></g>
    <g class="node node--muted"><rect x="1" y="286" width="210" height="36" rx="8" /><text x="106" y="304">impersonate, CSR</text></g>
    <g class="node node--muted"><rect x="1" y="332" width="210" height="36" rx="8" /><text x="106" y="350">escalate, bind</text></g>
    <g class="node node--proc"><rect x="300" y="49" width="191" height="50" rx="8" /><text x="395" y="65">run code as a</text><text x="395" y="83">stronger identity</text></g>
    <g class="node node--proc"><rect x="300" y="164" width="191" height="50" rx="8" /><text x="395" y="180">read stronger</text><text x="395" y="198">credentials</text></g>
    <g class="node node--proc"><rect x="300" y="256" width="191" height="50" rx="8" /><text x="395" y="272">become another</text><text x="395" y="290">identity</text></g>
    <g class="node node--proc"><rect x="300" y="325" width="191" height="50" rx="8" /><text x="395" y="350">rewrite RBAC</text></g>
    <g class="node node--call"><rect x="600" y="165" width="158" height="60" rx="8" /><text x="679" y="186">cluster-admin</text><text x="679" y="204">(or equal)</text></g>
  </svg>
  <figcaption>Eight permissions that read as harmless, four ways to get there</figcaption>
</figure>

## The list

| Permission | Why it equals admin (or close) | Safer |
|---|---|---|
| `create` on `pods`, and on `deployments`, `daemonsets`, `statefulsets`, `jobs`, `cronjobs`, `replicasets` | You choose the pod's `serviceAccountName`, mount **any Secret and ConfigMap** of the namespace, and ask for `hostPath`, `hostNetwork`, `privileged` unless admission blocks it. A pod in `kube-system` can run as a controller service account. Workload controllers create pods for you, so they count too | Deploy through CI with its own identity; enforce Pod Security Admission `restricted`; keep privileged service accounts in namespaces nobody else can write to |
| `get`, `list`, `watch` on `secrets` | `list` and `watch` return the **full contents**, not only names. Tokens, certificates and cloud keys leak, and a stronger service account's token is a Secret too | `get` by `resourceNames` for one workload; never list at cluster scope; keep secrets in an external store (the Secrets section) |
| `create` on `secrets` of type `kubernetes.io/service-account-token` | Manually created legacy token Secrets are still filled in by the token controller, and **never expire** | Do not grant `create secrets` broadly |
| `escalate` on `roles`/`clusterroles` | Lets you write a role holding rights you do not have | Only the RBAC admin automation |
| `bind` on `roles`/`clusterroles` | Lets you bind any role, even `cluster-admin`, to yourself | Same; restrict by `resourceNames` |
| `impersonate` on `users`, `groups`, `serviceaccounts` | Act as anyone, including a member of `system:masters`. Needed by a few proxies and `kubectl --as`; the audit log records the real caller | Restrict by `resourceNames`; never `*` |
| `create` on `serviceaccounts/token` | Mints a bound token for **any** service account you name (TokenRequest API) | Scope to the specific account, or none |
| `get` on `nodes/proxy` (and `create`/`update`) | Reaches the **kubelet API** on every node through the API server. That includes reading pod info and, with the right verb, running commands in pods, and that path is hard to audit | Monitoring tools should use `nodes/metrics` instead; never grant `nodes/proxy` for convenience |
| `create` on `pods/exec`, `pods/attach`, `pods/portforward`; `update` on `pods/ephemeralcontainers` | A shell inside any pod, which carries that pod's service account token and secrets | Break-glass only, audited; not for developers in production |
| `update` on `certificatesigningrequests/approval` with `approve` on a signer, plus `create` CSRs | Approve a client-certificate request for any name and group (`O=system:masters`) and use it. Needs the `kubernetes.io/kube-apiserver-client` signer | Approval by automation only; deny `system:masters` requests |
| `create`, `update`, `patch` on `mutatingwebhookconfigurations`, `validatingwebhookconfigurations` | A mutating webhook sees (and can change) **every** matching request, including Secrets and pods; deleting a validating one switches off a policy | Cluster admins only; alert on changes |
| `update`, `patch` on `nodes`, `create` on `persistentvolumes` | Relabel or taint nodes to pull sensitive pods onto a node you control; a `hostPath` PersistentVolume reads the node's disk | Admin only |
| `*` in `verbs`, `resources` or `apiGroups` | Includes all of the above, and every **future** resource | Spell out the list |

> **Note:** a single `list secrets` rule in a ClusterRole bound with a ClusterRoleBinding to a CI service account is the most common real finding. The cluster-wide read of every token in every namespace is cluster-admin by one more step.

## What the table shares

Every row follows one of four shapes: you **run code** where a stronger credential is mounted, you **read** a credential, you **mint or assume** an identity, or you **rewrite the rules**. RBAC cannot see inside the object you create, which is why it needs the admission layer (the Pod security section) behind it, and why your service accounts need to be small. The Linux version of the same idea is a capability that equals root: see [Capabilities & root]({{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}).

> **Key idea:** audit rules for the paths, not for `cluster-admin`: create pods and workloads, read secrets, `escalate`, `bind`, `impersonate`, `nodes/proxy`, `pods/exec`, token minting, CSR approval and webhook edits each lead to cluster-admin, so grant them like root.
