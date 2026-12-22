---
title: "RBAC objects"
order: 2
level: authz
summary: "Role, ClusterRole, RoleBinding and ClusterRoleBinding with real YAML: additive rules, scope, resourceNames, subjects and the built-in escalation check."
topics: ["RBAC", "Role", "RoleBinding", "least privilege"]
takeaways:
  - "RBAC only adds permissions; there are no deny rules, and anything not granted is refused."
  - "Role and RoleBinding live in one namespace; ClusterRole and ClusterRoleBinding cover the whole cluster."
  - "A RoleBinding can point at a ClusterRole, which gives its rules in that one namespace only."
  - "`roleRef` cannot change after creation, and allowing `pods` does not allow `pods/exec`."
  - "You can only grant what you hold, unless you have the `escalate` or `bind` verb."
---

## Four objects, one idea

RBAC has no deny rules. You **add** permissions; whatever is not granted is refused. Four API objects (group `rbac.authorization.k8s.io/v1`) do all the work:

| Object | Scope | Holds |
|---|---|---|
| `Role` | one namespace | rules: which verbs on which resources |
| `ClusterRole` | whole cluster | the same, plus cluster-scoped resources (`nodes`, `namespaces`, `persistentvolumes`) and non-resource URLs |
| `RoleBinding` | one namespace | links a Role **or ClusterRole** to subjects, inside that namespace |
| `ClusterRoleBinding` | whole cluster | links a ClusterRole to subjects in **every** namespace |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 154" role="img" aria-label="A subject, which is a user, a group or a service account, is linked by a binding through its subjects field. The binding points through roleRef at a role. The role holds rules, each a set of verbs on resources.">
    <defs><marker id="az2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 60H207" marker-end="url(#az2-head)" />
    <path class="edge" d="M387 60H457" marker-end="url(#az2-head)" />
    <path class="edge" d="M587 60H657" marker-end="url(#az2-head)" />
    <text class="edge-label" x="174" y="48">who</text>
    <text class="edge-label" x="422" y="48">role</text>
    <text class="edge-label" x="622" y="48">has</text>
    <g class="node node--proc"><rect x="1" y="25" width="140" height="70" rx="8" /><text x="71" y="50">User</text><text x="71" y="68">Group</text><text x="71" y="86">ServiceAccount</text></g>
    <g class="node node--call"><rect x="207" y="25" width="180" height="70" rx="8" /><text x="297" y="55">RoleBinding or</text><text x="297" y="75">ClusterRoleBinding</text></g>
    <g class="node node--proc"><rect x="457" y="25" width="130" height="70" rx="8" /><text x="522" y="55">Role or</text><text x="522" y="75">ClusterRole</text></g>
    <g class="node node--muted"><rect x="657" y="25" width="102" height="70" rx="8" /><text x="708" y="55">verbs</text><text x="708" y="75">x things</text></g>
  </svg>
  <figcaption>A role says what is possible; a binding says who gets it, and where (fields: subjects, roleRef, rules)</figcaption>
</figure>

## A namespaced role and its binding

The role below lets one workload read pods in its own namespace, nothing else:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: coolapp
  name: pod-reader
rules:
- apiGroups: [""]            # "" is the core group
  resources: ["pods"]
  verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  namespace: coolapp
  name: web-reads-pods
subjects:
- kind: ServiceAccount
  name: web                  # a ServiceAccount needs its namespace
  namespace: coolapp
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: pod-reader
```

Points to remember:

- `roleRef` **cannot be changed** after creation: to point a binding elsewhere, delete and recreate it. That stops someone with `update` on a binding from swapping the role.
- Subject kinds are `User`, `Group` and `ServiceAccount`. Kubernetes has no User objects: a user is just the name the authenticator reports. A service account's name is `system:serviceaccount:<ns>:<name>` and it belongs to the groups `system:serviceaccounts` and `system:serviceaccounts:<ns>`.
- Verbs are not only CRUD. Besides `get list watch create update patch delete deletecollection`, there are `impersonate`, `bind`, `escalate`, `approve` and `use`: the next modules show why they matter.
- Sub-resources are separate resources: `pods/log`, `pods/exec`, `deployments/scale`. Allowing `pods` does **not** allow `pods/exec`.

## Reusing a ClusterRole in one namespace

Define the rules once as a ClusterRole, and hand it out per namespace with a RoleBinding. The permission is limited to the binding's namespace:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: deploy-reader
rules:
- apiGroups: ["apps"]
  resources: ["deployments"]
  verbs: ["get", "list", "watch"]
- apiGroups: [""]
  resources: ["configmaps"]
  resourceNames: ["app-config"]     # only this one object
  verbs: ["get"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  namespace: shop
  name: dev-team-reads
subjects:
- kind: Group
  name: team-shop-devs              # group claim from OIDC
  apiGroup: rbac.authorization.k8s.io
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: deploy-reader
```

| You want | Use |
|---|---|
| a permission in one namespace | Role + RoleBinding |
| the same permission in a few namespaces | one ClusterRole + a RoleBinding per namespace |
| cluster-scoped resources (`nodes`, CRDs) or all namespaces at once | ClusterRole + ClusterRoleBinding |

> **Note:** `resourceNames` narrows `get`, `update`, `patch` and `delete` to named objects, but it cannot restrict `create` (the name does not exist yet) and does little for `list` and `watch` unless the client filters by name. Do not count on it as a wall.

## You cannot grant what you do not hold

The API server blocks the obvious self-service escalation. You can create or update a Role only if you already hold every permission in it, or you hold the `escalate` verb on `roles`/`clusterroles`. You can create a binding only if you hold all the permissions of the referenced role, or the `bind` verb on it. These two special verbs are therefore very strong: see the Dangerous permissions module.

> **Key idea:** RBAC is additive: a Role lists verbs on resources, a binding gives it to subjects in one namespace or the whole cluster. Prefer namespaced bindings, bind to groups, name sub-resources explicitly, and remember that `escalate` and `bind` are the only things that let you grant beyond your own rights.
