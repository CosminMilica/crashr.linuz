---
title: "Projected"
order: 5
level: volumes
summary: "projected volumes merge Secrets, ConfigMaps, downward API data, service account tokens, trust bundles and Pod certificates into one directory."
topics: ["projected", "serviceAccountToken", "clusterTrustBundle", "podCertificate"]
takeaways:
  - "A `projected` volume merges `configMap`, `secret` and `downwardAPI` data plus token or certificate sources into one directory."
  - "`defaultMode` is set once on the volume, `mode` overrides one file, and two sources must not produce the same path."
  - "Project your own `serviceAccountToken` for another `audience` or lifetime; the kubelet renews it, so re-read the file."
  - "A `clusterTrustBundle` source is picked by `name` or `signerName`; with no match the Pod will not start unless `optional: true`."
  - "With `podCertificate`, prefer `credentialBundlePath`, because separate key and chain files can straddle a rotation."
---

## Many sources, one directory

A `configMap` volume mounts one ConfigMap, a `secret` volume one Secret. An app that wants a config file, a password and its own labels in a single directory would need three mounts at three paths. A `projected` volume merges several sources into one directory.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Three sources, a ConfigMap named shop-config, a Secret named shop-db and the downward API, flow into one projected volume. The volume appears in the container as a single directory, /etc/shop, containing the files app.conf, password and labels.">
    <defs><marker id="prj-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="20" width="200" height="44" rx="6" /><text x="110" y="42">ConfigMap shop-config</text></g>
    <g class="node node--muted"><rect x="10" y="100" width="200" height="44" rx="6" /><text x="110" y="122">Secret shop-db</text></g>
    <g class="node node--muted"><rect x="10" y="180" width="200" height="44" rx="6" /><text x="110" y="202">downward API</text></g>
    <g class="node node--ok"><rect x="290" y="100" width="170" height="44" rx="6" /><text x="375" y="122">projected volume</text></g>
    <g class="node node--proc"><rect x="530" y="60" width="160" height="124" rx="6" /><text x="610" y="82">/etc/shop</text><text x="610" y="112">app.conf</text><text x="610" y="136">password</text><text x="610" y="160">labels</text></g>
    <path class="edge" d="M210 42H250V108H288" marker-end="url(#prj-head)" />
    <path class="edge" d="M210 122H288" marker-end="url(#prj-head)" />
    <path class="edge" d="M210 202H250V136H288" marker-end="url(#prj-head)" />
    <path class="edge" d="M460 122H528" marker-end="url(#prj-head)" />
  </svg>
  <figcaption>Each source adds its files to the same directory</figcaption>
</figure>

The sources you can project:

| Source | Gives the container |
|---|---|
| `configMap` | the keys of a ConfigMap as files |
| `secret` | the keys of a Secret as files |
| `downwardAPI` | Pod fields (labels, name, limits) as files |
| `serviceAccountToken` | a short-lived token for the Pod's ServiceAccount |
| `clusterTrustBundle` | certificate authorities from ClusterTrustBundle objects |
| `podCertificate` | a private key and a certificate chain issued for this Pod |

Sources that are namespaced objects (ConfigMaps, Secrets) must be in the Pod's own namespace. ClusterTrustBundles have no namespace, so the rule does not apply to them.

## A first projected volume

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop
  labels:
    app: shop
spec:
  containers:
    - name: app
      image: nginx:1.29
      volumeMounts:
        - name: all-in-one
          mountPath: /etc/shop
          readOnly: true
  volumes:
    - name: all-in-one
      projected:
        defaultMode: 0440
        sources:
          - configMap:
              name: shop-config
              items:
                - key: app.conf
                  path: app.conf
          - secret:
              name: shop-db
              items:
                - key: password
                  path: password
                  mode: 0400
          - downwardAPI:
              items:
                - path: labels
                  fieldRef:
                    fieldPath: metadata.labels
