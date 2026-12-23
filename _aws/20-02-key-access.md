---
title: "Key access"
order: 2
level: security-services
summary: "Who can use a KMS key: the key policy as the root of trust, the statement that hands control to IAM, key administrators versus users, grants, condition keys, cross-account use and an AccessDenied checklist."
topics: ["key policy", "grants", "kms:ViaService", "AccessDenied"]
takeaways:
  - "Every KMS key has a key policy, and an IAM policy can allow the key only if the key policy delegates to the account."
  - "The statement allowing `arn:aws:iam::ACCOUNT:root` does not grant root access; it lets IAM policies of the account decide."
  - "Key administrators can edit the key policy and create grants, so they can give themselves use of the key."
  - "A grant is a temporary, allow-only permission for one key; AWS services create and retire grants for you."
  - "`kms:ViaService` limits a key to calls made through one AWS service such as Secrets Manager."
---

## Three ways to get permission

A key in your account has no permissions of its own to hand out: **no principal, not even the account root user or the key's creator, may use a KMS key unless some policy explicitly allows it and none denies it.** There are three places such an allow can come from.

| Mechanism | Lives in | Good for |
|---|---|---|
| **Key policy** | the key itself (a resource policy; every key must have one) | the baseline: who administers the key, who may use it, other accounts |
| **IAM policy** | a role, user or group | many keys at once, permissions managed with the rest of IAM, groups |
| **Grant** | the key, created through the API | temporary or programmatic access, typically for AWS services |

The twist, compared with S3 or SQS: for most resources the account owner is trusted automatically and a resource policy only adds access. A **key policy does not do that.** An identity policy that allows `kms:Decrypt` has no effect unless the key policy lets the account use IAM policies. (A `Deny` in an IAM policy always works.) Key policies are also Regional, like the keys.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 232" role="img" aria-label="How KMS decides a request. Three sources can allow it: the key policy, an IAM policy that counts only if the key policy delegates to the account, and a grant. All three feed a KMS decision box. Below it, service control policies, VPC endpoint policies and any explicit deny can still block the request. If the decision is allow, the caller may use the key.">
    <defs><marker id="a2002-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="190" height="52" rx="8" /><text x="95" y="26">key policy</text></g>
    <g class="node node--proc"><rect x="0" y="68" width="190" height="52" rx="8" /><text x="95" y="94">IAM policy</text></g>
    <g class="node node--proc"><rect x="0" y="136" width="190" height="52" rx="8" /><text x="95" y="162">grant</text></g>
    <g class="node node--call"><rect x="340" y="40" width="190" height="108" rx="8" /><text x="435" y="94">KMS decision</text></g>
    <g class="node node--ok"><rect x="590" y="56" width="154" height="76" rx="8" /><text x="667" y="94">allowed</text></g>
    <g class="node node--muted"><rect x="250" y="196" width="370" height="32" rx="8" /><text x="435" y="212">SCP, VPC endpoint policy, Deny</text></g>
    <path class="edge" d="M190 26H340" marker-end="url(#a2002-arrow)" />
    <path class="edge" d="M190 94H340" marker-end="url(#a2002-arrow)" />
    <path class="edge" d="M190 162H340" marker-end="url(#a2002-arrow)" />
    <path class="edge" d="M530 94H590" marker-end="url(#a2002-arrow)" />
    <path class="edge" d="M435 196V148" marker-end="url(#a2002-arrow)" />
    <text class="edge-label" x="265" y="20">allows</text>
    <text class="edge-label" x="265" y="88">if delegated</text>
    <text class="edge-label" x="265" y="156">allows</text>
  </svg>
  <figcaption>Any one allow is enough, unless an SCP, a VPC endpoint policy or an explicit Deny says no</figcaption>
</figure>

## The key policy

A key created by the API with no policy gets exactly one statement:

```json
{
  "Version": "2012-10-17",
  "Id": "shop-data-key",
  "Statement": [
    {
      "Sid": "EnableIAMPolicies",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
      "Action": "kms:*",
      "Resource": "*"
    }
  ]
}
```

The principal `...:root` here means *the account*, not the root user. The statement does not give anyone use of the key; it hands the decision to IAM: every IAM policy in the account that names the key can now allow or deny. It also protects you from lockout. If the key policy named one user and that user were deleted, only AWS Support could repair the key. When you set or change a policy, KMS runs a **lockout safety check** and refuses a policy that would stop you from changing it again (the `BypassPolicyLockoutSafetyCheck` flag overrides it; leave it alone).

Three common designs:

| Design | Key policy | Pros and cons |
|---|---|---|
| **Delegate to IAM** (the API default) | only the account statement | simple: every change is an IAM change you already review; anyone with IAM admin rights controls the key |
| **Separate administrators and users** (the console default) | account statement plus an administrators statement plus a users statement | the key policy itself says who manages and who uses; more to maintain |
| **Key policy only** | named roles, no account statement | strongest separation, easiest to lock yourself out; use only with a tested break-glass role |

IAM *groups* cannot be principals in a key policy. Use a role as the principal, or keep the account statement and give the group an IAM policy.

### Administrators are not users

The console splits two jobs. **Key administrators** manage the key (policy, rotation, tags, aliases, schedule deletion) but are not allowed to use it for encryption. **Key users** use it. In the policy this is two statements:

