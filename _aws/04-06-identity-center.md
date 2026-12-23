---
title: "Identity Center"
order: 6
level: iam-in-practice
summary: "How people reach AWS accounts without IAM users: identity sources, permission sets, account assignments, the roles they create, session lengths, MFA and offboarding."
topics: ["IAM Identity Center", "permission set", "assignment", "AWS access portal"]
takeaways:
  - "Humans sign in through IAM Identity Center and get role sessions; they do not need an IAM user in each account."
  - "An assignment is group or user, plus permission set, plus account; Identity Center then creates an `AWSReservedSSO_` role there."
  - "Assign groups, not people, and give each engineer a low-power permission set next to the admin one."
  - "A permission set session lasts 1 hour by default and up to 12; the portal session defaults to 8 hours and can reach 90 days."
  - "Disabling a user does not end live role sessions; remove assignments and keep an SCP deny in place for 12 hours."
---

## Why not IAM users for people

Every IAM user is another password, another set of access keys and another place to forget when someone leaves. With ten accounts, it is ten of each. **IAM Identity Center** replaces them with one sign-in for the whole workforce:

- People authenticate once, at the **AWS access portal**, against a single identity source with MFA.
- They pick an account and a role from the portal and get a **temporary session** (the same STS sessions as before).
- Access is granted and removed in one place, by group membership.

You keep IAM users only for the rare cases that cannot use it: a legacy tool that needs a key, or the break-glass path you test twice a year.

## The pieces

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 229" role="img" aria-label="An identity source such as a corporate identity provider feeds users and groups into IAM Identity Center. An assignment ties one group to one permission set in one account. Identity Center creates an AWSReservedSSO role with the permission set's policies in that account. A member of the group signs in at the access portal and gets a session on that role.">
    <defs><marker id="a0406-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="10" width="190" height="56" rx="8" /><text x="96" y="34">identity source</text><text x="96" y="54">IdP, AD, directory</text></g>
    <path class="edge" d="M191 38H235" marker-end="url(#a0406-head)" />
    <text class="edge-label" x="213" y="28">sync</text>
    <g class="node node--proc"><rect x="235" y="10" width="230" height="56" rx="8" /><text x="350" y="34">group</text><text x="350" y="54">shop-engineers</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="190" height="56" rx="8" /><text x="96" y="124">permission set</text><text x="96" y="144">PowerUser</text></g>
    <g class="node node--proc"><rect x="509" y="100" width="190" height="56" rx="8" /><text x="604" y="124">account</text><text x="604" y="144">123456789012</text></g>
    <path class="edge" d="M350 66V100" marker-end="url(#a0406-head)" />
    <path class="edge" d="M191 128H235" marker-end="url(#a0406-head)" />
    <path class="edge" d="M509 128H465" marker-end="url(#a0406-head)" />
    <g class="node node--call"><rect x="235" y="100" width="230" height="56" rx="8" /><text x="350" y="124">assignment</text><text x="350" y="144">group + set + account</text></g>
    <path class="edge" d="M350 156V190" marker-end="url(#a0406-head)" />
    <g class="node node--ok"><rect x="90" y="190" width="520" height="36" rx="8" /><text x="350" y="209">role AWSReservedSSO_PowerUser_... in the account</text></g>
  </svg>
  <figcaption>The assignment is the unit of access: it makes Identity Center create and maintain a role in the target account</figcaption>
</figure>

| Piece | What it is |
|---|---|
| **Instance** | one Identity Center deployment; use an **organization instance** (enabled in the Organizations management account) for multi-account access, an account instance only for application sign-in in one account |
| **Identity source** | where users live: the built-in Identity Center directory, Active Directory, or an external IdP (Okta, Entra ID, Google Workspace and others) that connects through SAML and provisions users and groups through SCIM |
| **Permission set** | a template of one or more policies: AWS managed (including the job-function ones), customer managed, inline, and optionally a permissions boundary |
| **Assignment** | a user or group, a permission set and an AWS account |
| **Role** | created by Identity Center in each assigned account, named `AWSReservedSSO_<set>_<suffix>`; it can be assumed only by Identity Center users |

