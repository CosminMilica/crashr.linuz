---
title: "Encryption at rest"
order: 2
level: secrets
summary: "How the API server encrypts Secrets before they reach etcd: local keys, KMS v2 envelope encryption, and the key-rotation sequence."
topics: ["EncryptionConfiguration", "KMS v2", "envelope encryption", "key rotation"]
takeaways:
  - "Encryption at rest protects etcd disks, snapshots and backups, not anyone reading through the API."
  - "Providers are tried in order: the first encrypts writes, and `identity: {}` goes last, or it turns encryption off."
  - "Local-key providers keep the key in a file on every control-plane host; KMS v2 keeps the master key outside the cluster."
  - "KMS uses envelope encryption: a DEK encrypts each Secret and an external KEK wraps the DEK."
  - "Rotate by adding the new key second, promoting it, rewriting all Secrets, then removing the old key."
---

## What it protects

With no configuration, etcd stores Secrets as readable text: a stolen disk, a snapshot, a backup file or a leaked etcd access all give away every value. **Encryption at rest** makes the API server encrypt selected resources before writing them to etcd and decrypt them after reading.

| It protects against | It does not protect against |
|---|---|
| stolen etcd disk, snapshot or backup | anyone who can read through the API (RBAC, `create pods`) |
| a reader with direct etcd access but no key | root on the API server host, when the key is a local file |
| a lost cloud volume | a compromised node: the kubelet receives plaintext |

The cipher itself is plain symmetric encryption; see [Block ciphers]({{ site.baseurl }}{% link _sec/05-03-block-ciphers.md %}) for AES modes and [Disk encryption]({{ site.baseurl }}{% link _sec/20-01-disk-encryption.md %}) for the same idea at the volume level. Encrypting the volume under etcd is useful and cheap, but it only helps when the disk leaves the machine; it does nothing against someone reading etcd through the running system.

## The EncryptionConfiguration

You write a file and point the API server at it with `--encryption-provider-config`. Providers are tried **in order**: the first one encrypts new writes, every listed one may decrypt reads.

```
apiVersion: apiserver.config.k8s.io/v1
kind: EncryptionConfiguration
resources:
  - resources:
      - secrets
    providers:
      - secretbox:
          keys:
            - name: key2025-12
              secret: <base64 of 32 random bytes>
      - identity: {}        # last: lets old, unencrypted data still be read
```

`identity: {}` means "no encryption". Put it **last** while migrating, and remove it once everything is rewritten; first in the list it turns encryption off.

| Provider | Notes |
|---|---|
| `identity` | plaintext |
| `aescbc` | AES-CBC with PKCS#7 padding. Works, but CBC without authentication is the weaker choice; the Kubernetes docs do not recommend it for new setups |
| `aesgcm` | AES-GCM, fast, authenticated; needs the keys rotated often because of nonce limits, so it suits automated rotation only |
| `secretbox` | XSalsa20-Poly1305, authenticated; the usual pick of the local-key providers |
| `kms` v2 | **envelope encryption** with a key held outside the cluster; the recommended choice |

All local-key providers share one flaw: the key sits in a file on every control-plane host. Whoever reads that file and an etcd backup has the data. Keep the file readable by the API server user only, and keep it out of the same backup as etcd.

You can encrypt more than Secrets: add `configmaps` or any custom resource to `resources` if they hold sensitive data.

## KMS v2: the key stays outside

