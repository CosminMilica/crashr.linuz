---
title: "Certificates"
order: 6
level: api-operations
summary: "Where a cluster uses TLS certificates, how long kubeadm's last, how the CertificateSigningRequest API issues new ones, and how webhook certificates fail."
topics: ["TLS", "CertificateSigningRequest", "kubeadm certs", "caBundle"]
takeaways:
  - "On kubeadm, ordinary certificates last 1 year and CAs 10; `kubeadm upgrade` renews them, so an untouched cluster dies in a year."
  - "`kubeadm certs check-expiration` shows the dates; managed clusters rotate control-plane certificates, but yours stay yours."
  - "A CertificateSigningRequest keeps the private key with the requester; approving is granting access, so read subject and usages."
  - "A certificate for `system:masters` is full admin, and `serverTLSBootstrap` kubelet serving requests are never auto-approved."
  - "A webhook certificate renewed without updating `caBundle` fails every call, so automate it and monitor its expiry."
---

## Who proves what to whom

Almost every connection in a cluster is TLS, and many of them are mutual: both sides show a certificate. A certificate authority (CA) signs each one, and the other side trusts the CA.

| Connection | The server shows | The client shows |
|---|---|---|
| a user or `kubectl` to the API server | the API server's serving certificate | a client certificate, or a token or OIDC login |
| the kubelet to the API server | the API server's serving certificate | the kubelet's client certificate |
| the API server to a kubelet (`logs`, `exec`) | the kubelet's serving certificate | the API server's client certificate for kubelets |
| the API server to etcd | etcd's serving certificate | the API server's etcd client certificate |
| the controller manager or the scheduler to the API server | the API server's serving certificate | their own client certificates |
| the API server to a webhook | the webhook's serving certificate, checked against `caBundle` | none |

The security side, such as why etcd gets its own CA, is in [etcd]({{ site.baseurl }}{% link _ctr/08-04-etcd.md %}). Here you need to know where the files are and when they expire.

## Lifetimes on a kubeadm cluster

kubeadm keeps the CA and the component keys in `/etc/kubernetes/pki`, and the client certificates of the admin, the controller manager and the scheduler in kubeconfig files next to it. The defaults:

| Certificate | Valid for | Renewable by kubeadm |
|---|---|---|
| ordinary (non-CA) | 1 year | yes: `kubeadm certs renew` |
| CA | 10 years | no |

The lifetimes can be changed in the kubeadm `ClusterConfiguration` with `certificateValidityPeriod` and `caCertificateValidityPeriod`. A `kubeadm upgrade` renews the ordinary certificates by default (the `certificateRenewal` setting), so a cluster that is upgraded at least once a year never reaches the limit. A cluster nobody has touched for a year wakes up with a dead control plane. You can see the dates with `kubeadm certs check-expiration`, or for a single file:

```bash
openssl x509 -noout -enddate -in /etc/kubernetes/pki/apiserver.crt
```

Managed clusters rotate the control-plane certificates for you. What stays yours are the certificates of anything you add: webhooks, aggregated API servers, ingress and your own services.

## Asking the cluster for a certificate

A cluster has its own certificate service, the **CertificateSigningRequest** API (`certificates.k8s.io/v1`). Whoever needs a certificate keeps the private key to themselves and sends only a *signing request*. An approver decides, and a signer issues the certificate.

<figure class="flow" style="--w: 626px">
  <svg viewBox="-2 -2 626 166" role="img" aria-label="Five steps. A private key and a certificate request are made with openssl. The request is submitted as a CertificateSigningRequest object. An approver approves it. The signer in the controller manager issues the certificate. The certificate appears in the status of the object and the requester downloads it.">
    <defs><marker id="k26f-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H218" marker-end="url(#k26f-head)" />
    <path class="edge" d="M400 40H438" marker-end="url(#k26f-head)" />
    <path class="edge" d="M530 65V108" marker-end="url(#k26f-head)" />
    <path class="edge" d="M440 135H402" marker-end="url(#k26f-head)" />
    <g class="node node--muted"><rect x="1" y="15" width="180" height="50" rx="8" /><text x="91" y="35">key and CSR</text><text x="91" y="53">openssl</text></g>
    <g class="node node--proc"><rect x="220" y="15" width="180" height="50" rx="8" /><text x="310" y="35">CSR object</text><text x="310" y="53">kubectl apply</text></g>
    <g class="node node--call"><rect x="440" y="15" width="180" height="50" rx="8" /><text x="530" y="35">approval</text><text x="530" y="53">an approver</text></g>
    <g class="node node--call"><rect x="440" y="110" width="180" height="50" rx="8" /><text x="530" y="130">signer</text><text x="530" y="148">controller mgr</text></g>
    <g class="node node--ok"><rect x="220" y="110" width="180" height="50" rx="8" /><text x="310" y="130">status.</text><text x="310" y="148">certificate</text></g>
  </svg>
  <figcaption>The private key never leaves the requester; only the request and the signed result travel</figcaption>
</figure>

This request is for a user called `jane` in the group `dev`, valid for a day:

```yaml
apiVersion: certificates.k8s.io/v1
kind: CertificateSigningRequest
metadata:
  name: jane
spec:
  request: LS0tLS1CRUdJTiBDRVJUSUZJQ0FURSBSRVFVRVNULS0tLS0KTUlIWE1IOENBUUF3SFRFTk1Bc0dBMVVFQXd3RWFtRnVaVEVNTUFvR0ExVUVDZ3dEWkdWMk1Ga3dFd1lIS29aSQp6ajBDQVFZSUtvWkl6ajBEQVFjRFFnQUVSMW9vZzNOVHNUWnNnNUZMM0NhYnp3TjQ0R0pqUlB2T1NUK3FFczh6CnhDZmZzUFVOU2E2UUo3b1l0Q1k0WHNNaE4rMmVzTVdUZGc3UW8vcTkxS3JsUktBQU1Bb0dDQ3FHU000OUJBTUMKQTBnQU1FVUNJUUQvQ296N1FuZDJHbE5pUVI2VEllZGdwdm0xUGZGS0VHWXZtcWJHR2l0UWZ3SWdDSXd6KzVUawo4dzEzN1Erd3dNZ2cyVXM3QVE0SGJNSHdXVVFSY3ZEbWdpbz0KLS0tLS1FTkQgQ0VSVElGSUNBVEUgUkVRVUVTVC0tLS0tCg==
  signerName: kubernetes.io/kube-apiserver-client
  expirationSeconds: 86400
  usages:
    - client auth
```

| Field | Meaning |
|---|---|
| `request` | the PEM certificate request, base64-encoded; it carries the name (`CN`) and groups (`O`) the certificate will claim |
| `signerName` | who should issue it; required |
| `expirationSeconds` | the lifetime you ask for; at least 600 (10 minutes); the signer may give less |
| `usages` | what the certificate is for: `client auth` for a client, `server auth` for a server |

The `spec` cannot be edited after creation. The user, groups and UID of whoever created it are filled in by the API server and cannot be faked.

The steps with `kubectl`:

```bash
kubectl apply -f jane-csr.yaml
kubectl get csr
kubectl certificate approve jane
kubectl get csr jane -o jsonpath='{.status.certificate}' | base64 -d > jane.crt
```

`kubectl certificate deny` is the other choice. An approved or denied request cannot be turned back, and the status carries the condition `Approved`, `Denied` or `Failed`.

> **Note:** Approving is granting access. A certificate for the group `system:masters` is full cluster admin, and it is even exempt from API Priority and Fairness. Read the subject and the usages in the request before you approve it, and give the approval right only to people and controllers who need it.

## Signers

The `signerName` decides who issues the certificate and what it may contain. Three signers are built in, and the controller manager issues for all of them.

| Signer | For | Approved automatically? |
|---|---|---|
| `kubernetes.io/kube-apiserver-client` | client certificates for users and tools | never |
| `kubernetes.io/kube-apiserver-client-kubelet` | a kubelet's client certificate | can be, by the `csrapproving` controller |
| `kubernetes.io/kubelet-serving` | a kubelet's serving certificate | never |

The lifetime that these signers honour is capped by the controller manager's `--cluster-signing-duration`. You may also use your own `signerName`, with a controller that does the signing; such a signer defines itself which names, extensions and usages it accepts, how long the certificates live and how the CA is distributed to the clients.

## Kubelet certificates

The kubelet renews itself if you let it. In the kubelet's configuration file, `rotateCertificates: true` makes it ask for a new client certificate through the CSR API before the old one expires, and `serverTLSBootstrap: true` makes it ask for its serving certificate in the same way, instead of making a self-signed one. The default of both is `false`. The serving certificate request is never approved automatically, so with `serverTLSBootstrap` somebody or something must approve those requests; otherwise a kubelet's `logs` and `exec` stop working when the old certificate ends.

A pod can also ask for its own certificate. The `PodCertificateRequest` API is stable and the kubelet uses it to give a pod a certificate through a projected volume; the Volumes section shows projected volumes.

## Webhook certificates

A webhook server is the certificate that most often expires unnoticed. The API server talks to it over HTTPS and checks its certificate:

- The serving certificate must be valid for the name the API server uses. For an in-cluster Service named `default-limits` in the namespace `webhooks`, that is `default-limits.webhooks.svc`.
- The CA that signed it must be in the `caBundle` of the webhook configuration.
- When the certificate expires or is replaced and the `caBundle` is not, every call fails. With `failurePolicy: Fail` that means the matching writes are refused, which can take down a cluster in a minute.

Automate this. Tools such as cert-manager can issue the serving certificate, renew it and inject the CA into the webhook configuration, and the webhook server must reload the new file without a restart. Put the expiry date of every webhook certificate on a monitoring board.

> **Key idea:** Know every certificate in your cluster and its end date: a kubeadm cluster lets its certificates run out after a year unless you upgrade or renew, the CertificateSigningRequest API issues new ones only after someone approves them, and a webhook certificate that is not rotated with its `caBundle` stops writes.