Customer managed policies in a permission set (and boundaries) must already exist, with the **same name and path**, in every account where the set is assigned. Identity Center only attaches them.

The roles count against the IAM role quota of each account (1,000 roles by default), so an account that is already close to it needs a quota request first. You cannot edit these roles in IAM; change the permission set instead.

## Setting access up from the CLI

The console is the usual place, but the same steps exist in the `sso-admin` API, which you want in Terraform or a script:

```
INSTANCE=$(aws sso-admin list-instances \
  --query 'Instances[0].InstanceArn' --output text)

PSET=$(aws sso-admin create-permission-set \
  --instance-arn "$INSTANCE" \
  --name ShopPowerUser \
  --session-duration PT4H \
  --query 'PermissionSet.PermissionSetArn' --output text)

aws sso-admin attach-managed-policy-to-permission-set \
  --instance-arn "$INSTANCE" \
  --permission-set-arn "$PSET" \
  --managed-policy-arn arn:aws:iam::aws:policy/PowerUserAccess

aws sso-admin create-account-assignment \
  --instance-arn "$INSTANCE" \
  --target-id 123456789012 --target-type AWS_ACCOUNT \
  --permission-set-arn "$PSET" \
  --principal-type GROUP --principal-id "$GROUP_ID"
```

`$GROUP_ID` is the group's id from the identity store. The duration uses the ISO 8601 form (`PT4H` is four hours).

## Least privilege for people

Identity Center makes it cheap to hand a person several permission sets in one account, and then choose at sign-in. Use that:

| Permission set | Policy | Who |
|---|---|---|
| `ShopReadOnly` | `ReadOnlyAccess` | everyone, in every account, as the default |
| `ShopPowerUser` | `PowerUserAccess` (everything except managing IAM users and groups) | engineers, in non-production |
| `ShopDeployProd` | custom, narrow | a smaller group, in production, with a short session |
| `ShopAdmin` | `AdministratorAccess` | platform team, used rarely |

Rules of thumb: **assign groups**, never single users, so that joining or leaving a team is one membership change; make the session of the powerful sets short; and pick the smallest set that does the task each time you sign in. Access Analyzer (a later module) tells you which permissions a set never uses.

## Signing in and sessions

Day to day, engineers use the CLI against the same portal:

```
aws configure sso
aws sso login --profile shop-prod
aws sts get-caller-identity --profile shop-prod
```

The CLI and SDK section shows the profile this creates. The browser opens, the user signs in with MFA, and the CLI gets short-lived role credentials per profile. Two timers decide how long that lasts (the roles Identity Center generates allow up to 12 hours, and the permission set's value is what applies):

| Timer | Default | Range |
|---|---|---|
| **Permission set session** (the length of the role session in the account) | 1 hour | 1 to 12 hours |
| **Portal session** (how long the person stays signed in to Identity Center) | 8 hours | up to 90 days |

For MFA, Identity Center supports FIDO2 authenticators (built-in ones and security keys), authenticator apps and, with Active Directory, RADIUS. A user may register up to eight devices (up to two apps and six FIDO). You can require MFA at every sign-in, only from a new device or browser, or from an unknown network address. Prefer FIDO2: it is bound to the site and cannot be phished.

## Taking access away

Leaving the company must be fast and complete:

1. Disable the user in the identity source, which stops new portal sessions.
2. Delete the user's active portal sessions in Identity Center.
3. Remove every assignment (directly and through groups), so no new role can be assumed.
4. Keep an SCP deny for that user in place for **12 hours**, because role sessions already issued keep working until they expire.

The last point is why short permission set sessions matter. With the 1 hour default, the window is an hour, not half a day.

> **Note:** Identity Center roles cannot be revoked with the "Revoke active sessions" button in IAM. Use the Identity Center procedure above.

> **Key idea:** give people one identity in Identity Center and let assignments of group, permission set and account create the roles; keep sessions short, MFA phishing-resistant, and make offboarding a membership change plus a time-boxed deny.
