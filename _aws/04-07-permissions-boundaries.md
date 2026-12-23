---
title: "Boundaries"
order: 7
level: iam-in-practice
summary: "A permissions boundary caps what a role or user can ever do. How it combines with other policies, and how to let teams create roles without letting them escalate."
topics: ["permissions boundary", "delegation", "iam:PermissionsBoundary", "session policy"]
takeaways:
  - "A boundary grants nothing: effective permissions are what the identity policy allows AND the boundary allows."
  - "It applies to one user or role, not to groups; for a whole account use a service control policy."
  - "To delegate role creation, allow `iam:CreateRole` only with `iam:PermissionsBoundary` set to your boundary ARN."
  - "Also deny removing the boundary and editing the boundary policy, or the delegate can lift the cap."
  - "When a role is denied despite a matching allow, `aws iam get-role` shows whether a boundary is attached."
---

## A ceiling, not a grant

A **permissions boundary** is a managed policy that you attach to one IAM user or role as its **maximum**. The entity can do an action only when two things agree: an identity policy allows it, and the boundary allows it. The boundary never gives permissions by itself.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 189" role="img" aria-label="A grid of four actions: s3, ec2, iam and cloudwatch. The identity policy allows s3, ec2 and iam. The permissions boundary allows s3, ec2 and cloudwatch. The effective permissions are only s3 and ec2, where both allow.">
    <text class="edge-label" x="80" y="32">identity policy</text>
    <text class="edge-label" x="80" y="82">boundary</text>
    <text class="edge-label" x="80" y="146">effective</text>
    <g class="node node--proc"><rect x="170" y="10" width="125" height="36" rx="6" /><text x="232" y="29">s3:*</text></g>
    <g class="node node--proc"><rect x="305" y="10" width="125" height="36" rx="6" /><text x="367" y="29">ec2:*</text></g>
    <g class="node node--proc"><rect x="440" y="10" width="125" height="36" rx="6" /><text x="502" y="29">iam:*</text></g>
    <g class="node node--muted"><rect x="575" y="10" width="125" height="36" rx="6" /><text x="637" y="29">cloudwatch:*</text></g>
    <g class="node node--call"><rect x="170" y="60" width="125" height="36" rx="6" /><text x="232" y="79">s3:*</text></g>
    <g class="node node--call"><rect x="305" y="60" width="125" height="36" rx="6" /><text x="367" y="79">ec2:*</text></g>
    <g class="node node--muted"><rect x="440" y="60" width="125" height="36" rx="6" /><text x="502" y="79">iam:*</text></g>
    <g class="node node--call"><rect x="575" y="60" width="125" height="36" rx="6" /><text x="637" y="79">cloudwatch:*</text></g>
    <g class="node node--ok"><rect x="170" y="128" width="125" height="36" rx="6" /><text x="232" y="147">s3:*</text></g>
    <g class="node node--ok"><rect x="305" y="128" width="125" height="36" rx="6" /><text x="367" y="147">ec2:*</text></g>
    <g class="node node--muted"><rect x="440" y="128" width="125" height="36" rx="6" /><text x="502" y="147">iam:*</text></g>
    <g class="node node--muted"><rect x="575" y="128" width="125" height="36" rx="6" /><text x="637" y="147">cloudwatch:*</text></g>
  </svg>
  <figcaption>Colored cells are allowed; only actions allowed by both rows survive. The identity policy never reaches IAM because the boundary does not list it</figcaption>
</figure>

An explicit `Deny` in either policy wins over any allow, as always. A boundary has the same JSON form as every identity policy; it is just attached through a different slot:

```
aws iam put-role-permissions-boundary \
  --role-name shop-api \
  --permissions-boundary arn:aws:iam::123456789012:policy/ShopBoundary

aws iam get-role --role-name shop-api
```

`get-role` prints a `PermissionsBoundary` block when one is set. Remove it with `delete-role-permissions-boundary`. Users have the same pair (`put-user-permissions-boundary`). Groups cannot carry a boundary.