With the **KMS provider**, the API server never holds the master key. It uses envelope encryption:

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="The API server receives a Secret, encrypts it with a local data encryption key and writes the ciphertext to etcd. Separately the API server asks the KMS plugin to encrypt the data encryption key; the plugin calls the external KMS, which holds the key encryption key and never releases it. The wrapped data key is stored next to the ciphertext in etcd.">
    <defs><marker id="ear-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H281" marker-end="url(#ear-head)" />
    <path class="edge" d="M461 40H611" marker-end="url(#ear-head)" />
    <path class="edge" d="M371 60V134" marker-end="url(#ear-head)" />
    <path class="edge" d="M461 154H541" marker-end="url(#ear-head)" />
    <text class="edge-label" x="211" y="30">plaintext</text>
    <text class="edge-label" x="536" y="30">ciphertext</text>
    <text class="edge-label" x="441" y="104">wrap DEK</text>
    <g class="node node--muted"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">Secret</text></g>
    <g class="node node--proc"><rect x="281" y="20" width="180" height="40" rx="8" /><text x="371" y="40">API server</text></g>
    <g class="node node--muted"><rect x="611" y="20" width="148" height="40" rx="8" /><text x="685" y="40">etcd</text></g>
    <g class="node node--proc"><rect x="281" y="134" width="180" height="40" rx="8" /><text x="371" y="154">KMS plugin</text></g>
    <g class="node node--ok"><rect x="541" y="134" width="218" height="40" rx="8" /><text x="650" y="154">KMS: holds the KEK</text></g>
  </svg>
  <figcaption>The API server encrypts data with a data key (DEK); only the small DEK is sent to the external KMS to be wrapped by the key encryption key (KEK)</figcaption>
</figure>

- The API server generates a **data encryption key** (DEK), encrypts the Secret with it, and stores the ciphertext plus the DEK *wrapped* (encrypted) by the external **key encryption key** (KEK).
- The KEK lives in a cloud KMS, an HSM or Vault, behind a small **plugin** that the API server talks to over a local Unix socket. Guarding keys like this is the subject of [Guarding keys]({{ site.baseurl }}{% link _sec/18-01-guarding-keys.md %}).
- **KMS v2** reuses a DEK for many writes instead of calling the KMS for every Secret, so it is fast enough for large clusters. The plugin reports a key ID through a status call; when the KEK is rotated, the API server notices and starts a new DEK. KMS v2 is stable since Kubernetes 1.29; **KMS v1** is deprecated and should be migrated.
- Revoking the key in the KMS makes the stored data unreadable: a useful emergency lever, and a way to break your own cluster if the KMS is down at API server start.

```
    providers:
      - kms:
          apiVersion: v2
          name: cloud-kms
          endpoint: unix:///var/run/kms/socket.sock
          timeout: 3s
      - identity: {}
```

Managed services (EKS, GKE, AKS and others) offer the same thing as a checkbox with your own KMS key. Check that it is on for Secrets and who owns the key; you cannot read their etcd, but a backup or a snapshot feature still matters.

## Rotating the key without downtime

A change of key must work with several API servers, some updated before others. The order is what keeps the cluster readable:

| Step | Action | Why |
|---|---|---|
| 1 | add the new key **second** in the list, roll it to every API server | every server can now decrypt with the new key |
| 2 | move the new key **first**, roll again | new writes use the new key; old data still reads |
| 3 | rewrite all Secrets: read each one and write it back | stored data is re-encrypted with the new key |
| 4 | remove the old key, roll again | the old key is gone |

Step 3 is the one people forget. Without it, old ciphertext (and old backups) still need the old key. A common way, run by an administrator who may read every Secret:

```
kubectl get secrets --all-namespaces -o json | kubectl replace -f -
```

To check, read one Secret directly from etcd and look at the stored prefix: it should begin with `k8s:enc:` followed by the provider name (for example `k8s:enc:secretbox:v1:key2025-12`), not with readable JSON. Newer API servers can also reload the config file without a restart (an option on the API server; check your version), and with KMS the KEK rotation happens in the KMS, then step 3 re-encrypts.

Backups taken before the rewrite stay encrypted with whatever key was current: keep that in your retention plan.

> **Note:** encryption at rest is a floor, not the answer. Most secret theft in clusters goes through the API, a Pod or a repository, none of which this touches. The next modules deal with those.

> **Key idea:** encrypt Secrets in etcd, preferably with KMS v2 so the master key stays outside the cluster; rotate with add-second, promote, rewrite, remove, and remember it only guards the storage, not the API.
