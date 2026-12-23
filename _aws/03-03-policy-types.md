---
title: "Policy types"
order: 3
level: iam
summary: "Identity-based and resource-based policies, AWS managed, customer managed and inline policies, versions and size limits, and the policy types that only limit permissions."
topics: ["identity-based", "resource-based", "managed policy", "inline policy"]
takeaways:
  - "Identity-based policies attach to users, groups and roles; resource-based ones attach to a resource and name a principal."
  - "Prefer customer managed policies: reusable, versioned (five versions, instant rollback) and larger than inline ones."
  - "AWS managed policies are convenient but broad, and AWS can change them under you."
  - "Boundaries, SCPs, RCPs and session policies only limit; they never grant on their own."
  - "Cross-account access needs an allow on both sides: the resource's policy and the caller's identity policy."
---

## Two places to attach a policy

A policy has to be attached somewhere before it does anything. The two common places give the two main families.

| | Identity-based policy | Resource-based policy |
|---|---|---|
| Attached to | a user, group or role | a resource: bucket, queue, topic, KMS key, role trust ... |
| Says | what this identity may do | who may use this resource, and how |
| `Principal` element | absent (it is the identity) | required |
| Kinds | managed (AWS or customer) or inline | inline only, there are no managed ones |
| Cross-account | needs a matching resource policy or a role in the other account | can name a principal in another account directly |
| Supported by | all of IAM | only some services; check the service's page |

Example: the shop's API reads images. You can give its role an identity policy that allows `s3:GetObject` on the bucket, or put a bucket policy that names the role as principal. In the same account either one is enough. The Evaluation module of this section explains why.

A role plays two parts: it is an identity, and it is also a resource. Its permission policies are identity-based, and its **trust policy** (who may assume the role) is a resource-based policy. IAM supports only that one kind of resource-based policy, and the next section's Roles module is about it.

<figure class="flow" style="--w: 730px">
  <svg viewBox="-2 -2 734 284" role="img" aria-label="Where policies attach. An identity-based policy is attached to the role shop-api. A resource-based policy is attached to the bucket shop-images-prod and names the role as principal. When the role calls the bucket, AWS evaluates both. An organization policy and a permissions boundary can only reduce what the role may do.">
    <defs><marker id="a0303-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="100" width="190" height="44" rx="6" /><text x="95" y="122">role shop-api</text></g>
    <g class="node node--ok"><rect x="540" y="100" width="190" height="44" rx="6" /><text x="635" y="122">bucket shop-images</text></g>
    <path class="edge" d="M190 122H538" marker-end="url(#a0303-arrow)" />
    <text class="edge-label" x="364" y="114">s3:GetObject</text>
    <g class="node node--proc"><rect x="0" y="6" width="250" height="44" rx="6" /><text x="125" y="28">identity-based policy</text></g>
    <path class="edge" d="M95 50V98" marker-end="url(#a0303-arrow)" />
    <text class="edge-label" x="160" y="80">attached to</text>
    <g class="node node--ok"><rect x="480" y="6" width="250" height="44" rx="6" /><text x="605" y="28">resource-based policy</text></g>
    <path class="edge" d="M635 50V98" marker-end="url(#a0303-arrow)" />
    <text class="edge-label" x="565" y="80">names the role</text>
    <g class="node node--call"><rect x="0" y="206" width="250" height="44" rx="6" /><text x="125" y="228">boundary, SCP, RCP</text></g>
    <path class="edge" d="M95 206V146" marker-end="url(#a0303-arrow)" />
    <text class="edge-label" x="160" y="182">limit only</text>
  </svg>
  <figcaption>Identity policies live on the caller, resource policies on the target; limits only ever reduce</figcaption>
</figure>

## Managed and inline

Identity-based policies come in three shapes.

| | AWS managed | Customer managed | Inline |
|---|---|---|---|
| Created by | AWS | you | you |
| ARN | `arn:aws:iam::aws:policy/Name` | `arn:aws:iam::123456789012:policy/Name` | none, it is part of the identity |
| You can edit it | no | yes | yes |
| Attach to | many identities | many identities | exactly one |
| Versions | AWS handles them | up to five | no versioning |
| Deleted with the identity | no | no | yes |

