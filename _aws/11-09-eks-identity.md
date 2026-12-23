---
title: "EKS identity"
order: 9
level: containers
summary: "The two identity directions in EKS: who may call the Kubernetes API, through access entries, and which AWS permissions a pod gets, through Pod Identity or IRSA."
topics: ["access entries", "Pod Identity", "IRSA", "node role"]
takeaways:
  - "Access entries map IAM principals to Kubernetes permissions through the EKS API; they replace the `aws-auth` ConfigMap."
  - "Set the authentication mode to `API_AND_CONFIG_MAP` to migrate, then `API`; you cannot go back to a mode without API."
  - "Pod Identity gives a pod a role through an association, with no OIDC provider and no annotation in the cluster."
  - "IRSA trusts the cluster's OIDC provider and pins the role to one service account with the `sub` condition."
  - "The node role only pulls images and joins the cluster; application permissions belong on a pod-level role."
---

## Two directions

Identity in EKS goes two ways, and mixing them up is a common confusion.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 232" role="img" aria-label="Two flows. Top: a person or pipeline with an IAM identity calls the Kubernetes API of the EKS cluster; an access entry maps the IAM principal to an access policy, and Kubernetes RBAC decides the request. Bottom: a pod with a service account asks for AWS credentials; Pod Identity or IRSA exchanges the service account identity for a role and returns temporary credentials for calls to services such as S3.">
    <defs><marker id="a1109-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="360" y="12">into the cluster</text>
    <g class="node node--muted"><rect x="1" y="26" width="160" height="56" rx="8" /><text x="81" y="46">IAM principal</text><text x="81" y="66">person or CI role</text></g>
    <path class="edge" d="M161 54H231" marker-end="url(#a1109-head)" />
    <g class="node node--call"><rect x="231" y="26" width="200" height="56" rx="8" /><text x="331" y="46">access entry</text><text x="331" y="66">+ access policy</text></g>
    <path class="edge" d="M431 54H501" marker-end="url(#a1109-head)" />
    <g class="node node--ok"><rect x="501" y="26" width="218" height="56" rx="8" /><text x="610" y="46">Kubernetes API</text><text x="610" y="66">RBAC decides</text></g>
    <text class="edge-label" x="360" y="122">out to AWS</text>
    <g class="node node--muted"><rect x="1" y="136" width="160" height="56" rx="8" /><text x="81" y="156">pod</text><text x="81" y="176">service account</text></g>
    <path class="edge" d="M161 164H231" marker-end="url(#a1109-head)" />
    <g class="node node--call"><rect x="231" y="136" width="200" height="56" rx="8" /><text x="331" y="156">Pod Identity or IRSA</text><text x="331" y="176">assume IAM role</text></g>
    <path class="edge" d="M431 164H501" marker-end="url(#a1109-head)" />
    <g class="node node--ok"><rect x="501" y="136" width="218" height="56" rx="8" /><text x="610" y="156">AWS API</text><text x="610" y="176">S3, SQS, secrets</text></g>
  </svg>
  <figcaption>Access entries answer who may use the cluster. Pod Identity and IRSA answer what a pod may do in AWS</figcaption>
</figure>

## Access entries: people into the cluster

Early EKS used the `aws-auth` ConfigMap in `kube-system` to map IAM roles to Kubernetes users and groups. A typo there could lock everyone out, and only someone who already had admin could fix it. **Access entries** move the mapping into the EKS API, so it is an AWS resource with IAM permissions, CloudTrail entries and no cluster access needed to repair it.

Each entry names an IAM principal and gives it permissions in one or both ways: attach an **access policy** (a managed set of Kubernetes permissions) or put the principal in Kubernetes **groups** that your own RBAC bindings refer to.

| Access policy | Roughly |
|---|---|
| `AmazonEKSClusterAdminPolicy` | full control of the cluster |
| `AmazonEKSAdminPolicy` | admin within the scope, but not cluster-wide objects like nodes |
| `AmazonEKSEditPolicy` | read and write most objects, not roles |
| `AmazonEKSViewPolicy` | read-only |

The scope of an association is the whole cluster or a list of namespaces. The cluster needs the right **authentication mode**:

| Mode | Source of mappings |
|---|---|
| `CONFIG_MAP` | the `aws-auth` ConfigMap only (legacy) |
| `API_AND_CONFIG_MAP` | access entries first, the ConfigMap as a fallback |
| `API` | access entries only |

You may move toward `API` but not back to a mode that lacks it. A safe migration: switch to `API_AND_CONFIG_MAP`, create an entry for every principal in the ConfigMap, test, then switch to `API`.

