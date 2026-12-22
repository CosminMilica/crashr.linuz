---
title: "External Secrets"
order: 2
level: argo-advanced
summary: "Keep only a reference in Git and let the External Secrets Operator copy the value from Vault or a cloud store."
topics: ["External Secrets", "Vault", "ESO"]
takeaways:
  - "With External Secrets Git holds only an `ExternalSecret` that says which key to fetch from which store."
  - "The platform team owns the `SecretStore`; the app team commits the `ExternalSecret` next to the app."
  - "Use `apiVersion: external-secrets.io/v1`; the book's `v1beta1` is old."
  - "With ESO you rotate in the store and it refreshes; with Sealed Secrets you re-seal and commit."
  - "Do not inject secrets while Argo CD renders manifests, since the output is cached in plain text in Redis."
---

## Reference instead of ciphertext

With External Secrets you commit **no secret material at all**, not even encrypted. Git holds an `ExternalSecret` that says "fetch key X from store Y". The External Secrets Operator (ESO) reads the store and writes a normal `Secret`. This is the style Argo CD's [documentation recommends](https://argo-cd.readthedocs.io/en/stable/operator-manual/secret-management/): secrets are filled in **on the destination cluster**, not by Argo CD.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 146" role="img" aria-label="Top row: a Git repository holds an ExternalSecret that contains only references. Argo CD syncs it into the cluster. Bottom row: the External Secrets Operator watches the ExternalSecret, reads the value from the external store through the SecretStore, and writes a normal Kubernetes Secret.">
    <defs><marker id="g0802-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 21H291" marker-end="url(#g0802-arrow)" />
    <path class="edge" d="M471 21H581" marker-end="url(#g0802-arrow)" />
    <path class="edge" d="M671 41V71H381V101" marker-end="url(#g0802-arrow)" />
    <path class="edge" d="M471 121H581" marker-end="url(#g0802-arrow)" />
    <path class="edge" d="M291 121H181" marker-end="url(#g0802-arrow)" />
    <text class="edge-label" x="236" y="13">pulls</text>
    <text class="edge-label" x="526" y="13">applies</text>
    <text class="edge-label" x="526" y="113">reads</text>
    <text class="edge-label" x="236" y="113">writes</text>
    <text class="edge-label" x="525" y="63">watches</text>
    <g class="node node--ok"><rect x="1" y="1" width="180" height="40" rx="8" /><text x="91" y="21">Git repo</text></g>
    <g class="node node--proc"><rect x="291" y="1" width="180" height="40" rx="8" /><text x="381" y="21">Argo CD</text></g>
    <g class="node node--proc"><rect x="581" y="1" width="180" height="40" rx="8" /><text x="671" y="21">ExternalSecret</text></g>
    <g class="node node--call"><rect x="291" y="101" width="180" height="40" rx="8" /><text x="381" y="121">ESO controller</text></g>
    <g class="node node--muted"><rect x="581" y="101" width="180" height="40" rx="8" /><text x="671" y="121">Vault or cloud</text></g>
    <g class="node node--ok"><rect x="1" y="101" width="180" height="40" rx="8" /><text x="91" y="121">Secret</text></g>
  </svg>
  <figcaption>Git holds only a pointer; the value lives in the external store and is copied into the cluster</figcaption>
</figure>

## The two objects

| Object | Who owns it | Says |
|---|---|---|
| `SecretStore` (namespaced) or `ClusterSecretStore` | platform team | where the store is and how to log in |
| `ExternalSecret` | app team, lives in Git | which keys to copy and what the Secret looks like |

Both use `apiVersion: external-secrets.io/v1`. The book shows `v1beta1`: use `v1` today, and check the [ESO docs](https://external-secrets.io/latest/api/externalsecret/) for your version.

## A Vault example

Install ESO with its Helm chart (`external-secrets` repo, namespace `external-secrets`). Then log in to Vault with a Kubernetes service account instead of a stored token:

```yaml
apiVersion: external-secrets.io/v1
kind: SecretStore
metadata:
  name: vault
  namespace: shop
spec:
  provider:
    vault:
      server: "https://vault.example.com"
      path: "secret"
      version: "v2"
      auth:
        kubernetes:
          mountPath: "kubernetes"
          role: "shop"
          serviceAccountRef:
            name: eso-shop
```

The `ExternalSecret` is what you commit next to the app:

```yaml
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: db-login
  namespace: shop
spec:
  refreshInterval: 1h
  secretStoreRef:
    name: vault
    kind: SecretStore
  target:
    name: db-login
  data:
    - secretKey: pass
      remoteRef:
        key: shop/db
        property: password
```

Argo CD syncs the `ExternalSecret`; ESO creates the `db-login` Secret. Use `dataFrom` to copy a whole key instead of one property.

## Fields worth knowing

| Field | Effect |
|---|---|
| `refreshPolicy` | `Periodic` (default), `OnChange` or `CreatedOnce` |
| `refreshInterval` | how often a periodic refresh reads the store |
| `target.creationPolicy` | `Owner` (default) deletes the Secret with the ExternalSecret; `Orphan` keeps it |
| `target.template` | build config files or other Secret types from the values |

> **Note:** Vault 1.21 and later reject Kubernetes-auth roles that have no audience. Give the role one, as the ESO Vault page explains. Prefer the cluster's workload identity over a static token ([workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %})).

## ESO or Sealed Secrets?

| | Sealed Secrets | External Secrets Operator |
|---|---|---|
| What is in Git | ciphertext | a reference only |
| Source of truth | Git | the external store |
| Rotation | re-seal and commit | change it in the store; refreshed automatically |
| Extra system | none | Vault or a cloud secret manager |
| Many clusters | seal once per cluster | one store, all clusters read it |
| Failure mode | lost key means lost secrets | store outage stops refreshes |

See [external stores]({{ site.baseurl }}{% link _ctr/13-04-external-stores.md %}) and [rotation]({{ site.baseurl }}{% link _ctr/13-05-rotation.md %}) for the background. The Flux part shows the same choice ([SOPS and ESO]({{ site.baseurl }}{% link _gitops/10-02-sops.md %})).

## What to avoid

Argo CD "strongly cautions" against injecting secrets while it renders manifests, for example with the Argo CD Vault plugin. Generated manifests are cached in plain text in Redis, secret updates become tied to app syncs, and it clashes with the rendered-manifests pattern. Argo CD still supports it but will not add features for it.

> **Key idea:** Put a pointer in Git and let an operator in the cluster fetch the value; do not make Argo CD handle the secret while it renders manifests.
