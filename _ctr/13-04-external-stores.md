---
title: "External stores"
order: 4
level: secrets
summary: "Keeping the source of truth in Vault, OpenBao or a cloud secret manager, and the four ways to bridge it to Pods and to Git."
topics: ["Vault", "External Secrets", "CSI driver", "SOPS"]
takeaways:
  - "A secret manager adds per-secret policy, audit of every read, versions and expiring leases that etcd does not offer."
  - "The bridge must not need another stored secret: the Pod proves itself with its service-account token or workload identity."
  - "External Secrets Operator keeps a normal Secret in sync, so the value still lands in etcd."
  - "The CSI driver and Vault Agent keep values out of etcd; Vault Agent suits dynamic per-Pod credentials but adds a sidecar."
  - "Sealed Secrets and SOPS put only ciphertext in Git; guard the decryption key, since it is the secret now."
---

## Why a separate store

etcd is a database for cluster state. A secret manager is built for secrets: fine-grained policies per secret, an audit log of every read, versions, leases that expire, and often **dynamic secrets** that are created on demand and revoked automatically. It also keeps one source of truth across clusters and non-Kubernetes systems, which NIST SP 800-190 (4.1.4) recommends when you already run one.

| Store | Notes |
|---|---|
| HashiCorp Vault | the reference design: policies, leases, database and cloud engines, PKI |
| OpenBao | an open-source fork of Vault under the Linux Foundation, started after Vault changed its license in 2023; the same model and mostly the same API, so the patterns below apply to both |
| AWS Secrets Manager, Google Secret Manager, Azure Key Vault | managed, tied to the cloud's IAM; no server to run |
| CyberArk Conjur and others | enterprise stores |

A store solves **where the truth lives**, not how it reaches the Pod. For that you need a bridge, and the bridge needs its own credentials (the "secret zero" problem). The good answer is not another stored secret: the Pod proves who it is with its service-account token or cloud workload identity, and the store trusts that. See the Authentication section.

## Four bridges

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="Four ways to get a secret to a Pod. External Secrets Operator copies a value from the store into a Kubernetes Secret, which the Pod uses. The Secrets Store CSI driver mounts the value straight into the Pod as a volume. The Vault Agent injector adds a sidecar that writes the value to a shared memory volume. For GitOps, a controller decrypts a sealed or SOPS-encrypted manifest from Git into a Kubernetes Secret.">
    <defs><marker id="es-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H231" marker-end="url(#es-head)" />
    <path class="edge" d="M171 100H231" marker-end="url(#es-head)" />
    <path class="edge" d="M171 160H231" marker-end="url(#es-head)" />
    <path class="edge" d="M171 230H231" marker-end="url(#es-head)" />
    <path class="edge" d="M451 40H501" marker-end="url(#es-head)" />
    <path class="edge" d="M451 100H501" marker-end="url(#es-head)" />
    <path class="edge" d="M451 160H501" marker-end="url(#es-head)" />
    <path class="edge" d="M451 230H501" marker-end="url(#es-head)" />
    <path class="edge" d="M651 40H681" marker-end="url(#es-head)" />
    <path class="edge" d="M651 100H681" marker-end="url(#es-head)" />
    <path class="edge" d="M651 160H681" marker-end="url(#es-head)" />
    <path class="edge" d="M651 230H681" marker-end="url(#es-head)" />
    <g class="node node--ok"><rect x="1" y="10" width="170" height="180" rx="8" /><text x="86" y="100">secret store</text></g>
    <g class="node node--muted"><rect x="1" y="210" width="170" height="40" rx="8" /><text x="86" y="230">Git (cipher)</text></g>
    <g class="node node--proc"><rect x="231" y="20" width="220" height="40" rx="8" /><text x="341" y="40">External Secrets</text></g>
    <g class="node node--proc"><rect x="231" y="80" width="220" height="40" rx="8" /><text x="341" y="100">CSI driver</text></g>
    <g class="node node--proc"><rect x="231" y="140" width="220" height="40" rx="8" /><text x="341" y="160">Vault Agent</text></g>
    <g class="node node--proc"><rect x="231" y="210" width="220" height="40" rx="8" /><text x="341" y="230">SOPS / Sealed</text></g>
    <g class="node node--call"><rect x="501" y="20" width="150" height="40" rx="8" /><text x="576" y="40">K8s Secret</text></g>
    <g class="node node--ok"><rect x="501" y="80" width="150" height="40" rx="8" /><text x="576" y="100">volume</text></g>
    <g class="node node--ok"><rect x="501" y="140" width="150" height="40" rx="8" /><text x="576" y="160">tmpfs file</text></g>
    <g class="node node--call"><rect x="501" y="210" width="150" height="40" rx="8" /><text x="576" y="230">K8s Secret</text></g>
    <g class="node node--proc"><rect x="681" y="10" width="78" height="240" rx="8" /><text x="720" y="130">Pod</text></g>
  </svg>
  <figcaption>Amber means the value is copied into a Kubernetes Secret, so it is in etcd again; teal means it never touches etcd</figcaption>
