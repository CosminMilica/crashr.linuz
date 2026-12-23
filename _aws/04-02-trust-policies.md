---
title: "Trust policies"
order: 2
level: iam-in-practice
summary: "The policy that decides who may assume a role: its parts, the principal types, the two-sided check, and how to find out why an AssumeRole was denied."
topics: ["trust policy", "Principal", "sts:AssumeRole", "role"]
takeaways:
  - "A role has two policy kinds: the trust policy says who may assume it, permission policies say what it can do."
  - "A trust policy is a resource-based policy on the role, so it has a `Principal` and no `Resource`."
  - "Naming an account as principal trusts its whole account only after that account's own policies also allow `sts:AssumeRole`."
  - "Anyone who can run `iam:UpdateAssumeRolePolicy` on a role can make themselves its principal; guard that action."
  - "Assuming a role from itself fails unless its trust policy names it explicitly."
---

## Two policies on every role

An IAM **role** is an identity with permissions but no password and no keys. Anyone, or anything, who may assume it gets a session with those permissions. A role therefore carries two kinds of policy, and mixing them up is the most common reason an `AssumeRole` call fails.

| Policy | Question | Where it lives | Has `Principal`? |
|---|---|---|---|
| **Trust policy** | who may assume this role? | on the role, one document | yes |
| **Permissions policies** (managed or inline, plus an optional boundary) | what can a session of this role do? | attached to the role | no |

The trust policy is a **resource-based policy** whose resource is the role itself. That is why it names a `Principal` and has no `Resource` element. The IAM section covered policy documents and evaluation; here we only need the trust half.

## Anatomy of a trust statement

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>"Effect": "Allow"</code><small>allow or deny</small></span>
    <span class="part part--2"><code>"Principal": {"AWS": "arn:aws:iam::111122223333:role/ci"}</code><small>who may ask</small></span>
    <span class="part part--3"><code>"Action": "sts:AssumeRole"</code><small>how they ask</small></span>
    <span class="part part--4"><code>"Condition": {"Bool": {"aws:MultiFactorAuthPresent": "true"}}</code><small>only if</small></span>
  </div>
  <figcaption>A trust statement: effect, principal, the STS action that gets the session, and optional conditions</figcaption>
</figure>

The **action** depends on how the caller proves who it is:

| Action | Used when | Principal type |
|---|---|---|
| `sts:AssumeRole` | an AWS identity (user, role, AWS service) asks | `AWS` or `Service` |
| `sts:AssumeRoleWithWebIdentity` | a workload presents an OIDC token | `Federated` (an OIDC provider) |
| `sts:AssumeRoleWithSAML` | a person arrives with a SAML assertion | `Federated` (a SAML provider) |
| `sts:TagSession` | the caller passes session tags | same as the call it rides on |
| `sts:SetSourceIdentity` | the caller sets a source identity that is kept through chaining | same as above |

## Who can be a principal

| Principal | Example value | Meaning |
|---|---|---|
| An account | `"AWS": "arn:aws:iam::111122223333:root"` | every identity of that account **that its own admins let call `AssumeRole`**; the string ends in `:root` but is not the root user |
| One role or user | `"AWS": "arn:aws:iam::111122223333:role/ci"` | exactly that identity; in the same account this alone is enough |
| An AWS service | `"Service": "ec2.amazonaws.com"` | the service acts for you, for instance EC2 for an instance profile |
| An OIDC or SAML provider | `"Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com"` | people or jobs signed in elsewhere; always add conditions |

## The same account and another account

