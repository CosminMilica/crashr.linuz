---
title: "Checklists"
order: 8
level: pod-security
summary: "The security checklists for cluster operators and for application developers, condensed: what to check on the cluster, which admission controllers to turn on, and what every workload manifest should carry."
topics: ["security checklist", "admission controllers", "ServiceAccount", "image digests"]
takeaways:
  - "A checklist finds gaps, not a posture: order is not priority, so decide each item for your own cluster."
  - "Operators cover identity, default-deny networking, an enforced Pod Security level, encrypted Secrets and node separation."
  - "Admission plugins `NodeRestriction` and `DenyServiceExternalIPs` are recommended but off by default."
  - "Developers use a ServiceAccount per workload, `runAsNonRoot`, no escalation, a read-only root filesystem and `drop: [\"ALL\"]`."
  - "Use image digests, not tags, so the image cannot change under the same name."
---

## How to use a checklist

A checklist is a start, not a security posture. Order does not mean priority, and some items will be too strict or too loose for you. Use it to find gaps, then decide item by item. Two lists matter: one for people who run the cluster, one for developers who deploy into a namespace.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="The path of a workload from a developer to a running container, with a control at each step. Authentication and RBAC decide who may create it, admission checks the pod spec and quotas, the scheduler places it on the right nodes, the runtime applies kernel layers, and network policy limits its traffic.">
    <defs><marker id="chk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M124 55H148" marker-end="url(#chk-head)" />
    <path class="edge" d="M264 55H288" marker-end="url(#chk-head)" />
    <path class="edge" d="M404 55H428" marker-end="url(#chk-head)" />
    <path class="edge" d="M544 55H568" marker-end="url(#chk-head)" />
    <g class="node node--call"><rect x="10" y="25" width="112" height="60" rx="8" /><text x="66" y="47">who?</text><text x="66" y="69">RBAC</text></g>
    <g class="node node--call"><rect x="150" y="25" width="112" height="60" rx="8" /><text x="206" y="47">what?</text><text x="206" y="69">admission</text></g>
    <g class="node node--proc"><rect x="290" y="25" width="112" height="60" rx="8" /><text x="346" y="47">where?</text><text x="346" y="69">placement</text></g>
    <g class="node node--proc"><rect x="430" y="25" width="112" height="60" rx="8" /><text x="486" y="47">how?</text><text x="486" y="69">runtime</text></g>
    <g class="node node--ok"><rect x="570" y="25" width="112" height="60" rx="8" /><text x="626" y="47">talks to?</text><text x="626" y="69">network</text></g>
    <text class="edge-label" x="350" y="130">a gap in one step has to be caught by the next</text>
  </svg>
  <figcaption>The checklist items map onto the stages a workload passes: each one is a control that the next stage relies on</figcaption>
</figure>

## For cluster operators

| Area | Check |
|---|---|
| Identity | `system:masters` is not used after bootstrap, except as break-glass; kube-controller-manager runs with `--use-service-account-credentials`; the root CA is protected; certificates expire within 3 years; access is reviewed at least every 24 months |
| Network | the CNI enforces network policy; every namespace has default-deny ingress and egress; API server, kubelet API and etcd are not on the public internet; pods cannot reach the cloud metadata address (169.254.169.254) unless they need it; `LoadBalancer` and `externalIPs` use is restricted |
| Pod security | only those who must can create, update, patch or delete workloads; every namespace has an enforced Pod Security level; memory limits are set (equal to the request: a limit above it can expose the node to out-of-memory trouble); seccomp, AppArmor or SELinux are on where the node supports them |
| Placement | pods of different sensitivity run on different nodes, or in sandboxed runtimes |
| Secrets | confidential data is in Secrets, not ConfigMaps; Secrets are encrypted at rest; tokens are mounted only where needed; tokens are bound and time-limited |
| Images | minimal images, non-root users, digests or verified signatures, regular scanning |
| Logs | audit logs, if on, are readable only by those who need them |

Creating a pod is itself a powerful right. RBAC can allow or deny `create` on pods but cannot judge what the pod asks for, so without admission checks anyone who can create pods can reach the nodes. That is why "who may create workloads" and "which level is enforced" appear together.

The kubelet's own API deserves a line: with no configuration file its defaults are too permissive, so give it a config file that turns off anonymous access and requires authorization.

## Admission controllers worth knowing

Admission plugins are part of the API server. The checklist sorts security-relevant ones into groups:

| Group | Plugins | Note |
|---|---|---|
| On by default, leave them | `PodSecurity`, `ResourceQuota`, `LimitRanger`, the certificate plugins (`CertificateApproval`, `CertificateSigning`, `CertificateSubjectRestriction`), `MutatingAdmissionWebhook`, `ValidatingAdmissionWebhook` | the certificate ones stop users approving or signing what they should not, and requests for the `system:masters` group |
| Recommended, off by default | `DenyServiceExternalIPs`, `NodeRestriction` | the first blocks new use of `externalIPs` (a man-in-the-middle risk); the second limits a kubelet to its own node and its own pods |
| For some uses, off by default | `AlwaysPullImages`, `ImagePolicyWebhook` | the first makes every pod prove it may pull its image; the second lets a webhook judge images |

Admission plugins and webhooks extend the API server, so a badly secured one is a risk of its own.

## For developers

You may not control the cluster, so each item is also protection if the namespace turns out to be less strict than you hoped.

| Layer | Do |
|---|---|
| Design | follow the usual secure-design principles; set requests and limits so the pod gets a sensible QoS class; memory limit equal to the request; a CPU limit only where throttling is acceptable |
| ServiceAccount | one per workload, not `default`; `automountServiceAccountToken: false` unless the pod calls the Kubernetes API |
| Pod level | `runAsNonRoot: true`; a specific non-root `runAsUser` and `runAsGroup`; optional `fsGroup` for volumes; deploy into a namespace that enforces a Pod Security level |
| Container level | `allowPrivilegeEscalation: false`; `readOnlyRootFilesystem: true`; `privileged: false`; drop `ALL` capabilities and add back only what is needed |
| RBAC | create, patch, update and delete only when needed; never allow creating or changing Roles (privilege escalation); remove bindings to `system:unauthenticated` |
| Images | digests, not tags; non-root `USER` in the image; no shell or tools in production images (use an ephemeral debug container) |

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: web
  namespace: shop
automountServiceAccountToken: false
---
apiVersion: v1
kind: Pod
metadata:
  name: web
  namespace: shop
spec:
  serviceAccountName: web
  securityContext:
    runAsNonRoot: true
    runAsUser: 10001
    runAsGroup: 10001
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: web
      image: nginxinc/nginx-unprivileged:1.29
      resources:
        requests:
          cpu: 100m
          memory: 128Mi
        limits:
          memory: 128Mi
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      volumeMounts:
        - name: tmp
          mountPath: /tmp
  volumes:
    - name: tmp
      emptyDir: {}
```

The ServiceAccount's setting is the default for every pod that uses it, and a pod can still override it. The example uses a tag to stay readable; in a real deployment replace it with the digest your registry reports, so the image cannot change under the same name.

> **Key idea:** Security checklists mirror the path of a workload: who may create it, what the spec may contain, where it runs, which kernel layers confine it and what it may talk to. Operators enforce the cluster half (Pod Security level, default-deny, admission plugins), developers carry the workload half in every manifest.
