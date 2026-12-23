---
title: "Registry"
order: 1
level: containers
summary: "Amazon ECR from the first push: repository names and URIs, how Docker gets a token, the IAM and repository policies that allow push and pull, and tag immutability."
topics: ["ECR", "docker login", "repository policy", "tag immutability"]
takeaways:
  - "Every account has one private registry per Region; images live in repositories named like `shop/api`."
  - "Docker cannot sign IAM requests: `aws ecr get-login-password` gives a 12-hour token and the user name is always `AWS`."
  - "`ecr:GetAuthorizationToken` must come from an IAM policy on `*`; the layer and image actions can go in either policy type."
  - "Immutable tags make a second push of `1.4.2` fail with `ImageTagAlreadyExistsException`; still deploy by digest."
  - "Create-on-push only works when a repository creation template matches the name."
---

## Registry, repository, image

You need somewhere to keep the container images that ECS and EKS pull. Amazon **ECR** (Elastic Container Registry) is the AWS answer: a managed registry that speaks the normal Docker and OCI protocols, with IAM in front of it. How images are built and why registries matter for security is in [Registries]({{ site.baseurl }}{% link _ctr/03-04-registries.md %}) and the [image pipeline]({{ site.baseurl }}{% link _cicd/12-04-image-pipeline.md %}); this module is the AWS side.

| Term | What it is |
|---|---|
| **Registry** | one private registry per account and Region, created for you; its host name contains both |
| **Repository** | a named collection of images for one application, for example `shop/api`; slashes in the name act as namespaces |
| **Image** | a manifest plus layers, identified by a **digest** (`sha256:...`) and optionally carrying tags |
| **Tag** | a movable label on a digest, like `1.4.2`; one image can have many tags |

The full reference to an image is what the task definition or pod spec contains:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>123456789012</code><small>account ID</small></span>
    <span class="part part--plain"><code>.dkr.ecr.</code><small></small></span>
    <span class="part part--2"><code>eu-central-1</code><small>Region</small></span>
    <span class="part part--plain"><code>.amazonaws.com/</code><small></small></span>
    <span class="part part--3"><code>shop/api</code><small>repository</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--4"><code>1.4.2</code><small>tag</small></span>
  </div>
  <figcaption>An image reference in the shop's account; replace the tag with <code>@sha256:...</code> to name the exact image</figcaption>
</figure>

Always write the full form. A short name like `shop/api` means Docker Hub to Docker and to the ECS agent.

## Create a repository

```
aws ecr create-repository \
  --repository-name shop/api \
  --image-tag-mutability IMMUTABLE \
  --region eu-central-1
```

Decide three things when you create it:

| Setting | Options | Notes |
|---|---|---|
| Tag mutability | `MUTABLE` (default) or `IMMUTABLE` | covered below; you can change it later |
| Encryption | `AES256` (default) or KMS | cannot be changed after the repository exists |
| Scan on push | off or on per repository | better set once for the whole registry, see the next module |

Repositories are cheap and have their own policies, lifecycle rules and metrics, so use one per application image, not one big repository with a tag per service. In Terraform a repository is the resource `aws_ecr_repository`.

> **Note:** a push to a repository that does not exist fails. Docker has no way to create it first. Either create repositories in your infrastructure code, or add a **repository creation template** (next module) to turn on create-on-push for a name prefix. Without a matching template, ECR never creates a repository for a push.

## Getting a token

The Docker CLI has no notion of IAM signing. ECR bridges the gap with a short-lived password: you ask for an **authorization token** with your AWS credentials and hand it to `docker login`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 172" role="img" aria-label="A CI job or developer asks ECR for an authorization token with its IAM credentials. The token is piped into docker login with the user name AWS. Docker then pushes or pulls layers against the registry host, and ECR checks the token and the IAM and repository policies on every call.">
    <defs><marker id="a1101-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="14" width="170" height="56" rx="8" /><text x="86" y="34">CI job</text><text x="86" y="54">IAM role</text></g>
    <path class="edge" d="M171 42H290" marker-end="url(#a1101-head)" />
    <text class="edge-label" x="230" y="30">login</text>
    <g class="node node--call"><rect x="290" y="14" width="160" height="56" rx="8" /><text x="370" y="34">ECR API</text><text x="370" y="54">12 h token</text></g>
    <path class="edge" d="M370 70V108" marker-end="url(#a1101-head)" />
    <text class="edge-label" x="440" y="94">token</text>
    <g class="node node--proc"><rect x="1" y="108" width="170" height="56" rx="8" /><text x="86" y="128">docker login</text><text x="86" y="148">user AWS</text></g>
    <path class="edge" d="M171 136H290" marker-end="url(#a1101-head)" />
    <text class="edge-label" x="230" y="124">push / pull</text>
    <g class="node node--ok"><rect x="290" y="108" width="450" height="56" rx="8" /><text x="515" y="128">123456789012.dkr.ecr.eu-central-1...</text><text x="515" y="148">checks token plus IAM and repo policy</text></g>
  </svg>
  <figcaption>The token only proves who you are; what you may do still comes from policies</figcaption>
</figure>

```
aws ecr get-login-password --region eu-central-1 \
  | docker login --username AWS --password-stdin \
    123456789012.dkr.ecr.eu-central-1.amazonaws.com

docker build -t 123456789012.dkr.ecr.eu-central-1.amazonaws.com/shop/api:1.4.2 .
docker push 123456789012.dkr.ecr.eu-central-1.amazonaws.com/shop/api:1.4.2
```