</figure>

### External Secrets Operator (ESO)

A controller reads a `SecretStore` (how to reach the store) and an `ExternalSecret` (what to fetch), and keeps a normal Kubernetes Secret in sync. Pods need no change at all.

```
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: db-creds
  namespace: shop
spec:
  refreshInterval: 1h
  secretStoreRef:
    kind: SecretStore
    name: vault-shop
  target:
    name: db-creds
  data:
    - secretKey: password
      remoteRef:
        key: shop/db
        property: password
```

Easy and works with everything, but the value lives in etcd (so encryption at rest matters), and the operator's credentials can read whatever its store policy allows. Check the installed CRD version: older releases use `v1beta1`.

### Secrets Store CSI Driver

A node DaemonSet that mounts values straight from the store into the Pod as a CSI volume, described by a `SecretProviderClass`. Providers exist for Vault, AWS, Azure and GCP.

```
volumes:
  - name: secrets
    csi:
      driver: secrets-store.csi.k8s.io
      readOnly: true
      volumeAttributes:
        secretProviderClass: shop-vault
```

The value goes to a tmpfs mount and, unless you ask for the optional `secretObjects` sync, never becomes a Kubernetes Secret. The Pod must start the mount before it runs, so a store outage blocks Pod start. Rotation is a driver option you switch on, and the app must reread the file.

### Vault Agent injector (and Vault Secrets Operator)

A mutating webhook adds an init container and a sidecar to Pods that carry annotations. The sidecar authenticates to Vault with the Pod's service-account token, renders secrets to a shared in-memory volume, and renews leases and refreshes files while the Pod runs.

```
metadata:
  annotations:
    vault.hashicorp.com/agent-inject: "true"
    vault.hashicorp.com/role: "shop"
    vault.hashicorp.com/agent-inject-secret-db: "database/creds/shop"
```

It gives the best fit for dynamic secrets (a database user created for this Pod and revoked at the end of its lease), at the cost of a sidecar in every Pod. HashiCorp's Vault Secrets Operator is the controller-style alternative that writes Kubernetes Secrets. OpenBao uses the same agent and annotation model with its own prefix and images.

### Git: Sealed Secrets and SOPS

GitOps wants everything in Git, including Secrets, but not in plaintext. Both tools put **ciphertext** in Git and decrypt it only inside the cluster.

| | Sealed Secrets | SOPS |
|---|---|---|
| Idea | a controller in the cluster owns a private key; `kubeseal` encrypts a Secret with its public certificate into a `SealedSecret` | encrypts only the values of a YAML file, keeps keys readable for diffs; keys from age, cloud KMS or PGP |
| Decrypts | the controller, into a Kubernetes Secret | your GitOps tool (Flux has it built in; Argo CD uses a plugin) or a controller |
| Scope | sealed for one name and namespace by default, so it cannot be moved | per file rules in `.sops.yaml` |
| Guard | back up the controller key, rotate it, and watch who can read it | guard the decryption key: that key is the secret now |

```
# .sops.yaml
creation_rules:
  - path_regex: secrets/.*\.yaml$
    encrypted_regex: ^(data|stringData)$
    age: age1examplepublickeyexamplepublickeyexamplepublickey000000
```

Both end with a Kubernetes Secret in the cluster, so they solve "no plaintext in Git", not "no value in etcd". A leaked decryption key opens the whole history of the repository, so rotate it and re-encrypt, and never rely on deleting the old commit.

## Choosing

| Need | Pick |
|---|---|
| keep apps unchanged, one store, many clusters | External Secrets Operator |
| never write the value to etcd | CSI driver or Vault Agent |
| per-Pod, short-lived database or cloud credentials | Vault or OpenBao dynamic secrets (agent, or Secrets Operator) |
| GitOps with the secrets in the repo | SOPS or Sealed Secrets |
| no secret at all | workload identity: the Pod gets a short-lived cloud token and calls the service directly |

The last row is the target: a credential that is issued to the Pod's identity, lives for minutes and is never stored. The Authentication section covers it.

> **Note:** an operator or CSI driver that can read the store for *all* namespaces is a new high-value target. Give each namespace its own store policy and `SecretStore`, not one shared cluster-wide identity.

> **Key idea:** keep the source of truth in a secret manager and bridge it with an operator, a CSI volume or an agent; pick the bridge by whether the value may land in etcd, and put only ciphertext in Git.
