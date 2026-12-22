---
title: "Audit logging"
order: 1
level: k8s-ops
summary: "The Kubernetes API server can record every request: who did what, to which object, from where. Policy levels, stages, backends, and what must never be logged in full."
topics: ["audit policy", "RequestResponse", "webhook backend", "managed audit logs"]
takeaways:
  - "The API audit log records who, what, when, from where and with what result, but nothing inside a container."
  - "`ResponseComplete` is the stage you want, and `omitStages: [\"RequestReceived\"]` drops the duplicate."
  - "The first matching policy rule wins, so put specific rules above general ones and end with a catch-all."
  - "Log Secrets and tokens at `Metadata` only, or the audit log becomes a second copy of every credential."
  - "Ship the log off the control plane, and on EKS, GKE or AKS check it is actually turned on, kept and protected."
---

## The API is the one door

Almost everything that matters in a cluster passes through the API server: creating a Pod, reading a Secret, changing a role, opening a shell in a container. That makes its **audit log** the best single record of what happened. It answers *who* (user, groups, service account, impersonated user), *what* (verb and object), *when*, *from where* (source IP, user agent) and *with what result* (status code, and whether RBAC allowed it).

What it does not hold: anything inside a container (that is the job of the runtime tools in the next modules), and what a person typed after `exec` opened a shell. Part I's [Auditing & detection]({{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}) covers the host and container side; this module is the cluster side.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 170" role="img" aria-label="An API request passes authentication, authorization and admission in the API server. At each of four stages, RequestReceived, ResponseStarted, ResponseComplete and Panic, the audit policy decides the level: None, Metadata, Request or RequestResponse. Events go to a log file backend or a webhook backend, and from there off the control-plane node to a SIEM or log store.">
    <defs><marker id="al-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="35" width="110" height="44" rx="8" /><text x="56" y="57">request</text></g>
    <g class="node node--proc"><rect x="151" y="35" width="190" height="44" rx="8" /><text x="246" y="57">kube-apiserver</text></g>
    <g class="node node--call"><rect x="381" y="35" width="150" height="44" rx="8" /><text x="456" y="57">audit policy</text></g>
    <g class="node node--muted"><rect x="581" y="5" width="178" height="40" rx="8" /><text x="670" y="25">log file</text></g>
    <g class="node node--muted"><rect x="581" y="69" width="178" height="40" rx="8" /><text x="670" y="89">webhook</text></g>
    <g class="node node--ok"><rect x="381" y="125" width="378" height="38" rx="8" /><text x="570" y="144">off the node: SIEM or log store</text></g>
    <path class="edge" d="M111 57H151" marker-end="url(#al-head)" />
    <path class="edge" d="M341 57H381" marker-end="url(#al-head)" />
    <path class="edge" d="M531 51L581 28" marker-end="url(#al-head)" />
    <path class="edge" d="M531 63L581 87" marker-end="url(#al-head)" />
    <text class="edge-label" x="246" y="26">per stage</text>
    <text class="edge-label" x="456" y="26">level</text>
  </svg>
  <figcaption>Each request produces events at defined stages; the policy decides how much of each is kept</figcaption>
</figure>

## Stages and levels

A request is audited at up to four **stages**:

| Stage | When |
|---|---|
| `RequestReceived` | as soon as the handler gets it, before any work |
| `ResponseStarted` | headers sent, body not yet: only for long-running requests such as `watch` |
| `ResponseComplete` | the response is finished: this is the one you want |
| `Panic` | the server crashed while handling it |

Most policies drop `RequestReceived` with `omitStages`: it duplicates `ResponseComplete` and has no result.

The **level** says how much of an event is stored:

| Level | Stored |
|---|---|
| `None` | nothing |
| `Metadata` | user, verb, object, time, source IP, status code; no request or response body |
| `Request` | metadata plus the request body (what the client sent); not for non-resource URLs |
| `RequestResponse` | metadata plus both bodies |

## Writing the policy

