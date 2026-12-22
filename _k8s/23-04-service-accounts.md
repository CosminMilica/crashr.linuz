---
title: "Service accounts"
order: 4
level: access-control
summary: "The identity of a workload: the ServiceAccount object, the default account, short-lived bound tokens, projected volumes, turning the mount off, cross-namespace access and checking tokens."
topics: ["ServiceAccount", "TokenRequest", "projected token", "automountServiceAccountToken"]
takeaways:
  - "Give each workload its own ServiceAccount; a Pod with none runs as the `default` account of its namespace."
  - "Set `automountServiceAccountToken: false` on Pods that never call the API; the Pod field overrides the account's."
  - "Pod tokens are short-lived JWTs from the TokenRequest API, bound to the Pod and invalid once it is deleted."
  - "Avoid `kubernetes.io/service-account-token` Secrets: they never expire and are permanent bearer tokens."
  - "Use TokenReview with an audience to validate tokens; it notices a deleted Pod at once, unlike checking against issuer keys."
---

## An identity for Pods

People come from outside the cluster. Workloads need an identity too, and Kubernetes gives them one it does store: the **ServiceAccount**.

| | ServiceAccount | User or group |
|---|---|---|
| Lives | in the API, as an object | outside the cluster |
| Scope | one namespace | none |
| Meant for | Pods, controllers, automation | people |
| Access decided by | RBAC or another authorizer | RBAC or another authorizer |

A service account is light: creating one is one short manifest, so give every workload its own. Its username in RBAC is `system:serviceaccount:<namespace>:<name>`, for example `system:serviceaccount:shop:web`.

Every namespace gets an account called `default` when it is created, and recreates it if you delete it. It has no permissions beyond the basic discovery rights every authenticated caller receives. A Pod that names no account runs as `default`.

## Use one in three steps

1. Create the account.
2. Grant it permissions with a Role and a RoleBinding (previous module).
3. Name it in the Pod.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: web
  namespace: shop
---
apiVersion: v1
kind: Pod
metadata:
  name: web
  namespace: shop
spec:
  serviceAccountName: web
  containers:
    - name: web
      image: nginx:1.29
      ports:
        - containerPort: 80
```

The kubelet then gets a token for that account from the API server and mounts it in the Pod. Pods that never call the API do not need that credential, and a stolen token is a stolen identity, so turn the mount off for them:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: static-site
  namespace: shop
spec:
  serviceAccountName: web
  automountServiceAccountToken: false
  containers:
    - name: site
      image: nginx:1.29
```

The field exists on the ServiceAccount as well. Setting it on the Pod wins over the account, so a workload that does need the token can still ask for it.

## Where the token comes from

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 174" role="img" aria-label="The kubelet asks the API server for a token through the TokenRequest API and the API server returns a signed, short-lived token. The kubelet mounts the token into the Pod as a projected volume. The application in the Pod reads the token file and sends it as a bearer token to the API server, which checks it.">
    <defs><marker id="acc4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H261" marker-end="url(#acc4-head)" />
    <path class="edge" d="M261 70H141" marker-end="url(#acc4-head)" />
    <path class="edge" d="M71 85V125" marker-end="url(#acc4-head)" />
    <path class="edge" d="M141 145H261" marker-end="url(#acc4-head)" />
    <path class="edge" d="M341 125V85" marker-end="url(#acc4-head)" />
    <text class="edge-label" x="201" y="30">TokenRequest</text>
    <text class="edge-label" x="201" y="90">signed token</text>
    <text class="edge-label" x="105" y="110">mount</text>
    <text class="edge-label" x="201" y="135">read</text>
    <text class="edge-label" x="420" y="110">bearer token</text>
    <g class="node node--call"><rect x="1" y="15" width="140" height="70" rx="8" /><text x="71" y="42">kubelet</text><text x="71" y="62">on the node</text></g>
    <g class="node node--call"><rect x="261" y="15" width="160" height="70" rx="8" /><text x="341" y="42">API server</text><text x="341" y="62">signs, checks</text></g>
    <g class="node node--proc"><rect x="1" y="125" width="140" height="40" rx="8" /><text x="71" y="145">token file</text></g>
    <g class="node node--proc"><rect x="261" y="125" width="160" height="40" rx="8" /><text x="341" y="145">app in the Pod</text></g>
  </svg>
  <figcaption>The token is requested, bound to the Pod, mounted and renewed by the kubelet</figcaption>
</figure>

Since Kubernetes 1.22 a Pod's token is not a stored Secret. It is a short-lived JWT, issued through the **TokenRequest** API, **bound** to the Pod: when the Pod is deleted, the token stops working. The kubelet mounts it as a projected volume and renews it before it expires. You can set a different lifetime or audience yourself with a projected volume:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-audience
  namespace: shop
spec:
  serviceAccountName: web
  containers:
    - name: web
      image: nginx:1.29
      volumeMounts:
        - name: api-token
          mountPath: /var/run/secrets/tokens
          readOnly: true
  volumes:
    - name: api-token
      projected:
        sources:
          - serviceAccountToken:
              path: token
              audience: https://billing.example.com
              expirationSeconds: 3600
```

| How to get a token | Lifetime | Verdict |
|---|---|---|
| projected volume (above) | short, renewed by the kubelet | recommended |
| TokenRequest call from your own code, or `kubectl create token web --duration 10m` | short, you renew it | recommended |
| a Secret of type `kubernetes.io/service-account-token` | no expiry | avoid: a permanent bearer token |

Before 1.24 every account had such a permanent Secret created for it, so old guides and old clusters still show them. For an application outside the cluster, prefer a short-lived token, a certificate or OIDC to a stored long-lived token.

## How a token is checked

The API server accepts a token only if all of these hold: the signature is valid, it has not expired, the objects it names (such as the Pod) still exist, it is already valid and its audience is one the server accepts. The audience is a label for the intended receiver: a token made for `https://billing.example.com` is useless against the API server.

If your own service needs to check Kubernetes tokens, use the **TokenReview** API and name the audience you accept. It notices at once that a Pod was deleted, while a check against the issuer's public keys (OIDC discovery) goes on accepting the token until it expires.

> **Note:** Kubelets are limited in the audiences they may request. The `ServiceAccountNodeAudienceRestriction` feature gate is beta since v1.32 and on by default since v1.33. With it, a kubelet can request only audiences that Pods on its own node already use, unless RBAC grants more with the `request-serviceaccounts-token-audience` verb.

## Across namespaces and across clusters

An account lives in one namespace but its permissions need not. A RoleBinding in namespace `maintenance` can name the account `dev/web` as its subject, so Pods of `dev` can read objects in `maintenance` and nowhere else. The binding lives with the data it opens.

For identity beyond the cluster, trust the token's issuer from outside: cloud IAM roles bound to service accounts, a service mesh or a SPIFFE-style identity for Pod-to-Pod calls. The security course covers the cloud side in [workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}) and the token details in [service account tokens]({{ site.baseurl }}{% link _ctr/09-04-service-account-tokens.md %}).

> **Key idea:** Give every workload its own ServiceAccount with only the roles it needs, switch the token mount off where the API is not used, and rely on short-lived, bound tokens instead of stored ones.
