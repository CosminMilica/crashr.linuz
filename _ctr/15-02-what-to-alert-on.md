---
title: "What to alert on"
order: 2
level: k8s-ops
summary: "Reading an audit event, and the short list of API activity that deserves an alert: exec, new bindings, privileged pods, secret reads, anonymous access."
topics: ["audit events", "alerting", "exec", "ClusterRoleBinding"]
takeaways:
  - "Alerting on every event is hopeless; pick the few actions that are rare in normal operation and valuable to an attacker."
  - "Alert on exec, new role bindings, privileged Pods, odd Secret reads, anonymous access, token minting and edits to the guards."
  - "Match exec on the subresource, not the verb, since WebSocket clients send `get` instead of `create`."
  - "Allow-list machines and alert on people: a human reading Secrets at 03:00 is the finding."
  - "Add user, namespace, Pod and source IP to each alert so on-call can triage it in a minute."
---

## Anatomy of an event

An audit log is JSON lines, one event each. A handful of fields carry most of the story:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>user.username</code><small>who</small></span>
    <span class="part part--2"><code>verb</code><small>what action</small></span>
    <span class="part part--3"><code>objectRef</code><small>resource, subresource, namespace, name</small></span>
    <span class="part part--4"><code>sourceIPs</code><small>from where</small></span>
    <span class="part part--plain"><code>responseStatus.code</code><small>result</small></span>
  </div>
  <figcaption>Who did what to which object from where, and did it work</figcaption>
</figure>

| Field | Use |
|---|---|
| `user.username`, `user.groups` | the identity after authentication; `system:serviceaccount:NS:NAME` for a workload, `system:node:NAME` for a kubelet, `system:anonymous` for no credentials |
| `impersonatedUser` | set when someone used `--as`: the real caller is still in `user` |
| `objectRef` | `resource`, `subresource`, `namespace`, `name`; `exec` is resource `pods`, subresource `exec` |
| `requestURI` | the full path and query, including `command=` for an exec |
| `userAgent` | `kubectl/...`, a controller, or `curl` where it should not be |
| `annotations` | include the authorization decision (`authorization.k8s.io/decision`: `allow` or `forbid`) and the reason |

Without a SIEM you can still ask questions of a file with `jq`:

```
jq -c 'select(.objectRef.subresource=="exec") | {t:.requestReceivedTimestamp, u:.user.username, ns:.objectRef.namespace, pod:.objectRef.name, ip:.sourceIPs[0], uri:.requestURI}' audit.log
```

## The short list

Alerting on every event is hopeless: a busy cluster produces millions. Pick the few that are rare in normal operation and valuable to an attacker.

| Signal | How to match it | Why it matters |
|---|---|---|
| **Exec, attach or port-forward into a Pod** | subresource `exec`, `attach` or `portforward` | the standard hands-on step after a foothold; in production it should be rare, by named people, with a ticket |
| **New or changed RoleBinding or ClusterRoleBinding** | resource `rolebindings` or `clusterrolebindings`, verbs `create`, `update`, `patch` | persistence and privilege escalation; extra weight when the role is `cluster-admin` or the subject is a service account or `system:authenticated` |
| **Privileged or host-level Pod created** | create or update of `pods` (and workloads) whose spec has `privileged: true`, `hostPID`, `hostNetwork`, a `hostPath` mount, or added capabilities; needs `Request` level | the usual route to the node |
| **Secret reads by unusual identities** | resource `secrets`, verbs `get`, `list`, `watch`, user not in an allow-list of controllers and known workloads | a `list` of Secrets is a whole-namespace credential dump |
| **Anonymous or forbidden storms** | `system:anonymous`, or many `403` results from one identity or IP | scanning, probing, a stolen token being tried |
| **Token creation** | `serviceaccounts/token` create by a human, `TokenRequest` for powerful accounts | minting a credential that outlives the session |
| **Debug pods on nodes** | ephemeral containers (`pods/ephemeralcontainers`), `kubectl debug node` Pods with host mounts | legitimate for operators, also a neat way to read a node's disk |
| **Changes to the guards themselves** | writes to admission webhooks, `ValidatingAdmissionPolicy`, Pod Security namespace labels, NetworkPolicies, the audit policy | an attacker turns off the alarm before acting |
| **Control plane access from odd places** | source IPs outside your VPN, CI or office ranges | stolen kubeconfig; see the Authentication section |

> **Note:** do not match exec on the verb alone. The classic client sends exec as `create`, but clients that use WebSockets send a `get`. Match the **subresource**. Check your own audit log once, by running an exec and looking at the event, rather than trusting a rule from the internet.

> **Note:** anonymous requests are not all alarming. Health checks may legitimately reach `/healthz`, `/livez` and `/readyz` unauthenticated. Alert on anonymous requests that are *allowed* for anything else (see the Cluster and Authorization sections for how that happens), and on bursts of denied ones.

### Baselines make rules usable

The base-rate problem from [Intrusion detection]({{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}) applies in full. An exec alert that fires for every deploy engineer never gets read. Three habits help:

- **Allow-lists for machines, alerts for people.** Controllers read Secrets all day; a human identity doing it at 03:00 is the finding.
- **Route by owner.** The platform team gets node, RBAC and control-plane alerts; application teams get alerts for their namespace.
- **Add context.** An alert that carries user, namespace, Pod, source IP and a link to the full event is something an on-call person can triage in a minute.

An alert is also a trigger for the procedure in [Incident response]({{ site.baseurl }}{% link _ctr/06-05-incident-response.md %}): decide beforehand who owns each alert and what the first step is.

> **Key idea:** alert on the rare actions an attacker needs (exec, new role bindings, privileged Pods, Secret reads by odd identities, anonymous access, tampering with the guards), match on subresources not verbs, and tune each rule against a baseline so it still gets read.
