---
title: "Service control policies"
order: 5
level: organizations
summary: "SCPs as permission guardrails on member accounts: how they combine down the tree, what they cannot touch, the syntax limits, useful policies, and a safe rollout."
topics: ["SCP", "FullAWSAccess", "guardrail", "deny list"]
takeaways:
  - "An SCP never grants anything; it caps what IAM users and roles in member accounts can be given, root user included."
  - "Allow needs a statement at every level from the root to the account; a Deny anywhere on the path wins."
  - "SCPs do not apply to the management account, to service-linked roles, or to principals outside the organization."
  - "Never detach `FullAWSAccess` without a replacement allow, or every call from the member accounts fails."
  - "Test on one OU with one account first: attach to the root only when you know what it breaks."
---

## A fence, not a key

A **service control policy (SCP)** sets the maximum permissions that IAM users and roles in the member accounts can ever have. It is not a permission. A role still needs its own IAM policy to be allowed anything; the SCP only decides whether that allowance can take effect.

What a request is allowed to do is the **intersection** of the layers.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 176" role="img" aria-label="Four boxes in a row, then a result. Root has FullAWSAccess and a deny for leaving or closing. The Prod OU has FullAWSAccess and a Region deny. The shop-prod account has FullAWSAccess and a role protection deny. Then the IAM policies that grant access. Below: an action is allowed only if every level allows it and none denies it.">
    <defs><marker id="a0505-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="160" height="104" rx="8" /><text x="81" y="24">Root</text><text x="81" y="52">FullAWSAccess</text><text x="81" y="80">no leave/close</text></g>
    <g class="node node--call"><rect x="201" y="1" width="160" height="104" rx="8" /><text x="281" y="24">Prod OU</text><text x="281" y="52">FullAWSAccess</text><text x="281" y="80">Region deny</text></g>
    <g class="node node--call"><rect x="401" y="1" width="160" height="104" rx="8" /><text x="481" y="24">shop-prod</text><text x="481" y="52">FullAWSAccess</text><text x="481" y="80">protect role</text></g>
    <g class="node node--proc"><rect x="601" y="1" width="160" height="104" rx="8" /><text x="681" y="24">IAM policies</text><text x="681" y="52">grant access</text><text x="681" y="80">(also needed)</text></g>
    <path class="edge" d="M161 53H201" marker-end="url(#a0505-head)" />
    <path class="edge" d="M361 53H401" marker-end="url(#a0505-head)" />
    <path class="edge" d="M561 53H601" marker-end="url(#a0505-head)" />
    <g class="node node--ok"><rect x="1" y="128" width="760" height="40" rx="8" /><text x="381" y="148">allowed only if every level allows it and none denies it</text></g>
  </svg>
  <figcaption>SCPs stack from the root down to the account; the IAM policies must still grant the action</figcaption>
</figure>

SCPs are available only in an organization with all features enabled. They apply to:

- every IAM user and role in a member account, **including the account's root user**;
- member accounts that are delegated administrators.

They do **not** apply to:

| Not restricted by an SCP | Why it matters |
|---|---|
| **The management account** | a user or role there ignores every SCP; this is the reason to keep it empty |
| **Service-linked roles** | AWS services act through them, so SCPs cannot break service integrations |
| **Principals outside the organization** | a bucket policy that grants another company's account access is not touched by your SCPs; a resource control policy covers that case |
| **A few special tasks** | for example registering for the Enterprise support plan as the root user, and CloudFront trusted signers |

An SCP also does not replace a permissions boundary: if both exist, the boundary, the SCP and the identity policy must all allow the action.

## How levels combine

| Effect | Rule |
|---|---|
| **Allow** | for an action to be possible, there must be an `Allow` that covers it at **every** level on the path: the root, each OU, and the account |
| **Deny** | one `Deny` at **any** level on the path blocks the action for everything below, whatever the other levels allow |
| **Nothing** | an action with no matching `Allow` is denied (implicit deny) |

When you turn SCPs on, Organizations attaches the AWS managed policy **`FullAWSAccess`** to the root, every OU and every account. It allows every action, which is why nothing breaks at first. It gives you two ways to work:

| Strategy | How | Trade-off |
|---|---|---|
| **Deny list** | keep `FullAWSAccess` everywhere and add `Deny` policies for what is forbidden | simple, new services work by default; you must remember to deny dangerous ones |
| **Allow list** | replace `FullAWSAccess` with a policy that allows only approved services, at every level | tight, but each new service needs a policy change first; and overlapping broad allows can still surprise you |

Prefer the deny list for most organizations and use `Deny` statements for the rules that must always hold. Do not detach `FullAWSAccess` unless you put an allow in its place at that level, or every call from the affected accounts fails. Every target must always have at least one SCP attached.

## Syntax and limits

An SCP is IAM-like JSON with fewer elements.

| Element | In an SCP |
|---|---|
| `Version` | required, `2012-10-17` |
| `Statement` | one key, with one statement or an array |
| `Effect` | `Allow` or `Deny` |
| `Action` / `NotAction` | allowed; wildcards `*` and `?` work |
| `Resource` / `NotResource` | required; in an `Allow`, only `"*"`; in a `Deny`, individual ARNs |
| `Condition` | allowed |
| `Principal` / `NotPrincipal` | **not supported**: the scope is the target, narrow it with a condition such as `aws:PrincipalArn` |

