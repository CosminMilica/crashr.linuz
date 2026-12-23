---
title: "Identities"
order: 1
level: iam
summary: "Who can call AWS: the root user, IAM users, groups and roles, why people should sign in through Identity Center and workloads should use roles, and how to audit old credentials."
topics: ["root user", "IAM user", "IAM role", "credentials"]
takeaways:
  - "A principal makes a request; the root user, IAM users and role sessions can be principals, a group cannot."
  - "Users and the root user hold long-term credentials; a role gives temporary ones each time it is assumed."
  - "Use the root user only for the few tasks that need it: MFA on, no access keys, a shared mailbox."
  - "A new IAM user, group or role can do nothing until a policy allows it."
  - "`aws iam generate-credential-report` lists every user's password, keys and MFA status for audits."
---

## Who is calling?

Every call to AWS, from the console, the CLI or an SDK, is a **request** made by a **principal**. IAM (Identity and Access Management) answers two questions for each request: who are you (authentication) and may you do this (authorization). This module is about the first question and the kinds of identity you can create. The rest of the section covers the second one.

The service is free, global (not tied to one Region) and lives in every account. What you configure in it is the foundation of everything else in the course: a VPC, a bucket or a database is only as safe as the identities that may touch it.

| Identity | What it is | Credentials | Typical use |
|---|---|---|---|
| **Root user** | the sign-in identity created with the account (email plus password) | long-term | a handful of account-level tasks, then locked away |
| **IAM user** | a named identity inside one account | long-term: console password, access keys | break-glass access, software that cannot use a role |
| **IAM group** | a set of IAM users that share policies | none | keeps permissions for many users in one place |
| **IAM role** | an identity with permissions but no password or keys of its own | temporary, issued each time someone assumes it | workloads, people signing in through federation, cross-account access |

Two words are easy to mix up. An **identity** is something you attach permissions to: a user, a group or a role. A **principal** is the caller of one request: the root user, a user, or a role session. A group is an identity but never a principal, because a group cannot sign in or send a request; it only collects permissions for its members.

<figure class="flow" style="--w: 730px">
  <svg viewBox="-2 -2 734 242" role="img" aria-label="Three ways to get credentials. A person signs in through IAM Identity Center and receives a role session with temporary credentials. A workload on AWS, such as an EC2 instance or an ECS task, receives a role session from its service role. Only a legacy tool outside AWS uses an IAM user with long-term access keys. All three then call the AWS API.">
    <defs><marker id="a0301-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="6" width="150" height="40" rx="6" /><text x="75" y="26">a person</text></g>
    <g class="node node--proc"><rect x="0" y="100" width="150" height="40" rx="6" /><text x="75" y="120">a workload</text></g>
    <g class="node node--muted"><rect x="0" y="194" width="150" height="40" rx="6" /><text x="75" y="214">a legacy tool</text></g>
    <g class="node node--call"><rect x="230" y="6" width="190" height="40" rx="6" /><text x="325" y="26">Identity Center</text></g>
    <g class="node node--call"><rect x="230" y="100" width="190" height="40" rx="6" /><text x="325" y="120">service role</text></g>
    <g class="node node--muted"><rect x="230" y="194" width="190" height="40" rx="6" /><text x="325" y="214">IAM user + keys</text></g>
    <g class="node node--ok"><rect x="500" y="6" width="230" height="134" rx="6" /><text x="615" y="56">role session</text><text x="615" y="86">temporary keys</text></g>
    <g class="node node--muted"><rect x="500" y="194" width="230" height="40" rx="6" /><text x="615" y="214">long-term keys</text></g>
    <path class="edge" d="M150 26H228" marker-end="url(#a0301-arrow)" />
    <path class="edge" d="M150 120H228" marker-end="url(#a0301-arrow)" />
    <path class="edge" d="M150 214H228" marker-end="url(#a0301-arrow)" />
    <path class="edge" d="M420 26H498" marker-end="url(#a0301-arrow)" />
    <path class="edge" d="M420 120H498" marker-end="url(#a0301-arrow)" />
    <path class="edge" d="M420 214H498" marker-end="url(#a0301-arrow)" />
  </svg>
  <figcaption>Prefer the two paths that end in a role session; an IAM user with keys is the last resort</figcaption>
</figure>

## The root user

When you create an account you also get the root user. It has full access to everything in the account, and unlike every other identity, identity-based policies cannot restrict it. (An Organizations policy on the account can; the Accounts & Organizations section covers that.) That makes it the most valuable credential you own.

Rules that follow from this:

- Do not use it for daily work, not even administration. Create an administrative identity for that (in Identity Center for a multi-person setup).
- Turn on MFA for it. Do not create access keys for it.
- Use a mailbox that several trusted people can read, not one person's address, and store the password in a place that does not depend on this same account.
- Keep it for the tasks only the root user can do: changing the account's email, password or root access keys, closing or reopening the account, restoring access when the only administrator has locked themselves out, some billing settings, and unlocking an S3 bucket or SQS queue whose resource policy denies everyone.
- In an organization, member accounts can have their root credentials removed. The management account can then run the few privileged tasks on a member account for you, which is safer than keeping a root password per account.