| Token | How you get it | Valid |
|---|---|---|
| **Regional** | `aws ecr get-login-password` (the `GetAuthorizationToken` API) | 12 hours, in the Region that issued it |
| **Global** | `aws signin create-bearer-token` with `--resource ecr.amazonaws.com` (needs `signin:CreateBearerToken`) | 12 hours by default, shorter on request (minimum 5 minutes), all Regions of the partition |

Most pipelines use the regional token. Log in once per registry host, and once per Region if you push to several. The ECR credential helper for Docker is an alternative that fetches tokens on demand (it does not support MFA). Where the credentials of the job come from, with no stored key, is the topic of the OIDC for CI module in the Roles & federation section.

> **Note:** the token has exactly the permissions of the IAM identity that asked for it. A stolen token is limited to 12 hours, but it is still a full push credential for that time, so keep it out of build logs and do not bake it into images.

## Who may push and pull

Access to a repository is decided by two policy types that you already know from the IAM section: the **identity policy** on the caller and the **repository policy** on the repository (a resource-based policy). In one account, an allow in either is enough, and an explicit deny in either wins. Across accounts, both sides must allow it, as in the cross-account module of the Roles & federation section.

One action behaves differently: `ecr:GetAuthorizationToken` has no repository to point at, so it must be allowed in an IAM policy, with `"Resource": "*"`. Every login starts with it.

| Job | Actions on the repository ARN |
|---|---|
| **Pull** (ECS execution role, EKS node role, deploy jobs) | `ecr:BatchGetImage`, `ecr:GetDownloadUrlForLayer` (plus `ecr:BatchCheckLayerAvailability` for EKS nodes) |
| **Push** (the CI role) | `ecr:BatchCheckLayerAvailability`, `ecr:InitiateLayerUpload`, `ecr:UploadLayerPart`, `ecr:CompleteLayerUpload`, `ecr:PutImage` (and `ecr:BatchGetImage`) |

A push-only policy for the CI role of the shop, scoped to one repository:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "Login",
      "Effect": "Allow",
      "Action": "ecr:GetAuthorizationToken",
      "Resource": "*"
    },
    {
      "Sid": "PushShopApi",
      "Effect": "Allow",
      "Action": [
        "ecr:BatchCheckLayerAvailability",
        "ecr:InitiateLayerUpload",
        "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload",
        "ecr:PutImage",
        "ecr:BatchGetImage"
      ],
      "Resource": "arn:aws:ecr:eu-central-1:123456789012:repository/shop/api"
    }
  ]
}
```

Keep push and pull apart: CI pushes, runtimes only pull. The AWS managed policies (`AmazonEC2ContainerRegistryReadOnly`, `AmazonEC2ContainerRegistryPowerUser` and `AmazonEC2ContainerRegistryFullAccess`) are broad (all repositories), so use them for experiments and write your own for production.

### A repository policy for another account

When the production account pulls from a registry in the shared tooling account, the repository carries a policy that names the other account:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ProdAccountPull",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
      "Action": [
        "ecr:BatchGetImage",
        "ecr:GetDownloadUrlForLayer",
        "ecr:BatchCheckLayerAvailability"
      ]
    }
  ]
}
```

```
aws ecr set-repository-policy \
  --repository-name shop/api \
  --policy-text file://repo-policy.json
```

The principal `...:root` means "that account", and the account's own IAM policies then decide which of its roles may use it. The other account's roles need the matching `ecr:` actions in their identity policies too. An alternative to cross-account pulls is replication into the account that runs the workload, shown in the next module.

## Tags move, digests do not

A tag is a pointer. If the pipeline pushes `1.4.2` today and again next week after a rebuild, the tag now points at a different image, and two tasks of the same service can run different code. **Tag immutability** closes that hole:

| Mutability | Push of an existing tag | Use for |
|---|---|---|
| `MUTABLE` (default) | succeeds and moves the tag | pull-through cache repositories, which ECR must be able to refresh |
| `IMMUTABLE` | fails with `ImageTagAlreadyExistsException` | your own application images |
| `IMMUTABLE_WITH_EXCLUSION` | fails, except for tags that match an exclusion filter | you want `latest` or `dev` to stay movable |

Immutability applies to every tag in the repository at once, unless you add exclusion filters (wildcards like `dev-*`). Change it any time:

```
aws ecr put-image-tag-mutability \
  --repository-name shop/api \
  --image-tag-mutability IMMUTABLE
```

Tag with the Git commit or a version number from the pipeline, never rely on `latest`, and let the deployment resolve the tag to a digest (see the Deployments module). To find the digest of a tag:

```
aws ecr describe-images \
  --repository-name shop/api \
  --image-ids imageTag=1.4.2 \
  --query 'imageDetails[0].imageDigest' \
  --output text
```

## Limits worth knowing

| Limit | Default |
|---|---|
| Repositories per registry per Region | 100,000 (adjustable) |
| Images per repository | 100,000 (adjustable) |
| Tags per image | 1,000 |
| Size of one layer | 52,000 MiB |
| `PutImage` requests | 10 per second per Region (adjustable) |

The request rates matter when a big fleet starts at once: a burst of nodes pulling the same image calls `BatchGetImage` and `GetDownloadUrlForLayer` once per node. Pull from the same Region as the workload, and read the ECR usage metrics if you see throttling.

> **Key idea:** a repository is one name per application, a login is a 12-hour token for an IAM identity, access is IAM plus an optional repository policy, and immutable tags with digests keep "1.4.2" meaning one image.