| Limit | Value |
|---|---|
| Size of one SCP | 10,240 characters (white space counts when you use the CLI or an SDK; the console strips it) |
| SCPs attached to the root, one OU or one account | 10 each (inherited ones do not count) |
| SCPs in an organization | 10,000 |
| One JSON object per document | two top-level objects in one file is an error |

## Policies worth having

**1. Keep members from leaving or closing.** This is the AWS default for organizations created in the console after 10 July 2026. Attach it to the root:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyLeaveAndClose",
      "Effect": "Deny",
      "Action": [
        "organizations:LeaveOrganization",
        "account:CloseAccount"
      ],
      "Resource": "*"
    }
  ]
}
```

**2. Stay in your Regions.** Deny everything outside the two Regions the shop uses, except services that are global:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideShopRegions",
      "Effect": "Deny",
      "NotAction": [
        "cloudfront:*",
        "iam:*",
        "organizations:*",
        "route53:*",
        "sts:*",
        "support:*"
      ],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:RequestedRegion": ["eu-central-1", "eu-west-1"]
        }
      }
    }
  ]
}
```

The `NotAction` list matters: global services answer from one Region, so without the exemption their calls would be denied. Extend the list with whatever other global services you use. If Control Tower governs the organization, use its Region deny control instead.

**3. Protect the baseline role.** Nobody but the platform team may change the access role that Organizations created:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ProtectAccessRole",
      "Effect": "Deny",
      "Action": [
        "iam:AttachRolePolicy",
        "iam:DeleteRole",
        "iam:DeleteRolePolicy",
        "iam:DetachRolePolicy",
        "iam:PutRolePolicy",
        "iam:UpdateAssumeRolePolicy",
        "iam:UpdateRole"
      ],
      "Resource": "arn:aws:iam::*:role/OrganizationAccountAccessRole",
      "Condition": {
        "ArnNotLike": {
          "aws:PrincipalArn": "arn:aws:iam::*:role/platform-admin"
        }
      }
    }
  ]
}
```

**4. Lock down the root user of member accounts.** Deny everything to root except the actions that only root can fix:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "RootOnlyFixesBucketPolicies",
      "Effect": "Deny",
      "NotAction": [
        "s3:GetBucketPolicy",
        "s3:PutBucketPolicy",
        "s3:DeleteBucketPolicy"
      ],
      "Resource": "*",
      "Condition": {
        "ArnLike": {
          "aws:PrincipalArn": "arn:aws:iam::*:root"
        }
      }
    }
  ]
}
```

Other common guardrails: block turning off CloudTrail or GuardDuty, forbid public S3 settings from being relaxed, restrict instance types in sandboxes, and deny creating IAM users with access keys. Each is a `Deny` on a few actions, with a condition that exempts the one role allowed to do it. The IAM section covered conditions in detail.

## Create, attach, roll out

```
aws organizations enable-policy-type --root-id r-ab12 --policy-type SERVICE_CONTROL_POLICY
aws organizations create-policy --name deny-leave-and-close --description "Members cannot leave or close" --type SERVICE_CONTROL_POLICY --content file://deny-leave-and-close.json
aws organizations attach-policy --policy-id p-examplepolicyid111 --target-id ou-ab12-22222222
aws organizations list-policies-for-target --target-id ou-ab12-22222222 --filter SERVICE_CONTROL_POLICY
aws organizations detach-policy --policy-id p-examplepolicyid111 --target-id ou-ab12-22222222
```

A policy can break production in one call, so roll out in steps:

1. Write it in source control and review it like any other change.
2. Attach it to a **Policy Staging** OU or a test account, and exercise the real jobs: deploys, backups, scheduled tasks.
3. Move to one account of the target OU, then to the OU, and only at the end consider the root.
4. Look at what the accounts really use before you tighten: the **service last accessed** data in IAM and CloudTrail show which services are idle.
5. Keep the previous version, because detaching is the rollback.

> **Note:** If you turn the SCP policy type off in a root, all SCPs detach, and turning it back on restores only `FullAWSAccess`. The earlier attachments are lost.

## When a call is denied

The error says which kind of policy blocked it.

| The message says | Meaning | What to check |
|---|---|---|
| "because no service control policy allows the ... action" | implicit deny: no `Allow` at some level | an allow-list setup, or `FullAWSAccess` removed from a level |
| "with an explicit deny in a service control policy" (and a policy ARN) | a `Deny` matched | the named policy: its `Action`, `Resource` and `Condition` |

If several policy types deny a request, the message names only one, so after fixing it, retry and read the next message. Check the same call in CloudTrail, and remember SCPs cannot be the cause for anything done in the management account.

> **Key idea:** SCPs are guardrails that cap member accounts: deny lists on `FullAWSAccess` are the safe default, every Deny on the path wins, the management account is exempt, and rollout goes through a test OU first.