**AWS managed policies** cover common jobs: `AdministratorAccess` (everything, for the account administrator only), `PowerUserAccess` (everything but IAM and Organizations management), `ReadOnlyAccess`, and service ones such as `AmazonEC2ReadOnlyAccess`. They are a good start but they are written for many customers, so they are broad, and AWS updates them (for example to cover a new service). Every identity that uses one changes with it.

**Customer managed policies** are yours. Start by copying an AWS managed policy that is close, then cut it down. A change creates a new **version**; IAM keeps up to five. One version is the default (the active one), and rolling back means setting an older version as default, which takes effect at once.

**Inline policies** make sense when you want a hard one-to-one link, so that nobody can attach it to something else by accident, and when you want it deleted together with the identity. In every other case a managed policy is easier to reuse, review and change in one place.

```
aws iam create-policy --policy-name shop-api-images --policy-document file://shop-api-images.json
aws iam attach-role-policy --role-name shop-api --policy-arn arn:aws:iam::123456789012:policy/shop-api-images
aws iam list-attached-role-policies --role-name shop-api
```

Change it, look at the history, roll back:

```
aws iam create-policy-version --policy-arn arn:aws:iam::123456789012:policy/shop-api-images --policy-document file://shop-api-images-v2.json --set-as-default
aws iam list-policy-versions --policy-arn arn:aws:iam::123456789012:policy/shop-api-images
aws iam set-default-policy-version --policy-arn arn:aws:iam::123456789012:policy/shop-api-images --version-id v1
```

An inline policy is written and read with `put-role-policy` and `list-role-policies` (and the user and group variants). Because an inline policy has no versions, keep its JSON in Git.

The policy JSON files above are what you keep in your repository, and the [Terraform course]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}) covers managing them as code. The role `shop-api` itself is created in the Roles & federation section.

### Limits that bite

| Limit | Default |
|---|---|
| Managed policies attached to one role | 20 (can be raised to 25) |
| Managed policies attached to one user or group | 10 (user: raise to 20; group: fixed) |
| Size of one customer managed policy | 6,144 characters (whitespace is not counted) |
| Total size of a user's inline policies | 2,048 characters |
| Total size of a role's inline policies | 10,240 characters |
| Total size of a group's inline policies | 5,120 characters |
| Role trust policy | 2,048 characters (can be raised to 8,192) |
| Customer managed policies per account | 1,500 (can be raised) |

If a policy hits the size limit, split it by purpose (one for storage, one for the queue) instead of widening wildcards to make it shorter.

## Policies that only limit

Four more policy types never grant anything. They draw an outer line, and a request must be inside every line to succeed.

| Type | Attached to | Limits |
|---|---|---|
| Permissions boundary | one user or role | the most its identity policies can grant |
| Service control policy (SCP) | an organization root, OU or account | what the principals in those accounts may be granted |
| Resource control policy (RCP) | an organization root, OU or account | what may be done to the resources in those accounts |
| Session policy | one session, passed when assuming a role | the permissions of that session |

Others you may see in the list: **VPC endpoint policies** (they restrict what can pass through an endpoint, and the default allows everything), **ACLs** (an older, non-JSON cross-account mechanism that S3 still supports), **AWS RAM resource shares** (sharing a subnet or a transit gateway attachment without writing policies) and **scope-down policies** (to derive narrower credentials from existing temporary ones). The Roles & federation section covers boundaries and session policies in practice, the Accounts & Organizations section covers SCPs and RCPs, and the S3 section covers ACLs.

> **Note:** A permissions boundary does not restrict a resource-based policy that names a user or a role session directly, which is a common surprise. The Evaluation module shows the cases.

## Cross-account access in one rule

If the caller and the resource live in different accounts, IAM evaluates both accounts and both must say yes: the caller's account must allow it with an identity policy, and the resource's account must allow that principal with a resource policy (or a role in the resource's account that the caller assumes). One side alone is not enough. Inside one account, either side is enough.

> **Key idea:** Identity policies say what a caller may do, resource policies say who may use a thing, managed policies beat inline ones for reuse and rollback, and boundaries, SCPs and RCPs only ever shrink what the other policies grant.
