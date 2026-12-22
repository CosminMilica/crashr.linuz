---
title: "Risky permissions"
order: 6
level: access-control
summary: "Least privilege in practice and the permissions that quietly equal more than they say: reading and listing Secrets, creating workloads, nodes/proxy, escalate, bind, impersonate and more."
topics: ["least privilege", "escalate", "bind", "nodes/proxy"]
takeaways:
  - "`list` on Secrets returns the data, so it is as strong as `get`; `create` on Pods lets you mount any Secret there."
  - "`get` on `nodes/proxy` reaches the kubelet API, with `exec` in every Pod on the node and no API server audit."
  - "`escalate`, `bind` and `impersonate` switch off RBAC's guard against granting more than you hold, so treat them as admin."
  - "Avoid wildcards, never use `system:masters`, and prefer a `RoleBinding` over a `ClusterRoleBinding` when one namespace is enough."
  - "Anyone who may create Pods in a namespace effectively holds all its service accounts and Secrets."
---

## Small rights, big reach

A rule reads innocently: `list` on Secrets, `create` on Pods, `get` on `nodes/proxy`. Each of them gives more than the words say. RBAC cannot see that: it only matches names. Knowing the handful of rights that open other rights is most of RBAC design.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 208" role="img" aria-label="Four permissions that look limited and what each one leads to. Listing Secrets leads to reading every token and password in the namespace. Creating Pods leads to running as any service account in the namespace and mounting its Secrets. Getting nodes proxy leads to running commands in any Pod on the node. The escalate, bind and impersonate verbs lead to cluster-admin.">
    <defs><marker id="acc6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M271 28H321" marker-end="url(#acc6-head)" />
    <path class="edge" d="M271 78H321" marker-end="url(#acc6-head)" />
    <path class="edge" d="M271 128H321" marker-end="url(#acc6-head)" />
    <path class="edge" d="M271 178H321" marker-end="url(#acc6-head)" />
    <g class="node node--proc"><rect x="1" y="8" width="270" height="40" rx="8" /><text x="136" y="28">list or watch Secrets</text></g>
    <g class="node node--proc"><rect x="1" y="58" width="270" height="40" rx="8" /><text x="136" y="78">create Pods</text></g>
    <g class="node node--proc"><rect x="1" y="108" width="270" height="40" rx="8" /><text x="136" y="128">get nodes/proxy</text></g>
    <g class="node node--proc"><rect x="1" y="158" width="270" height="40" rx="8" /><text x="136" y="178">escalate, bind, impersonate</text></g>
    <g class="node node--call"><rect x="321" y="8" width="378" height="40" rx="8" /><text x="510" y="28">read every token and password</text></g>
    <g class="node node--call"><rect x="321" y="58" width="378" height="40" rx="8" /><text x="510" y="78">any service account, any Secret</text></g>
    <g class="node node--call"><rect x="321" y="108" width="378" height="40" rx="8" /><text x="510" y="128">run commands in any Pod on the node</text></g>
    <g class="node node--call"><rect x="321" y="158" width="378" height="40" rx="8" /><text x="510" y="178">become cluster-admin</text></g>
  </svg>
  <figcaption>What looks small and what it really grants</figcaption>
</figure>

## The permissions to watch

| Permission | What it gives in practice |
|---|---|
| `get`, `list` or `watch` on Secrets | the contents of every Secret. A `list` response contains the data, so `list` is as strong as `get` |
| `create` on Pods or on anything that makes Pods (Deployments, Jobs, ...) | in that namespace: mount any Secret, ConfigMap or volume, and run as any service account there. A privileged Pod can reach the node |
| `create` on PersistentVolumes | `hostPath` volumes, so a Pod gets the node's filesystem |
| `get` on `nodes/proxy` | the kubelet API: logs, `exec` and attach in every Pod on that node, not logged by the API server's audit. A `get` is enough because those calls arrive as WebSocket `GET` requests |
| `escalate` on roles | edit a role to hold more than you do |
| `bind` on roles | bind a role whose rights you do not have |
| `impersonate` | act as any user, group or service account you may impersonate |
| `create` on `certificatesigningrequests` and `update` on their `approval` for the client signer | mint a client certificate for any name, including system components |
| `create` on `serviceaccounts/token` | a token for any service account in reach |
| edit on webhook configurations | read every admitted object and, if mutating, change it |
| `patch` on Namespaces | change namespace labels, which can loosen Pod Security admission or NetworkPolicy selection |

Normally RBAC refuses to let you create a role with more rights than you hold. `escalate` and `bind` are the two switches that disable that guard, so treat them as admin rights. The security course has the walk-throughs in [dangerous permissions]({{ site.baseurl }}{% link _ctr/10-04-dangerous-permissions.md %}) and [escalation paths]({{ site.baseurl }}{% link _ctr/10-05-escalation-paths.md %}).

For the kubelet, finer permissions on subresources of `nodes` exist (for example metrics or stats instead of the catch-all proxy). Give a monitoring tool those and not `nodes/proxy`.

## Habits that keep RBAC small

| Habit | Why |
|---|---|
| Use a `RoleBinding`, not a `ClusterRoleBinding`, whenever one namespace is enough | the damage stays inside that namespace |
| No wildcards on resources or verbs | a wildcard also covers kinds that do not exist yet |
| Do not use `cluster-admin` for daily work; use a normal account that may impersonate a stronger one when needed | one mistyped command cannot delete the cluster |
| Never put anyone in `system:masters` | that group skips RBAC and webhooks and cannot be revoked by removing bindings |
| Remove bindings for `system:unauthenticated` where you can | they open the API to anyone who can reach it |
| Keep powerful service accounts away from untrusted Pods: separate nodes, taints, tolerations or affinity | one escape then does not hand over the token |
| Do not auto-mount tokens where not needed | see the Service accounts module |
| Review all bindings from time to time | stale users and accounts keep rights |
| Cap object counts with a ResourceQuota | anyone who can create objects can fill etcd |

> **Note:** A namespace is a weak boundary for workload creation. Anyone who may create Pods in a namespace effectively holds every service account and Secret in it, so put things of different trust in different namespaces, not just under different names.

> **Key idea:** Read RBAC rules by what the right opens, not by its name: reading Secrets, creating Pods, `nodes/proxy`, `escalate`, `bind` and `impersonate` each reach past their namespace. Grant them rarely, narrowly and never to untrusted code.