```
aws eks update-cluster-config \
  --name shop \
  --access-config authenticationMode=API_AND_CONFIG_MAP

aws eks create-access-entry \
  --cluster-name shop \
  --principal-arn arn:aws:iam::123456789012:role/shop-developers

aws eks associate-access-policy \
  --cluster-name shop \
  --principal-arn arn:aws:iam::123456789012:role/shop-developers \
  --policy-arn arn:aws:eks::aws:cluster-access-policy/AmazonEKSEditPolicy \
  --access-scope type=namespace,namespaces=shop
```

Then the person writes a kubeconfig entry that calls `aws eks get-token` to authenticate, with the command `aws eks update-kubeconfig --name shop --region eu-central-1`. Nodes get their own entries: for managed node groups, Auto Mode and Fargate, EKS creates them for you, and for self-managed nodes you create one of type `EC2_LINUX`.

Give CI a role with only the namespace it deploys to and the edit policy, not the cluster admin policy. The admin policy is for the platform team and a break-glass role. Also, the identity that **creates** a cluster can get admin by default (`bootstrapClusterCreatorAdminPermissions`); decide on purpose whether to keep that.

## Pod Identity: roles for pods

A pod must not use the node role. Every pod on the node would share one set of permissions, and a compromised pod could use the node's. The AWS-native fix is a role per **Kubernetes service account**. There are two mechanisms, and new work should start with Pod Identity.

With **EKS Pod Identity**, the EKS Pod Identity Agent runs as a DaemonSet on each Linux EC2 node. Pods get an environment variable that points to the agent, and the AWS SDK's default credential chain calls it. The agent asks the EKS Auth service for credentials of the role you associated with the service account. Setup has three pieces. First, install the agent add-on with `aws eks create-addon --cluster-name shop --addon-name eks-pod-identity-agent`. Second, create a role with a trust policy for the EKS service:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "pods.eks.amazonaws.com" },
      "Action": ["sts:AssumeRole", "sts:TagSession"]
    }
  ]
}
```

Third, create an association from cluster, namespace and service account to the role:

```
aws eks create-pod-identity-association \
  --cluster-name shop \
  --namespace shop \
  --service-account api \
  --role-arn arn:aws:iam::123456789012:role/shop-api-pod
```

The role's permissions policy is ordinary IAM: allow `s3:GetObject` on one bucket prefix and nothing else. The same role can serve many clusters because its trust policy does not name a cluster. Pods started before the association may need a restart to pick it up. Pod Identity does not work for Fargate pods, and the credentials from the agent carry tags (cluster, namespace, service account) that you can use in IAM conditions for attribute-based access control.

## IRSA: the older way

**IAM Roles for Service Accounts** use the cluster as an OpenID Connect identity provider. Kubernetes issues each pod a signed token; AWS STS accepts it if you registered the cluster's OIDC issuer in IAM and the role's trust policy names the service account:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::123456789012:oidc-provider/oidc.eks.eu-central-1.amazonaws.com/id/EXAMPLED539D4633E53DE1B71EXAMPLE"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "oidc.eks.eu-central-1.amazonaws.com/id/EXAMPLED539D4633E53DE1B71EXAMPLE:sub": "system:serviceaccount:shop:api",
          "oidc.eks.eu-central-1.amazonaws.com/id/EXAMPLED539D4633E53DE1B71EXAMPLE:aud": "sts.amazonaws.com"
        }
      }
    }
  ]
}
```

The `sub` condition is the important line. Without it, any service account in the cluster can assume the role. The service account carries an annotation with the role ARN, and a webhook adds the token and environment variables to pods that use it.

| | Pod Identity | IRSA |
|---|---|---|
| Trust policy names | the `pods.eks.amazonaws.com` service | the cluster's OIDC provider and the exact service account |
| Per-cluster setup in IAM | none | an OIDC provider per cluster, and a trust policy edit per cluster |
| Link between pod and role | an association in the EKS API | an annotation on the service account |
| Works on Fargate | no | yes |
| Works outside EKS | no | yes (the same OIDC pattern is used by CI systems) |
| Limits to watch | associations per cluster | OIDC providers per account, trust policy size |

Use IRSA for Fargate pods or other clusters that must share the pattern, and Pod Identity for the rest. The security side of both is in [workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}).

## The node role

The nodes themselves still have an instance profile (the idea from the Roles module of this course). The managed policy for worker nodes lets the kubelet describe the instance and join the cluster, and the container registry read policy lets it pull images: `ecr:GetAuthorizationToken`, `BatchCheckLayerAvailability`, `GetDownloadUrlForLayer` and `BatchGetImage`. That is the whole job. Keep application permissions off the node role, and block pod access to the instance metadata service (or set the hop limit to 1) so a pod cannot borrow the node's credentials.

> **Key idea:** people get into the cluster through access entries, pods get into AWS through a role tied to their service account, and the node role stays small; keep the three separate and no pod inherits more than it was given.
