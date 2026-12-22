---
title: "Workload identity"
order: 5
level: authn
summary: "Giving Pods cloud access without static keys: federate the service-account token with EKS Pod Identity and IRSA, GKE Workload Identity and Azure Workload Identity, and what to restrict."
topics: ["IRSA", "Pod Identity", "workload identity", "federation"]
takeaways:
  - "Do not store cloud keys in Secrets; federate the Pod's service-account token for short-lived credentials on one role."
  - "IRSA, EKS Pod Identity, GKE Workload Identity Federation and AKS Workload Identity all work this way."
  - "Pin the exact subject (`system:serviceaccount:NS:NAME`) in the trust policy; a wildcard lets any ServiceAccount assume the role."
  - "Whoever can create Pods or ServiceAccounts in the namespace can use the role, so protect those verbs."
  - "Block the node metadata path, use one role per workload, and alert on roles assumed by unexpected subjects."
---

## The problem: cloud keys in Secrets

A Pod often needs the cloud: read an object store bucket, write to a queue, fetch a secret. The old way is an access key in a Kubernetes Secret or an environment variable. It is long-lived, copied into many places, shared by every Pod of an application, and it appears in the first attacker's `env` output. Or the Pod just reaches the **node's** instance role through the metadata endpoint, which gives every Pod on the node the node's permissions (see the Running containers and Hosts sections for blocking that).

**Workload identity** removes the static key. The Pod proves who it is with its service-account token; the cloud's token service checks that proof and returns **short-lived cloud credentials** for one specific role.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="A Pod holds a projected service account token with the audience of the cloud token service. The Pod or its SDK sends the token to the cloud security token service. The cloud service checks the token signature against the cluster's published issuer keys and checks that the subject, namespace and service account name, is allowed to assume the role. If so it returns short-lived cloud credentials, which the Pod uses to call the cloud API, for example a storage bucket.">
    <defs><marker id="wi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="60" width="150" height="60" rx="8" /><text x="76" y="82">Pod</text><text x="76" y="102">SA token</text></g>
    <g class="node node--call"><rect x="271" y="60" width="200" height="60" rx="8" /><text x="371" y="82">cloud token</text><text x="371" y="102">service (STS)</text></g>
    <path class="edge" d="M151 90H271" marker-end="url(#wi-head)" />
    <text class="edge-label" x="211" y="80">exchange</text>
    <g class="node node--muted"><rect x="271" y="150" width="200" height="40" rx="8" /><text x="371" y="170">cluster issuer keys</text></g>
    <path class="edge" d="M371 150V120" marker-end="url(#wi-head)" />
    <text class="edge-label" x="441" y="140">verify</text>
    <path class="edge" d="M471 90H591" marker-end="url(#wi-head)" />
    <text class="edge-label" x="531" y="80">role OK?</text>
    <g class="node node--ok"><rect x="591" y="60" width="168" height="60" rx="8" /><text x="675" y="82">temporary</text><text x="675" y="102">credentials</text></g>
    <path class="edge" d="M675 60V30H76V60" marker-end="url(#wi-head)" />
    <text class="edge-label" x="375" y="22">use for the cloud API, expire in about an hour</text>
  </svg>
  <figcaption>The cloud trusts the cluster's signing keys and a name match, so no cloud secret is stored anywhere in the cluster</figcaption>
</figure>

## The four main implementations

| Platform | Mechanism | The trust rule lives in |
|---|---|---|
| **EKS, IRSA** (IAM Roles for Service Accounts) | the cluster's OIDC issuer is registered in IAM as an identity provider; a Pod gets a projected token with audience `sts.amazonaws.com` and an annotation on the ServiceAccount names the role; the SDK calls `AssumeRoleWithWebIdentity` | the IAM role's **trust policy**: issuer, `sub` equal to `system:serviceaccount:<ns>:<name>`, `aud` |
| **EKS, Pod Identity** | an agent runs on each node and hands credentials to Pods; you create an association (cluster, namespace, ServiceAccount, role) in the EKS API, no OIDC provider to register per cluster | the association plus the role's trust policy for the EKS service principal |
| **GKE, Workload Identity Federation for GKE** | the cluster's workload pool is `PROJECT.svc.id.goog`; a Kubernetes ServiceAccount is granted IAM roles directly or impersonates a Google service account | IAM bindings naming the Kubernetes ServiceAccount principal |
| **AKS, Azure Workload Identity** | the cluster issuer is federated to a Microsoft Entra application or managed identity through a **federated credential**; a Pod labelled for it gets a projected token the SDK exchanges | the federated credential's issuer, subject and audience |

The older per-pod identity add-ons (kube2iam, kiam, Azure AD Pod Identity) intercepted the metadata service and are deprecated or retired: if you still meet them in an old cluster, plan to replace them.

IRSA ServiceAccount example (the shape is the same everywhere: the account carries the pointer, the **cloud** holds the rule):

```
apiVersion: v1
kind: ServiceAccount
metadata:
  name: uploader
  namespace: shop
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::111122223333:role/shop-uploader
```

and the trust policy of that role, which is the real access control:

```
{
  "Effect": "Allow",
  "Principal": {"Federated": "arn:aws:iam::111122223333:oidc-provider/oidc.eks.eu-west-1.amazonaws.com/id/EXAMPLE"},
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {"StringEquals": {
    "oidc.eks.eu-west-1.amazonaws.com/id/EXAMPLE:sub": "system:serviceaccount:shop:uploader",
    "oidc.eks.eu-west-1.amazonaws.com/id/EXAMPLE:aud": "sts.amazonaws.com"
  }}
}
```

(ARNs and account numbers are placeholders.)

## What to get right

- **Pin the subject.** A trust policy that matches only the issuer, or a wildcard like `system:serviceaccount:*:*`, lets **any** ServiceAccount in the cluster assume the role. Name the exact namespace and account.
- **One role per workload**, least privilege in the cloud policy, as with RBAC in the cluster. Do not reuse one wide role for a whole namespace.
- **Who can create Pods or ServiceAccounts in the namespace can use the role.** Cloud access follows Kubernetes RBAC: protect `create pods`, `create serviceaccounts` and ServiceAccount annotation edits. A tenant that can annotate a ServiceAccount with another tenant's role fails only because of the trust-policy subject.
- **Block the node metadata path** for Pods that do not need it (hop limit, network policy, IMDSv2 on AWS), so a stolen Pod cannot fall back to the node's role.
- **Separate clusters, separate trust.** Give each cluster its own issuer entry and role scope, so a compromised dev cluster cannot assume production roles.
- **Log both sides.** Cluster audit shows ServiceAccount creation; the cloud's trail (CloudTrail, Cloud Audit Logs, Entra sign-in logs) shows role assumptions with the subject. Alert on a role assumed by an unexpected subject.
- The same federation works for **CI**: a pipeline gets an OIDC token and exchanges it for cloud access, no stored deploy keys. See the Supply chain section for build identities.

The same idea works for secrets managers inside the cluster: Vault, for example, can verify the Pod's token (audience `vault`) and return a short-lived secret. That is the Secrets section.

> **Note:** with workload identity the weakest link moves to the ServiceAccount token and who can create Pods, so the earlier module (bound tokens, automount off for everything that does not need cloud access) still applies. A Pod that needs the cloud role needs the token; a Pod that does not should not have the token.

> **Key idea:** do not put cloud keys in the cluster: federate the Pod's short-lived service-account token to a cloud role whose trust rule names the exact namespace and ServiceAccount, and treat "who may create Pods there" as "who may use that role".