## How it meets the other policy types

Everything that can limit a request is intersected. Together with the evaluation rules from the IAM section:

| Other policy | Interaction |
|---|---|
| Identity policy on the same entity | intersected with the boundary |
| **Service control policy** (SCP) | a third filter: the request needs the SCP, the boundary and an identity policy to allow it |
| **Session policy** (passed at `AssumeRole`) | a further filter: identity policy, boundary and session policy all must allow |

How a resource-based policy treats a boundary depends on whether it names a role, a user or a session; the IAM section's evaluation module has that table. Choosing the right limiter:

| Need | Use |
|---|---|
| Cap everything in an account or OU | SCP (Organizations section) |
| Cap one identity, especially one that others create | permissions boundary |
| Cap one session of an otherwise broad role | session policy |
| Cap what an Identity Center set can do | a boundary inside the permission set |

## Letting a team create roles safely

The classic use is **delegation**. The shop team must create roles for new services without waiting for the platform team, but a role with `iam:*` could grant itself anything and escape. The pattern: the team may create roles **only if they carry your boundary**.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "CreateRolesOnlyWithBoundary",
      "Effect": "Allow",
      "Action": [
        "iam:CreateRole",
        "iam:PutRolePermissionsBoundary",
        "iam:AttachRolePolicy",
        "iam:DetachRolePolicy",
        "iam:PutRolePolicy",
        "iam:DeleteRolePolicy"
      ],
      "Resource": "arn:aws:iam::123456789012:role/shop-*",
      "Condition": {
        "StringEquals": {
          "iam:PermissionsBoundary": "arn:aws:iam::123456789012:policy/ShopBoundary"
        }
      }
    },
    {
      "Sid": "NeverLiftTheBoundary",
      "Effect": "Deny",
      "Action": [
        "iam:DeleteRolePermissionsBoundary",
        "iam:CreatePolicyVersion",
        "iam:DeletePolicy",
        "iam:DeletePolicyVersion",
        "iam:SetDefaultPolicyVersion"
      ],
      "Resource": [
        "arn:aws:iam::123456789012:role/shop-*",
        "arn:aws:iam::123456789012:policy/ShopBoundary"
      ]
    },
    {
      "Sid": "PassOnlyShopRoles",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::123456789012:role/shop-*"
    }
  ]
}
```

How it holds together:

1. The `Allow` applies only when the request names `ShopBoundary`, so every role the team creates is capped.
2. Whatever policies the team attaches to those roles, the effective permissions stay inside `ShopBoundary`.
3. The `Deny` closes the two escape routes: removing the boundary from a role, and rewriting the boundary policy itself. A deny only covers the resources it lists, so list the roles and the boundary policy.
4. The `shop-*` naming limits which roles the team may touch, and `PassRole` limits which roles they can hand to services.

The boundary itself usually allows the services the shop uses, denies IAM changes except self-service ones, and denies the sensitive resources (the log archive bucket, for instance). Write it with the same care as an SCP.

> **Note:** a resource-based policy statement that uses `NotPrincipal` with `Deny` blocks every principal that has a boundary, whatever the `NotPrincipal` list says. Use `ArnNotEquals` on `aws:PrincipalArn` in a condition instead.

## When access is denied and nobody knows why

A fixed order helps. For one denied call from a role:

1. Read the error: it names the action and, often, the kind of policy.
2. `aws iam get-role` for a boundary; `aws iam list-attached-role-policies` and `list-role-policies` for identity policies.
3. Check the account's SCPs and the session policy if the session was created with one.
4. Look for an explicit deny in the resource policy.

Test a policy change with the Access Analyzer checks from the next module before you ship it.

> **Key idea:** a permissions boundary is a per-identity ceiling that intersects with the identity policy, SCPs and session policies; use it to delegate role creation by requiring your boundary on every new role and denying anyone from lifting it.