```json
{
  "Version": "2012-10-17",
  "Id": "shop-data-key",
  "Statement": [
    {
      "Sid": "EnableIAMPolicies",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
      "Action": "kms:*",
      "Resource": "*"
    },
    {
      "Sid": "KeyAdministrators",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/shop-key-admin" },
      "Action": [
        "kms:DescribeKey",
        "kms:GetKeyPolicy",
        "kms:PutKeyPolicy",
        "kms:EnableKey",
        "kms:DisableKey",
        "kms:EnableKeyRotation",
        "kms:CreateAlias",
        "kms:UpdateAlias",
        "kms:TagResource",
        "kms:UntagResource",
        "kms:ListGrants",
        "kms:ScheduleKeyDeletion",
        "kms:CancelKeyDeletion"
      ],
      "Resource": "*"
    },
    {
      "Sid": "SecretsManagerUsesTheKey",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/shop-api" },
      "Action": [
        "kms:Decrypt",
        "kms:GenerateDataKey",
        "kms:DescribeKey"
      ],
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "kms:ViaService": "secretsmanager.eu-central-1.amazonaws.com",
          "kms:CallerAccount": "123456789012"
        }
      }
    }
  ]
}
```

```
aws kms put-key-policy \
  --key-id alias/shop-data \
  --policy-name default \
  --policy file://key-policy.json
aws kms get-key-policy --key-id alias/shop-data --policy-name default --output text
```

> **Note:** Separating administrators from users is weaker than it looks. An administrator who may call `PutKeyPolicy` can rewrite the policy, and one who may create grants can grant use to anyone. Tag and alias permissions can also change access when a policy uses them as conditions. Treat the administrator role as having the power of the user role, and put it behind approval or break-glass access.

## Condition keys worth knowing

| Condition key | Limits a statement to |
|---|---|
| `kms:ViaService` | requests that come through one AWS service, such as `secretsmanager.eu-central-1.amazonaws.com`; direct calls are refused |
| `kms:CallerAccount` | callers from one account; with `Principal: "*"` plus `ViaService`, this is how AWS managed keys admit every principal of the account |
| `kms:EncryptionContext:KEY` and `kms:EncryptionContextKeys` | requests that carry a given encryption context (the next module) |
| `kms:GrantIsForAWSResource` | grant creation made by an AWS service on your behalf; use it to allow `kms:CreateGrant` for services but not for people |
| `kms:ScheduleKeyDeletionPendingWindowInDays` | a minimum waiting period for key deletion |
| `kms:RotationPeriodInDays` | the rotation periods that may be set |

`ViaService` plus `CallerAccount` is the standard pattern for a key that only EBS, Secrets Manager or RDS may use for your account: people cannot decrypt with it by hand, but the services can do it for them.

## Grants

A **grant** gives one grantee (a principal or an AWS service) a set of operations on one key, and it can be taken back at any time. It can only allow, never deny. Grants fit short-lived or machine-made access: when you attach an encrypted EBS volume or start an RDS instance, the service creates grants for itself and retires them when done. That is why `list-grants` on a busy key shows entries you never created.

```
aws kms create-grant \
  --key-id alias/shop-data \
  --grantee-principal arn:aws:iam::123456789012:role/shop-batch \
  --operations Decrypt GenerateDataKey \
  --constraints EncryptionContextSubset={app=shop}
aws kms list-grants --key-id alias/shop-data \
  --query 'Grants[].[GrantId,GranteePrincipal,Operations]'
aws kms retire-grant --key-id alias/shop-data --grant-id 0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
```

Rules to remember: a grant is for exactly one key, it may carry an **encryption context constraint** or a `SourceArn` constraint, and it is eventually consistent (a **grant token** lets the grantee use it at once). A key can hold up to 50,000 grants. Allowing `kms:CreateGrant` is as sensitive as allowing `PutKeyPolicy`, because the holder can pass use of the key to anyone, so limit it with `kms:GrantIsForAWSResource` or other conditions.

## Other accounts

To let another account use your customer managed key (a shared snapshot, a bucket replicated to another account), two things must be true: the **key policy** names the other account or one of its roles, and an **IAM policy in that account** allows its principal to use the key. Either alone is not enough. AWS managed keys cannot be shared this way. The same pattern with S3 is in the encryption lesson of the S3 section, and [cross-account access]({{ site.baseurl }}{% link _aws/04-03-cross-account.md %}) in general is in the Roles section. At the organization level, a [service control policy]({{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %}) or a resource control policy can still cap what any key policy grants.

## When access is denied

| Symptom | Check first |
|---|---|
| `AccessDeniedException` on `Decrypt` for a role that has an IAM allow | does the key policy contain the account (`...:root`) statement, or name the role? |
| works in one Region, fails in another | the key and its policy are Regional, and the resource must be in the key's Region |
| service says it cannot use the key | the key policy allows the service role, or the grant creation (`CreateGrant`) is permitted for it; `kms:ViaService` must name the right service and Region |
| IAM allows it, still denied | an SCP, a VPC endpoint policy, a permissions boundary or an explicit `Deny`; the [evaluation order]({{ site.baseurl }}{% link _aws/03-04-evaluation.md %}) from the IAM section applies |
| `DisabledException` or `KMSInvalidStateException` | the key is disabled or pending deletion |
| only some objects fail | they were encrypted under a different key or encryption context |
| a Parameter Store or Secrets Manager read fails as if the parameter were forbidden | the missing permission is `kms:Decrypt` on the key |

> **Key idea:** A KMS key trusts only its key policy: either name your principals there, or add the account statement that hands decisions to IAM, then narrow use with conditions such as `kms:ViaService`, and treat administrator and grant-creation rights as equal to use.
