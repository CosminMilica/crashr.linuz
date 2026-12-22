---
title: "Client certificates"
order: 2
level: authn
summary: "X.509 client certificates: how CN and O become a username and groups, why they cannot be revoked, the kubeadm admin kubeconfig problem, the CSR API and short-lived certificates."
topics: ["x509", "no revocation", "admin.conf", "CSR API"]
takeaways:
  - "A client certificate carries a name and groups, and whoever holds the CA key can be anyone, including `system:masters`."
  - "Kubernetes does not check revocation, so a leaked certificate is valid until `notAfter`."
  - "Never issue long-lived human certificates; ask for short ones with `expirationSeconds` in a CertificateSigningRequest."
  - "Keep `admin.conf` and `super-admin.conf` as offline break-glass credentials, not on laptops or CI."
  - "Monitor certificate expiry with `kubeadm certs check-expiration`; an expired API-server certificate stops the cluster."
---

## Name and groups from a certificate

Client certificates are the oldest way to log in, and they are how the control plane talks to itself: the kubelet, the scheduler and the controller manager all authenticate to the API server with certificates. The API server trusts a CA file (`--client-ca-file`). If a client presents a certificate signed by that CA, the API server reads the identity out of the **subject**. For how certificates, CAs and TLS work in general, see [Certificates & TLS]({{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %}).

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>CN=alice</code><small>username</small></span>
    <span class="part part--2"><code>O=dev-team</code><small>group</small></span>
    <span class="part part--2"><code>O=db-admins</code><small>another group</small></span>
    <span class="part part--3"><code>CA signature</code><small>signed by the CA</small></span>
    <span class="part part--4"><code>notAfter</code><small>expiry</small></span>
  </div>
  <figcaption>The subject of a client certificate is the whole identity: whoever can sign one can be anyone</figcaption>
</figure>

Two consequences follow:

- **Whoever holds the CA key can be anyone**, including a member of `system:masters`, the group that the API server treats as superuser **without asking RBAC at all**. Guard the cluster CA like the root of the cluster, because it is.
- **There is no user to disable.** The certificate itself is the user.

## They cannot be revoked

Kubernetes does not check certificate revocation lists or OCSP for client certificates. Once issued, a certificate is valid until `notAfter`. If it leaks, the options are poor:

| Option | Cost |
|---|---|
| remove the RBAC bindings for that name | works if the name is unique; the certificate still authenticates, it just can do nothing. Anyone who can be that name again (re-issue) gets the bindings back |
| rotate the whole cluster CA | revokes every certificate, including all nodes and components; a major operation |
| wait for expiry | the only guaranteed end |

So the rule is not "revoke well", it is **never issue long-lived human certificates**. A certificate with a one-year lifetime in a laptop's `~/.kube/config` is a one-year password that nobody can change. This is the main reason to prefer SSO for people (next module), and it is the reason the 2018 advice "use certificates when you cannot use a provider" needs a warning with it.

## The admin kubeconfig

Most installers create an all-powerful administrator certificate. With kubeadm it lands in `/etc/kubernetes/admin.conf`: its subject carries the group `system:masters` in older versions. Newer kubeadm versions changed this: `admin.conf` is a member of `kubeadm:cluster-admins`, bound to `cluster-admin` by RBAC, and a separate `super-admin.conf` keeps the `system:masters` certificate for emergencies. (The change came in kubeadm 1.29.) The difference matters: a RBAC binding can be deleted, a `system:masters` certificate cannot be removed by any policy.

What to do:

- Treat `admin.conf` and `super-admin.conf` as break-glass: stored offline or in a vault, not copied to laptops or CI runners, not used for daily work.
- Give people their own identities through SSO and bind roles to their groups.
- Audit who holds a copy. A leaked cluster-admin kubeconfig is the usual end of a cluster compromise story.

On a **managed** service you normally do not get a CA key or `system:masters` at all; you authenticate with the cloud IAM (see the Workload identity module) and the provider keeps the break-glass access.

## Issuing a certificate the right way

The API has a built-in flow so that nobody needs the CA key on their laptop: the **CertificateSigningRequest** (CSR). The person makes a key and a request; an administrator approves it; the signer controller returns a certificate.

```
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out alice.key
openssl req -new -key alice.key -subj "/CN=alice/O=dev-team" -out alice.csr
```

```
apiVersion: certificates.k8s.io/v1
kind: CertificateSigningRequest
metadata:
  name: alice
spec:
  request: <base64 of alice.csr, no newlines>
  signerName: kubernetes.io/kube-apiserver-client
  expirationSeconds: 3600        # one hour; the signer may enforce a minimum
  usages: ["client auth"]
```

Approval is a separate permission (`kubectl certificate approve alice`) and the `approve` and `sign` verbs on `signers` are among the dangerous RBAC permissions: see the Authorization section. The field `expirationSeconds` (since Kubernetes 1.22) lets you ask for a certificate that lives hours, not a year. That turns the missing revocation into a small problem: a leaked one-hour certificate is dead before the incident ticket is open.

> **Note:** the signer's own maximum lifetime also applies (the controller manager's `--cluster-signing-duration`), and the request is capped by it. A CSR asking for more than the cap gets the cap.

## Components and their certificates

Control-plane certificates are generated for you and expire, usually after a year. The kubelet can rotate its own client certificate through the CSR API (`rotateCertificates: true` in the kubelet configuration; node-client CSRs are auto-approved for nodes that prove themselves). Rotation that nobody watches is a classic outage: an expired API-server certificate stops the cluster. Monitor `notAfter` of every control-plane certificate and rotate before it ends (`kubeadm certs check-expiration` on kubeadm clusters).

| Certificate holder | Identity | Rule of thumb |
|---|---|---|
| kubelet | `system:node:<name>` in group `system:nodes` | rotate automatically; the node authorizer limits it to its own Pods |
| scheduler, controller manager | `system:kube-scheduler`, `system:kube-controller-manager` | keep their kubeconfigs on the control plane only |
| human administrators | their own name | short-lived or avoid; use SSO |
| `system:masters` member | everything | one or two break-glass copies, offline |

> **Key idea:** a client certificate is a username and groups signed for a fixed time that cannot be revoked, so keep human certificates rare and short, guard the cluster CA like the root key it is, and keep every `system:masters` kubeconfig offline.