> **Note:** You cannot attach an identity-based policy to the root user or set a permissions boundary for it. You can name it as a principal in a resource-based policy, and an Organizations service control policy on its account does apply to it.

## IAM users

An IAM user belongs to exactly one account. It has a friendly name and an ARN such as `arn:aws:iam::123456789012:user/ci-legacy`, plus a unique ID (it starts with `AIDA`). It can hold any of these credentials:

- a **console password**,
- **access keys** (an access key ID and a secret) for the CLI and SDKs,
- SSH keys or service-specific credentials for a few services,
- server certificates (for HTTPS in Regions where ACM is missing; use ACM instead).

A brand-new user has no permissions at all, and one created from the CLI has no credentials either. Both come from your choices later.

AWS's advice is to use IAM users only when federation does not fit:

| Case | Why a user is still used |
|---|---|
| Software outside AWS that cannot assume a role | it needs a fixed key pair |
| A third-party tool that does not support Identity Center | same reason |
| Emergency access | for the day the identity provider is down; protect it with MFA and keep it unused |
| A few services that sign in with their own credential type (for example Amazon Keyspaces) | service-specific credentials |

For anything else, humans should use IAM Identity Center (or another federated sign-in) and workloads should use roles. Both end in temporary credentials, so there is nothing to leak for years and nothing to rotate by hand. How the CLI gets those credentials is in the CLI & SDKs section; how a workload assumes its role, and OIDC for CI, are in the Roles & federation section.

> **Note:** When a request does need long-term keys, never put them in code or in an image. Rotate them, give each one a single owner, and delete them when the job is done. A user can have at most two access keys, so you can create a new one before removing the old.

## Groups

A group collects users so that you can attach a policy once. Add a person to the `shop-developers` group and they get what the group has; move them to another group when their job changes.

- A user can belong to many groups, and a group can hold many users.
- Groups cannot contain other groups.
- No group contains everybody by default; make one if you want it.
- A group cannot be a `Principal` in a policy, only a place to attach identity-based policies.

Groups matter less than they used to. With Identity Center, the people-to-permissions mapping lives there, and IAM groups are mostly left for the few IAM users that remain.

## Roles

A role has permissions and a trust definition (who may use it), but no password and no keys. Whoever is allowed to **assume** it gets temporary credentials for one session. The caller can be:

- a user or role in the same account or another one,
- an AWS service acting for you (EC2, Lambda, ECS tasks),
- a person or a CI job from an external identity provider (OIDC or SAML).

Two special kinds show up in every account. A **service role** is a role that a service assumes to do work for you, which you create and own. A **service-linked role** is predefined by one service and owned by it: you can see it but not edit its permissions, and you should not delete it by hand.

Roles are how the shop's API container will reach its bucket and its queue: the container is given the role, never keys. The mechanics (trust policies, `AssumeRole`, session length) belong to the next IAM module in the course, on roles and federation.

## Which identity for which job?

| Who or what | Use | Not |
|---|---|---|
| A developer or operator | Identity Center user, or federation from your identity provider, signing in to a role | an IAM user per person |
| A Jenkins or GitHub job | a role reached with OIDC or an instance role | stored access keys in credentials |
| An EC2 instance, ECS task or Lambda function | its own role | keys in environment variables or files |
| Another account | a role the other account can assume | a shared user |
| A box outside AWS with no other option | an IAM user with one key pair, tightly scoped | the root user's keys |
| The account owner, rarely | the root user with MFA | everyday admin work |

## Who am I right now?

When a call fails, check which identity you are before you change a policy. `aws sts get-caller-identity` needs no permission and shows the principal of your current credentials:

```
aws sts get-caller-identity
```

```
{
    "UserId": "AIDASAMPLEUSERID",
    "Account": "123456789012",
    "Arn": "arn:aws:iam::123456789012:user/DevAdmin"
}
```

For a role session the `Arn` has the form `arn:aws:sts::123456789012:assumed-role/shop-api/session-name`: the role name, then the name of the session. That difference (the `user/` form against the `assumed-role/` form) matters when you read policies in the evaluation module.

## Credential hygiene

Old users and keys are the usual way accounts get breached. Three read-only commands give you the facts:

```
aws iam generate-credential-report
aws iam get-credential-report --query Content --output text | base64 --decode > report.csv
aws iam list-access-keys --user-name ci-legacy
aws iam get-access-key-last-used --access-key-id AKIAIOSFODNN7EXAMPLE
```

The credential report is a CSV with one row per user and the root user: when the password and each key were created, rotated and last used, and whether MFA is on. IAM keeps a report for four hours, so asking again sooner returns the same file. It lists the first two access keys per user and passwords, not every kind of credential, so use `list-access-keys` for the keys of one user.

A simple review once a month:

1. Every user with a password but no MFA.
2. Every key not used for 90 days (or whatever period you choose): deactivate it, wait, then delete it.
3. Every user that nobody can explain: ask the owner, then remove it.
4. The root user row: no access keys, and a recent login only when you expected one.

A few quotas to remember (the defaults can be raised; the Service Quotas pages list them): 300 groups, 1,000 roles and 1,500 customer managed policies per account, and ten managed policies attached to a user or group (twenty for a role).

> **Key idea:** Use the root user almost never, give people federated sign-in and workloads roles, and treat every IAM user and access key as a debt to audit and remove.
