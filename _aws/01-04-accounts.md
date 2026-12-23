---
title: "Accounts"
order: 4
level: aws-basics
summary: "What an AWS account is, why it is the main isolation and billing boundary, what the root user can do that nobody else can, and how to lock it down."
topics: ["AWS account", "root user", "MFA", "account ID"]
takeaways:
  - "An account is the container for resources, the security boundary and the default billing unit, with a 12-digit ID."
  - "Nothing crosses accounts by default; sharing needs an explicit grant on both sides, which makes accounts good blast-radius walls."
  - "The root user is the email and password you signed up with; use it only for the few tasks that need it."
  - "Give the root user a strong password and MFA (up to 8 devices) and never create access keys for it."
  - "Do daily work with an administrative identity that uses temporary credentials, never the root user."
---

## What an account is

An AWS account is the formal relationship between you and AWS, and, in practice, the **container** you build in. Every resource you create belongs to exactly one account, and its ARN contains that account's ID. The ID is a unique 12-digit number such as `123456789012`.

An account does three jobs at once.

| Job | What it means |
|---|---|
| **Resource container** | an S3 bucket, an RDS database or an EC2 instance is created inside one account |
| **Security boundary** | identities (users, roles) and their permission policies live in the account; people with credentials for it get what the policies allow |
| **Billing unit** | cost is allocated per account by default, so splitting accounts splits the bill |

Between accounts there is **no access by default**. If production and non-production are two accounts, a developer in the second one cannot read the first one's data until someone grants it explicitly. That is why mature setups use many accounts: a mistake, a leaked key or a runaway bill stays inside one account.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 240" role="img" aria-label="Two accounts, shop-prod and shop-dev, each a box with its own resources, identities and bill. A dashed gap between them means no access by default. Inside shop-prod, the root user is a rarely used identity and an administrative role is used every day.">
    <rect class="band" x="0" y="0" width="330" height="206" rx="10" />
    <text class="band-label" x="16" y="18">Account shop-prod</text>
    <rect class="band" x="370" y="0" width="330" height="206" rx="10" />
    <text class="band-label" x="386" y="18">Account shop-dev</text>
    <g class="node node--call"><rect x="20" y="44" width="290" height="34" rx="6" /><text x="165" y="61">root user: rare tasks only</text></g>
    <g class="node node--proc"><rect x="20" y="92" width="290" height="34" rx="6" /><text x="165" y="109">admin role: daily work</text></g>
    <g class="node node--proc"><rect x="20" y="140" width="290" height="34" rx="6" /><text x="165" y="157">resources + their own bill</text></g>
    <g class="node node--muted"><rect x="390" y="44" width="290" height="34" rx="6" /><text x="535" y="61">root user: rare tasks only</text></g>
    <g class="node node--muted"><rect x="390" y="92" width="290" height="34" rx="6" /><text x="535" y="109">admin role: daily work</text></g>
    <g class="node node--muted"><rect x="390" y="140" width="290" height="34" rx="6" /><text x="535" y="157">resources + their own bill</text></g>
    <text class="edge-label" x="350" y="228">no access between accounts by default</text>
  </svg>
  <figcaption>Each account has its own root user, identities, resources and bill; nothing is shared until someone grants it</figcaption>
</figure>

An account also lives in one **partition**: ordinary accounts in `aws`, China accounts in `aws-cn`, GovCloud accounts in `aws-us-gov`. A partition is a group of Regions, and an account only sees its own partition's Regions.

> **Note:** A newer sign-up flow can create accounts with preconfigured defaults and group them in "projects". If you have regulated workloads or need full control over networking, security services and where content is stored, use the advanced sign-up.

To see which account your credentials belong to:

```
aws sts get-caller-identity --query Account --output text
```

That prints the 12-digit ID. Check it before any destructive command, especially when several profiles exist (the CLI & SDKs section covers profiles). The plain command, without `--query`, also shows the ARN of the identity you are using.

## The root user

When you create an account you get one sign-in identity with complete access to everything in it: the **root user**. Its credentials are the email address and password used at sign-up. It can reach every service, every resource and the billing data. That power is the reason to keep it locked away.

Only a short list of tasks needs it. Everything else, including all daily work, should use another identity.

| Root-only task | Note |
|---|---|
| Change account settings of a standalone account (email, root password, root access keys) | in an organization, management can do it centrally |
| Close the account, or reopen a closed one | an organization closes member accounts from its management account |
| Restore IAM permissions after the only administrator removed their own | |
| Turn on IAM access to the Billing console, and a few billing and tax-invoice tasks | |
| Configure MFA delete on an S3 bucket | |
| Fix a bucket policy or a queue policy that denies everyone | member accounts can use the central privileged-task feature instead |
| Sign up for GovCloud, register as a Reserved Instance Marketplace seller | rare |

### Lock it down

| Rule | Detail |
|---|---|
| **Strong, unique password** | 8 to 128 characters, at least three of: upper case, lower case, digits, symbols; not the same as the account name or email; store it in a password manager that does not depend on this account |
| **MFA** | required for every root user; register within 14 days of the first sign-in attempt; up to 8 devices, of a mix of passkeys or security keys, hardware TOTP tokens and authenticator apps; register at least two |
| **No access keys** | the root user has no use for long-term keys; a leaked root key is a full account compromise |
| **Group email address** | an address that forwards to several people, used for nothing else, so AWS can always reach someone |
| **Split recovery** | one group controls the root mailbox, another controls the phone number, so no single person can recover the account alone |
| **Monitor it** | alert on any root sign-in or API call (CloudWatch or EventBridge rules; GuardDuty can notify too); AWS Config and Security Hub have checks for root MFA and root access keys |

In an organization with many accounts there is one more rule: **remove the root credentials from member accounts** (password, access keys, signing certificates, MFA) with centralized root access. New accounts created by Organizations start without root credentials. When a root-only task is needed in such an account, the management account (or a delegated administrator) performs it as a short, logged privileged session. The management account itself keeps root MFA. The Accounts & Organizations section builds this.

## Who does the daily work

Create an **administrative identity** and use it instead. The recommended shape depends on how many accounts you have:

| Setup | Daily identity | Credentials |
|---|---|---|
| One standalone account | IAM roles that people assume | temporary, per session |
| Many accounts in an organization | workforce users in IAM Identity Center | temporary, issued at sign-in |

Both avoid IAM users with passwords and access keys, because long-term credentials leak. The IAM, Roles & federation and CLI & SDKs sections are about exactly this.

> **Key idea:** An account is a container, a security wall and a bill; guard the root user with MFA, a group email and no keys, and give people and pipelines temporary credentials for everything else.
