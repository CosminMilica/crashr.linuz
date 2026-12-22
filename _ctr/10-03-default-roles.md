---
title: "Default roles"
order: 3
level: authz
summary: "The built-in cluster-admin, admin, edit and view roles, aggregated ClusterRoles, the system roles and groups, and system:masters, the group RBAC cannot restrict."
topics: ["cluster-admin", "aggregation", "system:masters", "default roles"]
takeaways:
  - "`view` hides Secrets, but `edit` reads them and runs pods, so it can become any service account in the namespace."
  - "`admin` adds Roles and RoleBindings inside its namespace; `cluster-admin` is `*` on `*`."
  - "Aggregated roles collect rules from any ClusterRole with the matching label, so a label becomes a privilege."
  - "Binding a strong role to `system:authenticated` or `system:unauthenticated` hands it to a huge population."
  - "`system:masters` is hard-coded outside RBAC: no binding removes it, so keep its certificate offline."
---

## The four user-facing roles

Kubernetes ships ClusterRoles you can bind before writing your own. Know exactly what each gives, because the names undersell them:

| ClusterRole | Typical binding | What it allows | Catch |
|---|---|---|---|
| `view` | RoleBinding | read most namespaced objects | **excludes Secrets**, and roles and bindings |
| `edit` | RoleBinding | read and write most objects, including Secrets, pods, deployments, `pods/exec`, and creating service accounts | reads every Secret and runs any pod, so it can **become any service account in the namespace** (next module) |
| `admin` | RoleBinding | everything in `edit` plus Roles and RoleBindings **inside the namespace** | can hand out its own rights to others in that namespace |
| `cluster-admin` | ClusterRoleBinding | `*` on `*`, and every non-resource URL | everything. Bound with a RoleBinding it gives full control of one namespace only |

So `edit` is not "developer, safe": for most practical purposes it is the owner of the namespace's identities. Binding `edit` for a whole team in a namespace that also contains a privileged service account hands that team the service account.

## Aggregated ClusterRoles

`admin`, `edit` and `view` are **aggregated**: their rules are not written by hand but collected by a controller from every ClusterRole carrying a matching label. This is how a CRD ships "who can edit my objects" without editing the built-in roles.

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: widgets-edit
  labels:
    rbac.authorization.k8s.io/aggregate-to-edit: "true"
    rbac.authorization.k8s.io/aggregate-to-admin: "true"
rules:
- apiGroups: ["example.com"]
  resources: ["widgets"]
  verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]
---
# the receiving side, as the built-in edit role defines it
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: edit
aggregationRule:
  clusterRoleSelectors:
  - matchLabels:
      rbac.authorization.k8s.io/aggregate-to-edit: "true"
rules: []        # filled in by the controller
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="Top row: ClusterRoles that carry an aggregate-to label are merged by the aggregation controller into the built-in view, edit and admin roles. Bottom row: the default role ladder, view, then edit which adds writes and secrets, then admin which adds roles and bindings in a namespace, then cluster-admin which allows everything everywhere.">
    <defs><marker id="az3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 45H291" marker-end="url(#az3-head)" />
    <path class="edge" d="M471 45H521" marker-end="url(#az3-head)" />
    <path class="edge" d="M121 155H191" marker-end="url(#az3-head)" />
    <path class="edge" d="M321 155H391" marker-end="url(#az3-head)" />
    <path class="edge" d="M521 155H591" marker-end="url(#az3-head)" />
    <text class="edge-label" x="156" y="143">+write</text>
    <text class="edge-label" x="356" y="143">+roles</text>
    <text class="edge-label" x="556" y="143">+all</text>
    <g class="node node--muted"><rect x="1" y="15" width="240" height="60" rx="8" /><text x="121" y="40">labelled ClusterRoles</text><text x="121" y="60">(CRDs, add-ons)</text></g>
    <g class="node node--call"><rect x="291" y="15" width="180" height="60" rx="8" /><text x="381" y="40">aggregation</text><text x="381" y="60">controller</text></g>
    <g class="node node--proc"><rect x="521" y="15" width="218" height="60" rx="8" /><text x="630" y="40">view, edit, admin</text><text x="630" y="60">rules grow</text></g>
    <g class="node node--ok"><rect x="1" y="125" width="120" height="60" rx="8" /><text x="61" y="150">view</text><text x="61" y="170">read only</text></g>
    <g class="node node--proc"><rect x="191" y="125" width="130" height="60" rx="8" /><text x="256" y="150">edit</text><text x="256" y="170">secrets, pods</text></g>
    <g class="node node--call"><rect x="391" y="125" width="130" height="60" rx="8" /><text x="456" y="150">admin</text><text x="456" y="170">roles in ns</text></g>
    <g class="node node--call"><rect x="591" y="125" width="148" height="60" rx="8" /><text x="665" y="150">cluster-admin</text><text x="665" y="170">everything</text></g>
  </svg>
  <figcaption>Labels grow the built-in roles; the ladder ends in rights to everything</figcaption>
</figure>

> **Note:** aggregation makes a ClusterRole's label a privilege. Whoever can create ClusterRoles with `aggregate-to-edit` adds rules to every `edit` holder in the cluster (the escalation check still limits them to rules they hold themselves). Install CRDs and operators from sources you trust, and read the ClusterRoles they bring.

## System roles and groups

- **Component roles** such as `system:kube-scheduler`, `system:kube-controller-manager` and `system:node` give control-plane parts exactly what they need. The controllers each get their own `system:controller:*` role. Do not edit them: they are reset at API server start (annotation `rbac.authorization.kubernetes.io/autoupdate: "true"`).
- **Discovery roles** such as `system:basic-user` and `system:discovery` are bound to the group `system:authenticated`, so every logged-in identity may ask "what can I do" and list API groups. `system:public-info-viewer` is bound to `system:unauthenticated` for `/version` and health checks.
- **Groups to watch:** `system:authenticated`, `system:unauthenticated`, `system:serviceaccounts`. A binding of a strong role to one of them hands it to a huge population. Binding `cluster-admin` to `system:unauthenticated` or `system:authenticated` is a classic misconfiguration (anonymous access is covered in the Authentication section).

## system:masters is outside RBAC

The group `system:masters` is **hard-coded** in the API server's authorizer: members are allowed everything before RBAC is even consulted. No Role, no binding and no webhook can take that away, and deleting the `cluster-admin` binding does nothing for them. Any credential whose certificate carries `O=system:masters`, or any user mapped to that group, is an unrestricted root of the cluster that you cannot audit with RBAC tools.

| Practice | Why |
|---|---|
| Never put people in `system:masters`; give them `cluster-admin` through a binding to a named group | a binding can be reviewed, limited and revoked |
| Keep the one certificate that carries it (a bootstrap or "super-admin" kubeconfig) offline, for break-glass only | it cannot be revoked short of rotating the CA |
| Refuse CSRs that request `O=system:masters` | otherwise a CSR approver can mint it (see Dangerous permissions) |
| Search for it: configs, cloud IAM mappings, SSO group names | managed clusters sometimes map an admin role to it |

> **Note:** recent kubeadm versions stopped putting the default admin kubeconfig in `system:masters`: it uses a group bound to `cluster-admin` instead, and a separate `super-admin.conf` keeps the unrestricted identity. Check your distribution.

> **Key idea:** `view` hides Secrets, `edit` does not, `admin` grants roles in its namespace and `cluster-admin` everything; aggregation lets labels extend them; and `system:masters` bypasses RBAC completely, so nobody should live in it.
