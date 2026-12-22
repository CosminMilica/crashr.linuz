---
title: "Auditing RBAC"
order: 6
level: authz
summary: "Ask the API what an identity can do with kubectl auth can-i, find who can do a dangerous thing with who-can tools, and keep RBAC small: dedicated service accounts, no token mounts, no standing admin."
topics: ["kubectl auth can-i", "rbac-tool", "least privilege", "audit"]
takeaways:
  - "Ask the authorizer, not the YAML: `kubectl auth can-i --list` and `--as` give the exact answer the API server will decide."
  - "Test RBAC in CI: assert the web service account cannot `list secrets` but can `get pods`."
  - "`kubectl who-can`, `rbac-tool` and `rakkess` answer the reverse question: who can do this dangerous thing?"
  - "Give each workload its own service account, set `automountServiceAccountToken: false`, and bind to groups."
  - "Keep RBAC in Git with no standing `cluster-admin`, and alert on RBAC edits, impersonation and `pods/exec`."
---

## Ask the API server

Do not read YAML to find out what an identity can do: ask the authorizer. These are for you to run on a cluster you are allowed to test (this course ran none of them):

```
$ kubectl auth can-i create pods -n shop                  # me
$ kubectl auth can-i --list -n shop                       # everything I may do here
$ kubectl auth can-i list secrets -n shop \
      --as=system:serviceaccount:shop:web                 # a service account
$ kubectl auth can-i get nodes/proxy --as=alice --as-group=team-shop-devs
$ kubectl auth whoami                                     # which identity am I?
```

`--as` needs the `impersonate` permission, so only admins can test others; the answer is exactly what the API server will decide. Use it as a test in CI: after rendering RBAC, assert that the web service account **cannot** `list secrets` and **can** `get pods`. `kubectl auth reconcile -f rbac.yaml` applies RBAC manifests and also removes subjects and rules no longer in the file, which `apply` does not.

## Reverse the question: who can?

`can-i` goes from identity to rights. For review you need the opposite: who can read secrets, exec into pods or bind roles? Open-source tools build that index from the RBAC objects:

| Tool | What it gives you |
|---|---|
| `kubectl who-can` (Aqua) | "who can `delete pods` in `shop`": subjects, from bindings |
| `rakkess` | a matrix of verbs by resource for one subject; also `rakkess resource secrets` to list subjects |
| `rbac-tool` (Alcide) | `who-can`, `policy-rules` for a subject, `visualize` as a graph |
| `rbac-lookup` (Fairwinds) | roles bound to a user, group or service account |
| `KubiScan` (CyberArk), `rbac-police` (Palo Alto) | find risky roles and subjects, such as those that reach the dangerous list in this section |
| `audit2rbac` | reads the audit log and generates the minimal Role for what an identity actually did |
| Kubescape, kube-bench | check RBAC and API server flags against frameworks and the CIS benchmark |
| `rbac-manager` (Fairwinds) | an operator that declares bindings in one resource, removing hand-edited sprawl |

Treat these as helpers: none sees permissions granted by an authorization **webhook**, and a high score on a scanner is a prompt to look, not a verdict.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 144" role="img" aria-label="A review loop in five steps: list who holds which rights, flag the dangerous permissions, tighten roles, test with can-i in CI, and watch the audit log. The loop returns to the start.">
    <defs><marker id="az6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 45H161" marker-end="url(#az6-head)" />
    <path class="edge" d="M291 45H321" marker-end="url(#az6-head)" />
    <path class="edge" d="M451 45H481" marker-end="url(#az6-head)" />
    <path class="edge" d="M611 45H641" marker-end="url(#az6-head)" />
    <path class="edge" d="M701 80V118H66V80" marker-end="url(#az6-head)" />
    <text class="edge-label" x="383" y="104">repeat on every change and every quarter</text>
    <g class="node node--proc"><rect x="1" y="15" width="130" height="65" rx="8" /><text x="66" y="42">dump who</text><text x="66" y="62">has what</text></g>
    <g class="node node--call"><rect x="161" y="15" width="130" height="65" rx="8" /><text x="226" y="42">flag risky</text><text x="226" y="62">rules</text></g>
    <g class="node node--proc"><rect x="321" y="15" width="130" height="65" rx="8" /><text x="386" y="42">tighten</text><text x="386" y="62">the roles</text></g>
    <g class="node node--ok"><rect x="481" y="15" width="130" height="65" rx="8" /><text x="546" y="42">test with</text><text x="546" y="62">can-i in CI</text></g>
    <g class="node node--muted"><rect x="641" y="15" width="118" height="65" rx="8" /><text x="700" y="42">watch the</text><text x="700" y="62">audit log</text></g>
  </svg>
  <figcaption>RBAC drifts: review it as a loop, not once</figcaption>
</figure>

## Keep it small

| Practice | Detail |
|---|---|
| One service account per workload | Never run apps as `default`. A compromised pod gets its account's rights, so make them match the app (see the Authentication section for how the token is issued) |
| Do not mount tokens you do not use | `automountServiceAccountToken: false` on the ServiceAccount or in the pod spec; most web apps never call the API |
| Bind to groups, not to people | Groups come from your identity provider through OIDC, so leavers lose access when the directory removes them. Avoid `User` subjects in bindings |
| No standing `cluster-admin` | Use a break-glass group with short-lived, approved, logged access. Day-to-day work uses namespaced roles |
| Prefer Role + RoleBinding | A ClusterRoleBinding is cluster-wide by definition |
| Avoid wildcards | `*` also matches resources added later by CRDs |
| Review aggregated and operator roles | Helm charts and operators often ship broad ClusterRoles; read them before install |
| Keep policy as code | RBAC in Git, applied by CI or GitOps, reviewed like any change; drift shows as a diff |
| Back it with admission | RBAC allows or refuses an action; admission (the Pod security section) judges what the object contains |
| Log and alert | API audit on, with events for RBAC edits, impersonation, `pods/exec` and `secrets` reads (the Detection & operations section) |

> **Note:** on managed Kubernetes the cloud's IAM often decides who becomes `system:masters` or `cluster-admin`. Audit that mapping too: RBAC tools cannot see it. The shared-responsibility split is in the Securing the cluster section.

> **Key idea:** ask the API server (`can-i`, `--list`, `--as`) what an identity can do, use who-can tools to answer who can do something dangerous, and keep RBAC small, in Git and tested, with no standing cluster-admin.