The policy is a list of rules. **The first rule that matches a request wins**, so put the specific rules above the general ones and end with a catch-all. Without a rule, nothing is logged. Rules match on users, user groups, verbs, namespaces, resources (API group plus name) and non-resource URLs.

```yaml
apiVersion: audit.k8s.io/v1
kind: Policy
omitStages: ["RequestReceived"]
rules:
# noise: health checks and kube-proxy watches
- level: None
  nonResourceURLs: ["/healthz*", "/livez*", "/readyz*", "/version"]
- level: None
  users: ["system:kube-proxy"]
  verbs: ["watch"]
# secrets and tokens: who touched them, never the content
- level: Metadata
  resources:
  - group: ""
    resources: ["secrets", "configmaps", "serviceaccounts/token"]
  - group: "authentication.k8s.io"
    resources: ["tokenreviews"]
# access control changes: keep everything
- level: RequestResponse
  resources:
  - group: "rbac.authorization.k8s.io"
# exec, attach, port-forward: the URL already holds the command
- level: Metadata
  resources:
  - group: ""
    resources: ["pods/exec", "pods/attach", "pods/portforward"]
# every other change: keep what was asked
- level: Request
  verbs: ["create", "update", "patch", "delete", "deletecollection"]
# everything else: who and what
- level: Metadata
```

Start the API server with `--audit-policy-file` and a backend. Treat the policy as security configuration: review changes to it and keep it in version control.

> **Note:** **Never log Secrets at `Request` or `RequestResponse`.** The body of a Secret is its content, base64-encoded (not encrypted), and the audit log would become a second, less protected copy of every credential, including the ones read by `list`. The rule for Secrets must come **before** any wider rule, because the first match wins. The same goes for `serviceaccounts/token` and `tokenreviews`. Pods and Jobs deserve care too: environment variables written straight into a Pod spec are plaintext in a `Request` body.

Why `Metadata` is enough for exec: the command is a query parameter of the request URI (`command=sh&command=-c...`), and the audit event keeps `requestURI`. You learn who ran what in which Pod. You do not learn what happened inside, and you cannot see a shell session's keystrokes.

## Backends

| Backend | How | Notes |
|---|---|---|
| **log** | `--audit-log-path`, with `--audit-log-maxage`, `--audit-log-maxbackup`, `--audit-log-maxsize` | JSON lines on the control-plane node; simple; an attacker with node root can edit it, so ship it off |
| **webhook** | `--audit-webhook-config-file`, a kubeconfig-style file naming a receiver | batched by default; the receiver can be a log forwarder, Falco or a SIEM; size the buffer or events drop under load |

Both can run together. On a self-managed cluster the API server is often a static Pod, so the policy and log directory must be mounted into it: a policy file that is not mounted means the API server fails to start, or logs nothing.

Rule of thumb for volume: `Metadata` on everything is affordable; `RequestResponse` on `list pods` in a big cluster is not. Spend bodies where they pay: RBAC, admission webhooks, CRDs of the security tooling, namespaces and nodes.

## Managed clusters

On EKS, GKE or AKS you do not run the API server and usually cannot set its policy. The provider decides what is recorded and you choose where it goes:

| Provider | What you turn on |
|---|---|
| Amazon EKS | control plane logging, log type `audit` (and `authenticator`), sent to CloudWatch Logs |
| Google GKE | Cloud Audit Logs: Admin Activity is always on; Data Access logs for the Kubernetes API need enabling |
| Azure AKS | diagnostic settings, categories such as `kube-audit-admin` (changes only) or `kube-audit` (everything), to Log Analytics or storage |

Check that it is enabled, how long it is kept, and who can read or delete it. Logging that no one ever turned on is the most common finding.

> **Note:** audit logs hold names, IPs and sometimes sensitive bodies. Give read access on a need-to-know basis, make the store append-only or write-once where you can, and set retention to cover how long an intrusion can go unnoticed, not the default.

> **Key idea:** turn the API server's audit log on, record Secrets and tokens at `Metadata` only, keep bodies for RBAC and other changes, and send the stream off the control plane to a place an attacker cannot edit.
