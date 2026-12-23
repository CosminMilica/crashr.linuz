---
title: "Member accounts"
order: 4
level: organizations
summary: "Creating, inviting, reaching, removing and closing member accounts, what AWS sets up in a new account, and how to remove the root user from every member account."
topics: ["create-account", "OrganizationAccountAccessRole", "close-account", "centralized root access"]
takeaways:
  - "`create-account` needs a unique email and name; the new account starts in the root, so move it into an OU afterwards."
  - "Organizations creates the role `OrganizationAccountAccessRole` in accounts it creates, not in accounts you invite."
  - "Removing an account makes it standalone and drops every organization policy; closing it starts a 90-day closed period."
  - "Closures are rate limited (3 at a time, 250 or 20% per 30 days), so recycle sandbox accounts instead."
  - "Centralized root access deletes member root credentials, and `sts:AssumeRoot` runs the rare root-only tasks in a short session."
---

## Create an account

An account created through Organizations is a full AWS account, with no sign-up form and no payment method of its own: it is billed to the management account. You need an email address that is not used by any other AWS account (it becomes the root user's login) and a name.

```
aws organizations create-account --email shop-prod@example.com --account-name shop-prod --tags Key=Environment,Value=prod
aws organizations describe-create-account-status --create-account-request-id car-examplecreateaccountrequestid111
```

The first call returns a request ID and the state `IN_PROGRESS`. Poll the second one until the state is `SUCCEEDED`, then read the new account ID from it. Up to five creations can run at once.

| Detail | Rule |
|---|---|
| **Name and email** | follow a naming pattern, and use group addresses with a plus tag, such as `workloads+shop+prod@example.com`, so you can tell accounts apart |
| **Where it lands** | always in the **root**; move it with `move-account` to its OU afterwards |
| **Policies** | those attached to the root apply to the new account immediately |
| **Tags** | up to 50 per account; use them for environment, owner, cost center and project |
| **Contact data** | company name, address, phone and website are copied from the management account |
| **Billing access** | IAM users and roles can see billing data by default (the `--iam-user-access-to-billing` option controls it) |

What AWS puts in the new account:

| Item | Purpose |
|---|---|
| **`OrganizationAccountAccessRole`** | an IAM role that lets users and roles of the management account administer the new account; the name is changeable at creation (`--role-name`) but use the same one everywhere |
| **`AWSServiceRoleForOrganizations`** | a service-linked role that lets Organizations integrate with other services |
| **No root credentials** | a created account has no root password to recover, unless you enable recovery for it |

> **Note:** If the organization is governed by AWS Control Tower, create accounts through Control Tower instead. An account made directly in Organizations is not enrolled there. The Control Tower module covers it.

## Reaching a member account

| Way | Use it for |
|---|---|
| **IAM Identity Center** | people: they sign in to the access portal and pick an account and role; this is the normal path |
| **`OrganizationAccountAccessRole`** | automation and break-glass from the management account, through `sts:AssumeRole` |
| **Root user** | almost never, and only with password recovery, because member accounts have no root credentials by default |

```
aws sts assume-role --role-arn arn:aws:iam::123456789012:role/OrganizationAccountAccessRole --role-session-name org-admin
```

The role grants full administrative control, so treat the right to assume it like the right to be an administrator of every account. It is also subject to the SCPs that apply to the member account.

## Inviting an existing account

An account created elsewhere (a team's old account, an acquisition) joins through an **invitation**, a handshake that the owner accepts.

```
aws organizations invite-account-to-organization --target Id=111122223333,Type=ACCOUNT
```

| Detail | Rule |
|---|---|
| **Expiry** | an invitation lasts 15 days; a pending one counts against the account quota |
| **Access role** | `OrganizationAccountAccessRole` is **not** created for invited accounts; create it by hand with a trust policy for the management account |
| **Billing** | from acceptance on, the management account pays for the account |
| **Policies** | policies of the root apply as soon as the account is in; review them against what the account already runs |

Use a Transitional OU for accounts that join this way, and move them to a final OU once you know what they run.

## Leaving, removing, closing

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="The life of a member account. It is created or invited, starts in the root of the organization, is moved into an OU, and becomes active. From active, removing it makes it a standalone account, and closing it moves it to the closed state for 90 days before it is permanently closed.">
    <defs><marker id="a0504-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="170" height="38" rx="6" /><text x="86" y="20">create / invite</text></g>
    <g class="node node--proc"><rect x="211" y="1" width="170" height="38" rx="6" /><text x="296" y="20">in the root</text></g>
    <g class="node node--proc"><rect x="421" y="1" width="170" height="38" rx="6" /><text x="506" y="20">move to an OU</text></g>
    <g class="node node--ok"><rect x="631" y="1" width="130" height="38" rx="6" /><text x="696" y="20">ACTIVE</text></g>
    <path class="edge" d="M171 20H211" marker-end="url(#a0504-head)" />
    <path class="edge" d="M381 20H421" marker-end="url(#a0504-head)" />
    <path class="edge" d="M591 20H631" marker-end="url(#a0504-head)" />
    <path class="edge" d="M655 39V70H475V100" marker-end="url(#a0504-head)" />
    <path class="edge" d="M705 39V100" marker-end="url(#a0504-head)" />
    <text class="edge-label" x="560" y="62">remove</text>
    <text class="edge-label" x="738" y="70">close</text>
    <g class="node node--muted"><rect x="380" y="100" width="190" height="38" rx="6" /><text x="475" y="119">standalone</text></g>
    <g class="node node--call"><rect x="590" y="100" width="170" height="38" rx="6" /><text x="675" y="119">CLOSED 90 days</text></g>
  </svg>
  <figcaption>A member account is born in the root, lives in an OU, and ends either as a standalone account or closed</figcaption>
</figure>

| | Remove or leave | Close |
|---|---|---|
| **Command** | `remove-account-from-organization` (management account) or `leave-organization` (the member) | `close-account` |
| **Result** | the account stays alive as a standalone account | the account is closed; it shows as `CLOSED` for 90 days, then is permanently closed |
| **Needs** | contact data, a support plan and a payment method on the account, else `ConstraintViolationException` | all-features mode to close from Organizations |
| **Policies** | none apply any more, so SCP limits disappear | n/a |
| **Cost data** | the account loses Cost Explorer history from its time as a member; the management account keeps it | n/a |
| **Other effects** | tags on the account are deleted; the access role the management account created is not deleted; organization agreements stop covering it | the account still counts toward the account quota until permanently closed |

Rules that bite:

- an account you created must be at least **4 days** old before you can remove it; invited accounts have no wait;
- an account that is a delegated administrator for a service cannot be removed until you deregister it;
- you can close **3** accounts at a time and 20% of member accounts, or 250, whichever is higher, per 30 days (at most 1,000); this limit cannot be raised;
- during the 90 days a closed account can still be reinstated, through Support.

Because of those limits, treat sandbox accounts as reusable: clean them and keep them rather than closing and re-creating. And stop members from leaving or closing themselves, with the SCP in the service control policies module.

Account states you can see with `list-accounts`: `PENDING_ACTIVATION`, `ACTIVE`, `SUSPENDED`, `PENDING_CLOSURE`, `CLOSED`. Read `State`, not the older `Status` field, which AWS retires on 9 December 2027.

## No root user in member accounts

A member account has its own root user, and each one is a way in that SSO and SCPs do not cover well. **Centralized root access** removes them.

1. Turn it on once, as an administrator of the management account (or the delegated administrator for IAM):

```
aws organizations enable-aws-service-access --service-principal iam.amazonaws.com
aws iam enable-organizations-root-credentials-management
aws iam enable-organizations-root-sessions
```

2. Delete the root credentials of existing member accounts: password, access keys, signing certificates, and the MFA devices. Accounts that Organizations creates start with none.
3. When a root-only task is unavoidable, take a **privileged session** instead of signing in:

```
aws sts assume-root --target-principal 111122223333 --task-policy-arn arn=arn:aws:iam::aws:policy/root-task/IAMDeleteRootUserCredentials --duration-seconds 900
```

The session is short and limited to one task policy: `IAMAuditRootUserCredentials`, `IAMCreateRootUserPassword`, `IAMDeleteRootUserCredentials`, `S3UnlockBucketPolicy` or `SQSUnlockQueuePolicy`. The caller needs the `sts:AssumeRoot` permission explicitly, cannot be the root user, and must use a Regional STS endpoint (the global endpoint does not support it). The unlock policies fix the case that is hardest to fix otherwise: a bucket or queue policy that denies everyone. To let a member account's owner reset the root password through its mailbox, take the privileged action "allow password recovery".

As a second layer, an SCP can deny every action to the root user of member accounts except the few you allow, for example reading, writing and deleting bucket policies. The SCP module shows the policy.

> **Key idea:** Create accounts through Organizations (or Control Tower), move each into an OU, reach them through Identity Center, never close an account you can recycle, and remove root credentials from every member account.
