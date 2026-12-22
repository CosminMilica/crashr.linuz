---
title: "API server"
order: 2
level: cluster
summary: "The path of a request through the API server, the flags and settings that keep it closed, anonymous access, private endpoints and the files on a control-plane node."
topics: ["API server", "anonymous auth", "private endpoint", "control plane files"]
takeaways:
  - "Every request passes TLS, authentication, authorization and admission; each step can refuse."
  - "Use `--authorization-mode=Node,RBAC`, `--anonymous-auth=false` where unused, `--profiling=false` and TLS 1.2 or higher."
  - "Anonymous requests are `system:anonymous` and harmless by default; list every binding to it and expect only the defaults."
  - "Keep the endpoint private or allowlisted: a VPN, a bastion or the provider's private endpoint option."
  - "`admin.conf` is a permanent cluster-admin key; set the cluster CA in the kubeconfig, never `--insecure-skip-tls-verify`."
---

## The path of a request

Every action in the cluster is an HTTPS request to the API server. The server runs it through a fixed chain, and each step can refuse. This section is about the outer shell (the listener, the transport and the endpoint); the steps inside have their own sections.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 154" role="img" aria-label="A request goes from the client over TLS on port 6443, then through authentication, authorization and admission, and is then stored in etcd. A failed authentication returns 401, a failed authorization returns 403, and admission can deny the request.">
    <defs><marker id="api-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 40H129" marker-end="url(#api-head)" />
    <path class="edge" d="M241 40H269" marker-end="url(#api-head)" />
    <path class="edge" d="M361 40H389" marker-end="url(#api-head)" />
    <path class="edge" d="M481 40H509" marker-end="url(#api-head)" />
    <path class="edge" d="M641 40H669" marker-end="url(#api-head)" />
    <path class="edge" d="M316 60V92" marker-end="url(#api-head)" />
    <path class="edge" d="M436 60V92" marker-end="url(#api-head)" />
    <path class="edge" d="M576 60V92" marker-end="url(#api-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="100" height="40" rx="8" /><text x="51" y="40">client</text></g>
    <g class="node node--proc"><rect x="131" y="20" width="110" height="40" rx="8" /><text x="186" y="40">TLS :6443</text></g>
    <g class="node node--ok"><rect x="271" y="20" width="90" height="40" rx="8" /><text x="316" y="40">authn</text></g>
    <g class="node node--ok"><rect x="391" y="20" width="90" height="40" rx="8" /><text x="436" y="40">authz</text></g>
    <g class="node node--ok"><rect x="511" y="20" width="130" height="40" rx="8" /><text x="576" y="40">admission</text></g>
    <g class="node node--muted"><rect x="671" y="20" width="80" height="40" rx="8" /><text x="711" y="40">etcd</text></g>
    <g class="node node--call"><rect x="281" y="94" width="70" height="36" rx="8" /><text x="316" y="112">401</text></g>
    <g class="node node--call"><rect x="401" y="94" width="70" height="36" rx="8" /><text x="436" y="112">403</text></g>
    <g class="node node--call"><rect x="531" y="94" width="90" height="36" rx="8" /><text x="576" y="112">denied</text></g>
  </svg>
  <figcaption>Who are you, may you, is the object acceptable, then store it</figcaption>
</figure>

| Step | Question | Where it is covered |
|---|---|---|
| TLS | is the channel encrypted, and which certificate does the client see | this module |
| Authentication | who is calling | Authentication section |
| Authorization | may this identity do this verb on this resource | Authorization section |
| Admission | is the object allowed, and does it need changes | Pod security section |

## Close the old doors

The 2018 book starts with the **insecure port**, 8080, which skipped authentication and authorization. It was deprecated in Kubernetes 1.10 and has been removed since, together with the matching `--insecure-bind-address`, so a current cluster cannot expose it. Still check old clusters and cloned manifests from the era: if a request to port 8080 on the control-plane host lists API paths, anyone who reaches the host owns the cluster.

Modern equivalents of the same mistake:

| Mistake | Why it hurts | Safe setting |
|---|---|---|
| `--authorization-mode=AlwaysAllow` | every authenticated identity, even a Pod's token, can do anything | `--authorization-mode=Node,RBAC` |
| `--anonymous-auth=true` with a broad `ClusterRoleBinding` to `system:unauthenticated` | the internet is cluster-admin | leave the default bindings alone; see below |
| `--token-auth-file` (static tokens) | tokens never expire and are in a file on disk | OIDC or short-lived credentials |
| `--profiling=true`, debug endpoints | extra attack surface and information | `--profiling=false` |
| ABAC (`--authorization-policy-file`) | legacy, edited by restarting the API server | RBAC |
| `--kubelet-certificate-authority` unset | the API server does not verify the kubelet it connects to, so a fake node can receive `exec` traffic | set it, or use a CA that the kubelets' serving certificates chain to |
| TLS 1.0 or 1.1 and weak ciphers allowed | downgrade and old attacks | `--tls-min-version=VersionTLS12` or higher, and keep default ciphers |

