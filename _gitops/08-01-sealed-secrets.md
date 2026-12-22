---
title: "Sealed Secrets"
order: 1
level: argo-advanced
summary: "Encrypt a Secret so the ciphertext is safe in Git and only the cluster can open it."
topics: ["Sealed Secrets", "kubeseal", "secrets"]
takeaways:
  - "A Secret is only base64, so commit ciphertext or a reference, never the plain file."
  - "`kubeseal` encrypts with the controller's public certificate; only the controller in that cluster can decrypt."
  - "Strict scope is the default and ties the sealed file to one name and namespace; widen only when you must."
  - "Back up the sealing key Secrets, because losing them makes every sealed file unreadable."
  - "Renewing the key does not re-encrypt files or hide a leak; rotate the real passwords too."
---

## The problem

GitOps says Git holds the truth. A Kubernetes `Secret` is only base64, so you cannot commit it. Argo CD's own [secret management page](https://argo-cd.readthedocs.io/en/stable/operator-manual/secret-management/) names two safe patterns: keep **ciphertext** in Git (this module), or keep only a **reference** in Git ([next module]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %})).

## How it works

Sealed Secrets has two parts:

| Part | Where | Job |
|---|---|---|
| controller | in the cluster | owns a key pair, decrypts `SealedSecret` objects into `Secret` objects |
| `kubeseal` | your laptop or CI | encrypts with the controller's **public** certificate |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 166" role="img" aria-label="Top row, left to right: a plain Secret on the laptop is turned into a SealedSecret by kubeseal and pushed to the Git repository. Bottom row, right to left: Argo CD pulls from Git and applies the SealedSecret, the Sealed Secrets controller decrypts it with its private key and creates the real Secret in the cluster.">
    <defs><marker id="g0801-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 21H291" marker-end="url(#g0801-arrow)" />
    <path class="edge" d="M471 21H581" marker-end="url(#g0801-arrow)" />
    <path class="edge" d="M671 41V121" marker-end="url(#g0801-arrow)" />
    <path class="edge" d="M581 141H471" marker-end="url(#g0801-arrow)" />
    <path class="edge" d="M291 141H181" marker-end="url(#g0801-arrow)" />
    <text class="edge-label" x="236" y="13">kubeseal</text>
    <text class="edge-label" x="526" y="13">git push</text>
    <text class="edge-label" x="716" y="86">pulls</text>
    <text class="edge-label" x="526" y="133">applies</text>
    <text class="edge-label" x="236" y="133">unseals</text>
    <g class="node node--muted"><rect x="1" y="1" width="180" height="40" rx="8" /><text x="91" y="21">plain Secret</text></g>
    <g class="node node--proc"><rect x="291" y="1" width="180" height="40" rx="8" /><text x="381" y="21">SealedSecret</text></g>
    <g class="node node--ok"><rect x="581" y="1" width="180" height="40" rx="8" /><text x="671" y="21">Git repo</text></g>
    <g class="node node--proc"><rect x="581" y="121" width="180" height="40" rx="8" /><text x="671" y="141">Argo CD</text></g>
    <g class="node node--call"><rect x="291" y="121" width="180" height="40" rx="8" /><text x="381" y="141">controller</text></g>
    <g class="node node--ok"><rect x="1" y="121" width="180" height="40" rx="8" /><text x="91" y="141">Secret</text></g>
  </svg>
  <figcaption>Only the controller in the cluster holds the key that opens a SealedSecret</figcaption>
</figure>

Argo CD never sees the plain value. It only syncs a custom resource, and the controller does the rest. Check the [Sealed Secrets README](https://github.com/bitnami/sealed-secrets) for the current release: the project now lives at `bitnami/sealed-secrets` (it was `bitnami-labs`).

## Install the controller

Use the Helm chart hosted in the project repository. The chart names the controller `sealed-secrets`, but `kubeseal` looks for `sealed-secrets-controller` in `kube-system`, so set the name:

```
helm repo add sealed-secrets https://bitnami.github.io/sealed-secrets
helm install sealed-secrets -n kube-system \
  --set-string fullnameOverride=sealed-secrets-controller \
  sealed-secrets/sealed-secrets
```

In a GitOps setup you would rather install it with an Argo CD `Application` that points at the chart ([Helm integration]({{ site.baseurl }}{% link _gitops/07-04-argo-helm.md %})). Install `kubeseal` from your package manager (`brew install kubeseal`).

## Seal a Secret

Build the Secret locally without creating it, then pipe it through `kubeseal`:

```
kubectl create secret generic db-login \
  --from-literal=user=app --from-literal=pass=s3cret \
  --dry-run=client -o yaml \
  | kubeseal -o yaml > db-login-sealed.yaml
```

The result is a `SealedSecret` (API group `bitnami.com/v1alpha1`) with an encrypted `spec.encryptedData` per key. Commit that file next to your manifests and let Argo CD sync it as any other resource ([first application]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %})). Never commit the plain file.

Without cluster access, fetch the certificate once and seal offline:

```
kubeseal --fetch-cert > pub-cert.pem
kubeseal --cert pub-cert.pem -o yaml < secret.yaml > sealed.yaml
```

## Scopes

The name and namespace are part of the encryption. A sealed secret copied to another namespace will not open.

| Scope | Flag | Rule |
|---|---|---|
| strict (default) | none | same name and same namespace |
| namespace-wide | `--scope namespace-wide` | any name, same namespace |
| cluster-wide | `--scope cluster-wide` | any name, any namespace |

Prefer strict. Widen only when you must.

## Keys and rotation

- The controller creates a new sealing key about every 30 days. Old keys are kept, so old sealed files still open.
- Renewing the key does **not** re-encrypt your files and does not hide a leak. If a private key leaks, rotate the real passwords too.
- **Back up the key Secrets** (label `sealedsecrets.bitnami.com/sealed-secrets-key`). Lose them with the cluster and every sealed file is unreadable.

More on rotation in [rotation]({{ site.baseurl }}{% link _ctr/13-05-rotation.md %}); the general picture of secret stores is in [external stores]({{ site.baseurl }}{% link _ctr/13-04-external-stores.md %}). The same idea with a different tool is SOPS, covered in the Flux part ([SOPS]({{ site.baseurl }}{% link _gitops/10-02-sops.md %})).

> **Note:** Sealed Secrets is one cluster, one key pair. To deploy the same secret to three clusters you seal it three times, once per cluster certificate.

> **Key idea:** Encrypt with the cluster's public key before you commit; only the controller inside that cluster holds the key to open it, so Git can hold the file safely.
