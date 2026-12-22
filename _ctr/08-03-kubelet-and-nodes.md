---
title: "Kubelet & nodes"
order: 3
level: cluster
summary: "The kubelet's own API, how to lock it down, how nodes get an identity, and how the Node authorizer and NodeRestriction keep one stolen node from being the whole cluster."
topics: ["kubelet", "NodeRestriction", "Node authorizer", "node identity"]
takeaways:
  - "The kubelet serves its own API on 10250, and requests there skip the API server: no admission, no cluster audit entry."
  - "Lock it in the config file: `anonymous.enabled: false`, `authorization.mode: Webhook`, `readOnlyPort: 0`."
  - "Test with `curl -sk https://NODE_IP:10250/pods`: expect 401 or 403, never a Pod list."
  - "Each node has its own `system:node:NAME` certificate from TLS bootstrapping; keep bootstrap tokens short-lived."
  - "Node authorizer plus NodeRestriction limit a stolen kubelet to its own Pods, but root on a node still reads their Secrets."
---

## A second API on every node

The kubelet is the agent on each node. Besides watching the API server for Pods to run, it **serves its own HTTPS API** on port 10250. The API server uses it for `kubectl logs`, `exec` and `port-forward`. Anyone else who can call it and is accepted can do the same, **without the API server seeing the request**: no admission, no cluster audit entry.

| Path | What it does |
|---|---|
| `/pods` | list the Pods on this node, with their specs and environment |
| `/exec`, `/run`, `/attach` | run a command in a container |
| `/containerLogs`, `/logs` | read logs |
| `/metrics`, `/stats` | metrics |
| `/debug/pprof` | profiling data, if enabled |

Old kubelets accepted anonymous requests and authorized everything, so the first thing a scanner did was `GET /pods` and then `POST /run` on every node it found. The kubelet's read-only port, 10255, plain HTTP, answered `GET /pods` with no authentication at all. Current installers turn these off, but a hand-built or old cluster can still have them, so check.

## Lock the kubelet

Every kubelet decision happens in two steps, like the API server's: **authentication** (who) then **authorization** (may they). Set both in the kubelet configuration file. Flags such as `--anonymous-auth` still exist but are deprecated in favour of the file.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 154" role="img" aria-label="A request to the kubelet on port 10250 is first authenticated. An anonymous request is rejected with 401 when anonymous access is off. Then the kubelet authorizes the request by sending a SubjectAccessReview to the API server, which answers allow or deny. A denied request returns 403. An allowed request runs exec or logs.">
    <defs><marker id="kb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 40H159" marker-end="url(#kb-head)" />
    <path class="edge" d="M261 40H309" marker-end="url(#kb-head)" />
    <path class="edge" d="M481 40H529" marker-end="url(#kb-head)" />
    <path class="edge" d="M211 60V92" marker-end="url(#kb-head)" />
    <path class="edge" d="M396 60V92" marker-end="url(#kb-head)" />
    <text class="edge-label" x="396" y="146">asks the API server</text>
    <g class="node node--proc"><rect x="1" y="20" width="110" height="40" rx="8" /><text x="56" y="40">request</text></g>
    <g class="node node--ok"><rect x="161" y="20" width="100" height="40" rx="8" /><text x="211" y="40">authn</text></g>
    <g class="node node--ok"><rect x="311" y="20" width="170" height="40" rx="8" /><text x="396" y="40">authz webhook</text></g>
    <g class="node node--muted"><rect x="531" y="20" width="160" height="40" rx="8" /><text x="611" y="40">exec, logs</text></g>
    <g class="node node--call"><rect x="176" y="94" width="70" height="36" rx="8" /><text x="211" y="112">401</text></g>
    <g class="node node--call"><rect x="361" y="94" width="70" height="36" rx="8" /><text x="396" y="112">403</text></g>
  </svg>
  <figcaption>The kubelet delegates both checks: it trusts the API server's CA and asks it what each caller may do</figcaption>
</figure>