How many policies must agree depends on where the caller lives.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 219" role="img" aria-label="Two cases. Same account: one check, either the trust policy names the caller directly, or it names the account and the caller's identity policy allows sts:AssumeRole. Another account: two checks that must both pass, the identity policy of the caller in its own account and the trust policy of the role in the account that owns the role.">
    <defs><marker id="a0402-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="60" y="14">same account</text>
    <g class="node node--proc"><rect x="1" y="26" width="170" height="54" rx="8" /><text x="86" y="48">caller</text><text x="86" y="68">in account A</text></g>
    <path class="edge" d="M171 53H300" marker-end="url(#a0402-head)" />
    <text class="edge-label" x="235" y="45">AssumeRole</text>
    <g class="node node--call"><rect x="300" y="26" width="400" height="54" rx="8" /><text x="500" y="48">trust policy names the caller: enough</text><text x="500" y="68">or the account + identity policy</text></g>
    <text class="edge-label" x="70" y="124">another account</text>
    <g class="node node--proc"><rect x="1" y="136" width="170" height="64" rx="8" /><text x="86" y="160">caller</text><text x="86" y="180">in account A</text></g>
    <path class="edge" d="M171 168H300" marker-end="url(#a0402-head)" />
    <g class="node node--call"><rect x="300" y="136" width="190" height="64" rx="8" /><text x="395" y="160">check 1 (A)</text><text x="395" y="180">identity policy</text></g>
    <path class="edge" d="M490 168H510" marker-end="url(#a0402-head)" />
    <g class="node node--ok"><rect x="510" y="136" width="190" height="64" rx="8" /><text x="605" y="160">check 2 (B)</text><text x="605" y="180">role trust policy</text></g>
  </svg>
  <figcaption>Across accounts, both sides must say yes; inside one account the trust policy alone can say it</figcaption>
</figure>

The practical rule: **name the specific role, not the account, whenever you can.** A trust policy for `...:root` hands the decision to whoever administers that account's IAM. That is right between two accounts you own, and too wide for an outside party.

## Create and change a role

Save the trust policy to a file and create the role. `--max-session-duration` is in seconds (3,600 to 43,200).

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "CiRoleMayAssume",
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::111122223333:role/ci-runner" },
    "Action": "sts:AssumeRole"
  }]
}
```

```
aws iam create-role \
  --role-name shop-deploy \
  --assume-role-policy-document file://trust.json \
  --max-session-duration 7200

aws iam update-assume-role-policy \
  --role-name shop-deploy \
  --policy-document file://trust.json
```

`update-assume-role-policy` **replaces** the whole document, so start from the current one (`aws iam get-role --role-name shop-deploy`). The IAM action behind it, `iam:UpdateAssumeRolePolicy`, is among the most sensitive ones: whoever may call it on a role can add themselves as a principal and so gain everything the role can do. Grant it as rarely as `iam:AttachRolePolicy`.

Two more things to know:

- A role that must assume **itself** (for example to add session tags) needs its own ARN in its trust policy. Compute services such as EC2, ECS, EKS and Lambda already give you the role's credentials, so assuming it again is only needed to pass tags or a session policy.
- A **service-linked role** is a role a service creates and owns. Its trust policy is fixed, you only choose when it is created.

## Why AssumeRole says AccessDenied

Work through the checks in order; the error text never says which one failed.

| Check | Typical cause |
|---|---|
| The caller is not in `Principal` | wrong account id, a typo in the role ARN, or the caller first assumed another role, so the trust policy must name that role |
| Caller is in another account and has no identity policy for `sts:AssumeRole` on the role ARN | only the trust side was written |
| A `Condition` fails | MFA missing, wrong `sts:ExternalId`, an OIDC `sub` that does not match |
| The action does not match | `AssumeRole` used with a `Federated` principal, or the web identity call used on a role that trusts an AWS principal |
| An explicit deny from a boundary, an SCP or a session policy | see the permissions boundary module and the Organizations section |
| The role was just created or edited | changes can take a short time to become visible everywhere |

CloudTrail records every denied `AssumeRole` with the caller, the role and the error; read it before guessing.

> **Key idea:** the trust policy is the front door of a role: a resource-based policy with a principal, an STS action and conditions; across accounts both the caller's policy and the trust policy must allow, so name the narrowest principal and protect who can edit the trust document.