```

Differences from the single-source volumes:

- A Secret source uses `name`, not `secretName`, to match the ConfigMap source.
- `defaultMode` exists once, at the volume level, not per source. Set `mode` on an `items` entry to override one file (the `password` file above).
- Two sources must not produce the same path. Keep file names distinct.

> **Note:** Like the other API-backed volumes, a projected volume is refreshed when the source changes, except where it is mounted through `subPath`. Those mounts never update.

## serviceAccountToken

This source writes a token that identifies the Pod's ServiceAccount to the API server or to another service. Kubernetes already mounts one by default (see [service account tokens]({{ site.baseurl }}{% link _ctr/09-04-service-account-tokens.md %}) in the container security course). Project your own when you need a **different audience** or lifetime, for instance to prove who you are to an outside service.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: token-user
spec:
  serviceAccountName: shop
  containers:
    - name: app
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: vault-token
          mountPath: /var/run/secrets/tokens
          readOnly: true
  volumes:
    - name: vault-token
      projected:
        sources:
          - serviceAccountToken:
              audience: vault
              expirationSeconds: 3600
              path: vault-token
```

| Field | Meaning |
|---|---|
| `audience` | who the token is for; a recipient must reject a token whose audience is not its own; defaults to the API server |
| `expirationSeconds` | requested lifetime; default 3600 (one hour), minimum 600 (ten minutes); the API server can cap it with `--service-account-max-token-expiration` |
| `path` | the file name, relative to the mount |

The kubelet renews the token before it expires, so the app must **re-read the file** from time to time instead of caching the value for ever.

When all containers in the Pod run as the same user (`runAsUser`), the kubelet makes the token file owned by that user with mode `0600`. An ephemeral container added later must use the same `runAsUser`, or it cannot read it.

## clusterTrustBundle

A ClusterTrustBundle is a cluster-wide object that holds certificate authorities. The `clusterTrustBundle` source writes them to a file and keeps the file up to date. Stable since v1.37.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: trusting
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: roots
          mountPath: /etc/roots
          readOnly: true
  volumes:
    - name: roots
      projected:
        sources:
          - clusterTrustBundle:
              signerName: example.com/internal-ca
              labelSelector:
                matchLabels:
                  trust: internal
              path: ca.pem
              optional: true
```

Select bundles in one of two ways:

| Selector | How |
|---|---|
| by `name` | exactly one ClusterTrustBundle |
| by `signerName` | all bundles of that signer; a `labelSelector` narrows them, and an **absent** selector matches nothing (an empty `{}` matches all) |

The kubelet merges the selected bundles into one file, removes duplicate certificates and normalises the PEM (comments and headers are dropped, and the order can change). If nothing matches, the Pod does not start, unless you set `optional: true`, in which case the file is empty.

## podCertificate

A `podCertificate` source gives the Pod its own key pair and a certificate for it, to use as a TLS client or server. The kubelet generates the private key, asks a **signer** for a certificate, writes the files and renews them before they expire. Stable since v1.37. The Pod does not start until the certificate is issued.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: mesh-member
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: identity
          mountPath: /etc/identity
          readOnly: true
  volumes:
    - name: identity
      projected:
        sources:
          - podCertificate:
              signerName: example.com/mesh
              keyType: ECDSAP256
              maxExpirationSeconds: 86400
              credentialBundlePath: credentials.pem
```

| Field | Meaning |
|---|---|
| `signerName` | which signer issues the certificate; a signer may refuse Pods it does not accept |
| `keyType` | `ED25519`, `ECDSAP256`, `ECDSAP384`, `ECDSAP521`, `RSA3072` or `RSA4096` |
| `maxExpirationSeconds` | longest lifetime you accept; default 86400, between 3600 and 7862400; built-in signers cap it at 86400 |
| `credentialBundlePath` | one PEM file: the private key first, then the certificate chain |
| `keyPath`, `certificateChainPath` | the key and the chain in separate files |
| `userAnnotations` | extra hints for the signer, with domain-prefixed keys |

Prefer `credentialBundlePath`. The kubelet replaces files atomically, so one file is always consistent, but two separate reads can straddle a rotation and give a key that does not match its certificate. The application must also reload the file when it changes (with inotify or polling).

> **Key idea:** A `projected` volume puts several sources into one directory: `configMap`, `secret` and `downwardAPI` data, plus tokens, trust bundles and Pod certificates that the kubelet refreshes for you. The app must re-read those files, and `subPath` mounts of them never update.
