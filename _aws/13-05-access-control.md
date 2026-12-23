---
title: "Access control"
order: 5
level: s3
summary: "Who can reach a bucket: private by default, identity and bucket policies, bucket versus object ARNs, Block Public Access, Object Ownership and ACLs, access points, and a 403 checklist."
topics: ["bucket policy", "Block Public Access", "Object Ownership", "access points"]
takeaways:
  - "Buckets are private; in one account either an identity policy or a bucket policy allows access, across accounts both must."
  - "`s3:ListBucket` targets the bucket ARN and `s3:GetObject` targets `bucket/*`; mixing them up is the classic AccessDenied."
  - "Turn on all four Block Public Access settings for the account and every bucket; the most restrictive level wins."
  - "Leave Object Ownership on Bucket owner enforced, which disables ACLs, and share data with policies only."
  - "Without `s3:ListBucket`, a missing key returns 403 instead of 404, so a 403 does not always mean a permission problem."
---

## The default is private

A new bucket, and every object in it, can be used only by the account that owns it. Access is granted by policies, and the policy types are the ones from the IAM section: you do not need a new model, only the S3 details. If the idea of identity-based and resource-based policies is new, read [Policy types]({{ site.baseurl }}{% link _aws/03-03-policy-types.md %}) and [Evaluation]({{ site.baseurl }}{% link _aws/03-04-evaluation.md %}) first.

The S3 specifics, in order:

1. **Same account:** a request is allowed if the identity policy **or** the bucket policy allows it. Either one is enough, and an explicit `Deny` in any policy wins.
2. **Different account:** both sides must allow it: the bucket policy of the owner names the other account or role, and the other account's identity policy allows the S3 action. The role-based way to do this is in [Cross-account access]({{ site.baseurl }}{% link _aws/04-03-cross-account.md %}).
3. **Org-wide guardrails** sit on top: SCPs and RCPs, a VPC endpoint policy when the traffic uses one, a permissions boundary, a session policy. Each can only take access away.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 164" role="img" aria-label="The checks for an S3 request in order. Row one: the request, Block Public Access, and a check that no explicit Deny exists anywhere. Row two: an Allow from the identity policy or the bucket policy, a check that the KMS key allows the caller when the object uses SSE-KMS, and access granted. A failure at any step gives a 403 error.">
    <defs><marker id="a1305-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="200" height="56" rx="8" /><text x="100" y="28">request</text></g>
    <g class="node node--call"><rect x="272" y="0" width="200" height="56" rx="8" /><text x="372" y="18">Block Public</text><text x="372" y="38">Access allows</text></g>
    <g class="node node--call"><rect x="544" y="0" width="200" height="56" rx="8" /><text x="644" y="18">no explicit Deny</text><text x="644" y="38">anywhere</text></g>
    <g class="node node--proc"><rect x="0" y="104" width="200" height="56" rx="8" /><text x="100" y="122">Allow from identity</text><text x="100" y="142">or bucket policy</text></g>
    <g class="node node--proc"><rect x="272" y="104" width="200" height="56" rx="8" /><text x="372" y="122">KMS key allows</text><text x="372" y="142">(if SSE-KMS)</text></g>
    <g class="node node--ok"><rect x="544" y="104" width="200" height="56" rx="8" /><text x="644" y="132">access granted</text></g>
    <path class="edge" d="M200 28H272" marker-end="url(#a1305-arrow)" />
    <path class="edge" d="M472 28H544" marker-end="url(#a1305-arrow)" />
    <path class="edge" d="M644 56V80H100V104" marker-end="url(#a1305-arrow)" />
    <path class="edge" d="M200 132H272" marker-end="url(#a1305-arrow)" />
    <path class="edge" d="M472 132H544" marker-end="url(#a1305-arrow)" />
  </svg>
  <figcaption>A request must pass every step; a failure at any of them is an AccessDenied (403)</figcaption>
</figure>

## Actions, ARNs and the usual mistake

S3 policy actions work on one of two resource types, and the `Resource` must match the action:

| Resource | ARN | Actions |
|---|---|---|
| the bucket | `arn:aws:s3:::BUCKET` | `s3:ListBucket`, `s3:GetBucketLocation`, `s3:ListBucketMultipartUploads`, `s3:ListBucketVersions`, `s3:PutBucketPolicy` and other bucket settings |
| the objects | `arn:aws:s3:::BUCKET/*` (or `BUCKET/prefix/*`) | `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`, `s3:AbortMultipartUpload`, `s3:RestoreObject`, `s3:GetObjectVersion` |

A policy that allows `s3:GetObject` on `arn:aws:s3:::BUCKET` allows nothing, and one that allows `s3:ListBucket` on `BUCKET/*` allows nothing. To limit a list to a prefix, keep the bucket ARN and add the condition `s3:prefix`. A read-write policy for the shop API:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListImages",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::shop-images-123456789012-eu-central-1-an",
      "Condition": { "StringLike": { "s3:prefix": "images/*" } }
    },
    {
      "Sid": "ReadWriteImages",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::shop-images-123456789012-eu-central-1-an/images/*"
    }
  ]
}
```

This policy is attached to the ECS task role of the API ([Workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %})), not to a bucket. The role has no `s3:DeleteObject`, so a bug in the API cannot delete images.

> **Note:** If a caller lacks `s3:ListBucket`, a request for a key that does not exist returns **403**, not 404, so that callers cannot probe which keys exist. If an app logs 403 for a "missing" file, check this before you rewrite the policy.

## Bucket policies

A **bucket policy** is a resource-based policy with a `Principal`. It is the right tool for rules about the bucket itself: who may come in from other accounts, which network, which transport. Two statements belong on nearly every bucket:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyPlainHttp",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::shop-exports-123456789012-eu-central-1-an",
        "arn:aws:s3:::shop-exports-123456789012-eu-central-1-an/*"
      ],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    },
    {
      "Sid": "OrganizationReadsExports",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::shop-exports-123456789012-eu-central-1-an/exports/*",
      "Condition": { "StringEquals": { "aws:PrincipalOrgID": "o-aa111bb222" } }
    }
  ]
}
```

The first statement refuses any request made without TLS. The second lets any principal of the AWS Organization read exports, without listing every account (a `"Principal": "*"` is safe only because of the condition on `aws:PrincipalOrgID`; the key is explained in [Conditions]({{ site.baseurl }}{% link _aws/03-05-conditions.md %})). Other conditions often used on buckets: `aws:SourceVpce` or `aws:SourceVpc` to accept only your gateway endpoint ([Gateway endpoints]({{ site.baseurl }}{% link _aws/07-03-gateway-endpoints.md %})), `aws:PrincipalArn` for one role, `s3:TlsVersion` for a minimum TLS version, and `s3:x-amz-server-side-encryption` to demand encryption headers (see the Encryption module). Apply it with `aws s3api put-bucket-policy --bucket ... --policy file://policy.json`.

Two cautions. A policy that denies too much can lock **everyone** out of the bucket, including you; the root user of the owning account can still delete the bad policy. And `Allow` statements in a bucket policy cover only objects owned by the bucket's own account, while `Deny` statements cover all objects: another reason to keep ownership with the bucket owner, below.

## Block Public Access

**Block Public Access (BPA)** overrides policies and ACLs that would make data public. It has four independent switches:

| Setting | Effect when true |
|---|---|
| `BlockPublicAcls` | requests that put a public ACL (on the bucket or an object) are rejected |
| `IgnorePublicAcls` | existing public ACLs are ignored |
| `BlockPublicPolicy` | a bucket or access point policy that would grant public access cannot be saved |
| `RestrictPublicBuckets` | a bucket with a public policy is reachable only by AWS services and principals of the owning account |

Set all four on every bucket, and also on the **account**, which covers every bucket and access point of the account in all Regions, and set them through an **Organizations policy of the S3 type** to enforce them for member accounts. S3 applies the most restrictive combination of the levels. New buckets start with BPA on.

```
aws s3api put-public-access-block \
  --bucket shop-images-123456789012-eu-central-1-an --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3control put-public-access-block \
  --account-id 123456789012 --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

BPA does not edit policies or ACLs, it only overrides them: removing a switch makes the old public policy effective again. It also does not look at identity policies. The right way to serve public images is therefore not a public bucket, but CloudFront with origin access control in front of a private one ([CloudFront]({{ site.baseurl }}{% link _aws/08-09-cloudfront.md %})). An SCP that denies `s3:PutBucketPublicAccessBlock` and `s3:PutAccountPublicAccessBlock` to everyone except the platform role keeps the switches on ([Service control policies]({{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %})).

## Object Ownership and ACLs

Before policies were common, S3 used **ACLs**, per-bucket and per-object grants to other accounts. They cannot grant to users of your own account, cannot deny and cannot use conditions. Today the guidance is to switch them off, which is the default setting for new buckets:

| Object Ownership setting | ACLs | Owner of an object another account uploads |
|---|---|---|
| **Bucket owner enforced** (default) | disabled; requests to set one fail with `AccessControlListNotSupported` | the bucket owner, always |
| Bucket owner preferred | enabled | the bucket owner, if the upload used the `bucket-owner-full-control` ACL |
| Object writer | enabled | the uploader, who can give grants through ACLs |

```
aws s3api put-bucket-ownership-controls \
  --bucket shop-images-123456789012-eu-central-1-an --ownership-controls 'Rules=[{ObjectOwnership=BucketOwnerEnforced}]'
```

With ownership enforced the bucket owner has full control of every object, whoever wrote it, and access is governed by policies only. Uploads that send `bucket-owner-full-control` still succeed, so old clients keep working, but uploads that name another ACL fail with a `400`. Check the bucket policy covers every way you share data before you switch an old bucket, and keep the shared bucket on **Bucket owner enforced** for all cross-account writes.

## Access points, grants and review

An **access point** is a named endpoint on a bucket with its own policy. Instead of one bucket policy with fifty statements for fifty teams, each team gets an access point whose policy allows only its prefix, and the bucket policy only has to say "delegate to access points of this account". An access point can also be restricted to one VPC, and its BPA settings are fixed when you create it. Access points serve object operations only (no bucket deletion, no replication setup). **S3 Access Grants** goes one level further and maps corporate directory identities (through IAM Identity Center) to prefixes, for data lakes with many human users. For the shop, one bucket and roles are enough.

To see what is exposed, turn on **IAM Access Analyzer for S3**: it lists buckets that are open to the internet or to other accounts, from policies, ACLs and access points, and it refreshes daily. The analyzers are created once per Region and are covered in [Access Analyzer]({{ site.baseurl }}{% link _aws/04-08-least-privilege.md %}).

### Reading a 403

| Symptom | Likely cause |
|---|---|
| `ListBucket` works, `GetObject` is denied | the policy gives `s3:GetObject` on the bucket ARN, not on `BUCKET/*` |
| a missing key returns 403 | the caller has no `s3:ListBucket` |
| denied only for SSE-KMS objects | no `kms:Decrypt` or `kms:GenerateDataKey` on the key, or the key policy omits the role |
| denied from one place only | a VPC endpoint policy, a `aws:SourceVpce` condition or an SCP or RCP |
| cross-account upload cannot be read by the owner | an old bucket with ACLs enabled and an object owned by the uploader |
| cannot delete a version | Object Lock, or a deny on `s3:DeleteObjectVersion` |
| denied on every call to one bucket | `RestrictPublicBuckets`, or the bucket is Requester Pays and the caller sent no payer header |

The error message of a modern S3 `AccessDenied` often names the kind of policy that denied it (an SCP, an RCP, a session policy, a VPC endpoint policy, a resource-based policy, an identity-based one) and whether the denial was explicit or implicit. Read it before you open the console.

> **Key idea:** Keep buckets private with Block Public Access and disabled ACLs, grant access with identity policies and a small bucket policy that matches the right ARN type, and read an AccessDenied by asking which layer said no.