A hardened API server in a kubeadm static-Pod manifest looks like this (excerpt, not complete):

```
spec:
  containers:
  - command:
    - kube-apiserver
    - --authorization-mode=Node,RBAC
    - --enable-admission-plugins=NodeRestriction
    - --anonymous-auth=false
    - --profiling=false
    - --tls-min-version=VersionTLS12
    - --kubelet-certificate-authority=/etc/kubernetes/pki/ca.crt
    - --audit-policy-file=/etc/kubernetes/audit-policy.yaml
    - --audit-log-path=/var/log/kubernetes/audit.log
```

`--audit-policy-file` is shown because without audit logging you cannot tell what happened afterwards; the Detection & operations section covers what to log. Newer releases move authentication and authorization settings out of flags into files (`--authentication-config`, `--authorization-config`), which lets you change them without long command lines; the Authentication and Authorization sections show them.

## Anonymous requests

The API server accepts a request with **no credentials** and treats it as user `system:anonymous` in group `system:unauthenticated`. That is on by default and is not itself a hole: authorization still applies, and the default RBAC roles give that group only a small read-only set (discovery and the health endpoints such as `/healthz`, `/livez`, `/readyz`, `/version`). Load balancers and monitoring use these paths.

Two cautions:

- It leaks information: version numbers, API groups and installed CRDs tell an attacker what software to target.
- A single careless binding changes everything. A script that "fixes a permission error" by binding `system:unauthenticated` to `cluster-admin` has happened in real clusters, and scanners look for it.

Choose one of two stances. Turn anonymous access off (`--anonymous-auth=false`) when nothing needs it, then point health checks at a path you authenticate or at a separate port. Or keep it and restrict it to the paths a load balancer needs, which newer versions can express in the structured authentication configuration. Either way, **list every binding to `system:anonymous` and `system:unauthenticated` and expect only the defaults.**

## Keep the endpoint private

TLS and authentication protect the API server. Network placement protects the rest: a bug in the API server, or a leaked token, is only dangerous to someone who can connect.

| Layer | Do |
|---|---|
| Network | put the API server behind a private address, a VPN, a bastion or a zero-trust proxy; allow only admin and CI networks |
| Managed clusters | use the provider's private endpoint option and authorized-network allowlists (see [Managed clusters]({{ site.baseurl }}{% link _ctr/08-06-managed-clusters.md %})) |
| Nodes | allow the kubelet, scheduler and controller manager to reach 6443; close it from every other source |
| Clients | `kubectl` uses client certificates or OIDC tokens, never a shared admin kubeconfig |
| Load balancer | terminate nothing: pass TLS through, or re-encrypt, and keep the CA you trust |

Check what your own cluster exposes from outside with an ordinary request such as `curl -sk https://API_HOST:6443/version`. A reply with a version means the endpoint is reachable from where you stand; whether that is acceptable depends on the intent, not on the reply.

## Files on a control-plane node

On a kubeadm cluster the control plane runs as **static Pods** defined by files, so editing a file changes the cluster. The CIS Benchmark checks their ownership and mode, usually `root:root` and `600` or `644`.

```
/etc/kubernetes/manifests/     kube-apiserver.yaml, kube-scheduler.yaml, ...
/etc/kubernetes/pki/           CA and component keys, etcd/ subdirectory
/etc/kubernetes/admin.conf     an admin credential: guard like a root password
/etc/kubernetes/kubelet.conf   the node's own client credential
```

kubeadm 1.29 and later issues the default `admin.conf` as a member of a group bound to `cluster-admin` through RBAC, and keeps a separate `super-admin.conf` for break-glass use, so the everyday file can be revoked without rebuilding the CA. A copy of `admin.conf` on a laptop, in a CI secret or in a chat is a permanent cluster-admin key until the certificate expires.

> **Note:** `kubectl --insecure-skip-tls-verify` in a script turns TLS into encryption without identity: anyone who can sit on the path can capture the token. Put the cluster CA in the kubeconfig instead.

> **Key idea:** The API server is safe when the endpoint is private, anonymous access is only the default read-only set, authorization is Node plus RBAC, and no flag or file from the old days is left on. Unlisted listeners are the first thing to check.