```
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
authentication:
  anonymous:
    enabled: false              # no anonymous requests
  webhook:
    enabled: true               # accept bearer tokens, checked by the API server
  x509:
    clientCAFile: /etc/kubernetes/pki/ca.crt   # the API server's client cert is checked against this CA
authorization:
  mode: Webhook                 # never AlwaysAllow
readOnlyPort: 0                 # no plain-HTTP port 10255
rotateCertificates: true        # renew this node's client certificate
serverTLSBootstrap: true        # get a CA-signed serving certificate
protectKernelDefaults: true     # fail if sysctls differ from the kubelet's expectations
```

| Setting | Effect | Safe default |
|---|---|---|
| `authentication.anonymous.enabled` | accept requests without credentials | `false` (kubeadm sets it) |
| `authorization.mode` | who decides | `Webhook`: the kubelet sends a SubjectAccessReview to the API server |
| `readOnlyPort` | the unauthenticated HTTP port | `0` (off) |
| `rotateCertificates` | renew the kubelet's client certificate before it expires | `true` |
| `serverTLSBootstrap` | request a serving certificate from the cluster CA instead of a self-signed one | `true`, then approve the serving CSRs |
| `protectKernelDefaults` | refuse to start when kernel sysctls are not what the kubelet needs | `true` where you control the node image |

The old standalone cAdvisor port (4194) is gone from current kubelets: metrics come from the kubelet's `/metrics/cadvisor` and `/stats` endpoints, behind the same authentication.

Test the result from a machine on the node network with an ordinary request, only against nodes you own:

```
curl -sk https://NODE_IP:10250/pods     # expect 401 or 403, never a list of Pods
curl -s  http://NODE_IP:10255/pods      # expect connection refused
```

| Reply | Meaning |
|---|---|
| `401 Unauthorized` | anonymous access is off |
| `403 Forbidden`, user `system:anonymous` | anonymous reaches the kubelet but Webhook authorization refuses it: acceptable, but turn anonymous off |
| a JSON list of Pods | open: anyone on the network can read and probably execute |

> **Note:** Webhook authorization means `nodes/proxy` and `nodes/log` are real permissions. A role that grants `nodes/proxy` can reach the kubelet API through the API server, and can be enough to run commands in Pods without any `pods/exec` right. Grant it to nobody casually; the Authorization section lists such permissions.

## Node identity

Each node has **its own identity**: a client certificate with the subject `system:node:NODE_NAME` and group `system:nodes`. That answers NIST's worry about shared key pairs.

New nodes get that certificate by **TLS bootstrapping**:

1. A join credential (kubeadm's bootstrap token, a short-lived secret in group `system:bootstrappers`) lets the new kubelet send a certificate signing request (CSR) and nothing else.
2. A controller approves the client CSR only if the request is for a `system:node:` name, according to RBAC.
3. The kubelet receives a certificate for its own name, and from then on uses it. With `rotateCertificates` it renews before expiry.

The weak points: a long-lived bootstrap token that stays in a script or image, and an approver that approves anything. kubeadm tokens expire after 24 hours by default; keep them that short. Serving certificates (for port 10250) are **not** auto-approved by the built-in approver, so with `serverTLSBootstrap` you review them or use an approver you trust; otherwise the kubelets fall back to self-signed certificates, which the API server cannot verify.

## Node authorizer and NodeRestriction

A node's credential must let the kubelet do its job, and nothing more. Two parts of the API server do that together:

- The **Node authorizer** (`--authorization-mode=Node,RBAC`) lets a `system:nodes` identity read only the Secrets, ConfigMaps, volumes and claims that **Pods bound to that node** reference, plus the few things a node needs to report status.
- The **NodeRestriction admission plugin** (`--enable-admission-plugins=NodeRestriction`) limits what it may write: only its own Node object and the Pods bound to it, no creating or editing other nodes' objects.

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 234" role="img" aria-label="The kubelet of node-a, in the centre, is allowed to change its own Node object, the Pods bound to node-a, and read the Secrets those Pods use, shown on the left. It is denied changing the Node object of other nodes, Pods of other nodes, and reading the Secrets of other Pods, shown on the right.">
    <defs><marker id="nr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="116" y="14">allowed</text>
    <text class="edge-label" x="645" y="14">denied</text>
    <path class="edge" d="M290 110C255 110 255 50 235 50" marker-end="url(#nr-head)" />
    <path class="edge" d="M290 120H235" marker-end="url(#nr-head)" />
    <path class="edge" d="M290 130C255 130 255 190 235 190" marker-end="url(#nr-head)" />
    <path class="edge" d="M472 110C507 110 507 50 527 50" marker-end="url(#nr-head)" />
    <path class="edge" d="M472 120H527" marker-end="url(#nr-head)" />
    <path class="edge" d="M472 130C507 130 507 190 527 190" marker-end="url(#nr-head)" />
    <g class="node node--ok"><rect x="1" y="30" width="230" height="40" rx="8" /><text x="116" y="50">own Node object</text></g>
    <g class="node node--ok"><rect x="1" y="100" width="230" height="40" rx="8" /><text x="116" y="120">Pods bound here</text></g>
    <g class="node node--ok"><rect x="1" y="170" width="230" height="40" rx="8" /><text x="116" y="190">Secrets they use</text></g>
    <g class="node node--proc"><rect x="291" y="100" width="180" height="40" rx="8" /><text x="381" y="120">kubelet node-a</text></g>
    <g class="node node--call"><rect x="531" y="30" width="230" height="40" rx="8" /><text x="646" y="50">other Node objects</text></g>
    <g class="node node--call"><rect x="531" y="100" width="230" height="40" rx="8" /><text x="646" y="120">Pods of other nodes</text></g>
    <g class="node node--call"><rect x="531" y="170" width="230" height="40" rx="8" /><text x="646" y="190">Secrets of other Pods</text></g>
  </svg>
  <figcaption>A kubelet sees its own slice of the cluster, so stealing one node's credential does not read every Secret</figcaption>
</figure>

NodeRestriction also stops a kubelet setting or changing labels in the `node-restriction.kubernetes.io/` prefix and certain `kubernetes.io/` labels on its Node. That prefix is how you build a **trusted label** for scheduling: a compromised node cannot relabel itself as `node-restriction.kubernetes.io/tier=prod` to attract sensitive Pods. Use such labels for the workload-sensitivity separation in the Network & multitenancy section (NIST 3.3.4).

NodeRestriction is **not** on by default in the API server, although kubeadm and managed services enable it. Check the flag. The Node authorizer in `--authorization-mode` is the same: without `Node` in the list, you would have to give every kubelet broad RBAC rights to make it work, which is far more than it needs.

What you still cannot prevent: a root attacker on a node can read the **service-account tokens and Secrets of every Pod running there**. Spread sensitive Pods across nodes, separate node pools by sensitivity (see [Container hosts]({{ site.baseurl }}{% link _ctr/06-01-container-hosts.md %}) for the segregation idea), and treat a node compromise as an incident.

## When a node is compromised

NIST asks that a bad node can be isolated and removed without harming the cluster. A runbook:

1. `kubectl cordon NODE` so nothing new is scheduled there.
2. Collect evidence (disk, memory, logs) before the machine is destroyed.
3. Rotate Secrets that Pods on that node could read; they are known to the attacker.
4. `kubectl delete node NODE`, and make sure its client certificate cannot be reused: delete its CSR and remove it from the load balancers and the cloud's instance list.
5. Replace the machine from a clean image; do not repair it in place.

The Incident response module of Part I ([Incident response]({{ site.baseurl }}{% link _ctr/06-05-incident-response.md %})) has the container-level steps.

> **Key idea:** The kubelet is a second API that bypasses the first, so turn off anonymous and read-only access and let Webhook authorization decide. Give each node its own short-lived identity, and use the Node authorizer with NodeRestriction so a stolen node sees only its own Pods.
