---
title: "Delegated admins"
order: 7
level: organizations
summary: "How AWS services work across all accounts (trusted access and service-linked roles), how to move their administration out of the management account, and where each one belongs."
topics: ["trusted access", "delegated administrator", "register-delegated-administrator", "delegation policy"]
takeaways:
  - "Trusted access lets a service act in every account through a service-linked role; enable it from the service itself."
  - "A delegated administrator is a member account that runs a service for the whole organization."
  - "Some services allow one delegated administrator (GuardDuty, Security Hub, Macie), others several (StackSets, up to 5)."
  - "Put security services in security-tooling, backups in a backup account and network tools in the network account."
  - "An account that is a delegated administrator cannot be removed from the organization until you deregister it."
---

## Services that work on the whole organization

Many AWS services can look across every account of an organization: threat detection, configuration history, backups, patching, IP address management. They do it in two steps.

| Concept | What it is |
|---|---|
| **Trusted access** | you allow a named service to operate in the organization; it can then create a **service-linked role** in each account whenever it needs one, with the permissions that service documents |
| **Delegated administrator** | a member account that you register as the administrator of that service for all accounts, so people use it instead of the management account |

Trusted access does not change what your users and roles can do. It lets the service itself do its work in the member accounts, and new accounts get covered as soon as they join.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 208" role="img" aria-label="The management account shop-mgmt registers delegated administrators. Below it four member accounts each administer services for the whole organization: security-tooling for GuardDuty and Security Hub, network for IPAM and Network Manager, backup for AWS Backup and backup policies, and ops-tools for Systems Manager and StackSets.">
    <defs><marker id="a0507-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="285" y="1" width="200" height="38" rx="6" /><text x="385" y="20">shop-mgmt</text></g>
    <path class="edge" d="M385 39V66" />
    <path class="edge" d="M100 66H670" />
    <path class="edge" d="M100 66V94" marker-end="url(#a0507-head)" />
    <path class="edge" d="M290 66V94" marker-end="url(#a0507-head)" />
    <path class="edge" d="M480 66V94" marker-end="url(#a0507-head)" />
    <path class="edge" d="M670 66V94" marker-end="url(#a0507-head)" />
    <text class="edge-label" x="590" y="58">register-delegated-administrator</text>
    <g class="node node--proc"><rect x="15" y="96" width="170" height="104" rx="8" /><text x="100" y="119">security-tooling</text><text x="100" y="147">GuardDuty</text><text x="100" y="175">Security Hub</text></g>
    <g class="node node--proc"><rect x="205" y="96" width="170" height="104" rx="8" /><text x="290" y="119">network</text><text x="290" y="147">IPAM</text><text x="290" y="175">Network Manager</text></g>
    <g class="node node--proc"><rect x="395" y="96" width="170" height="104" rx="8" /><text x="480" y="119">backup</text><text x="480" y="147">AWS Backup</text><text x="480" y="175">backup policies</text></g>
    <g class="node node--proc"><rect x="585" y="96" width="170" height="104" rx="8" /><text x="670" y="119">ops-tools</text><text x="670" y="147">Systems Manager</text><text x="670" y="175">StackSets</text></g>
  </svg>
  <figcaption>The management account only registers; the member accounts do the day-to-day administration of each service</figcaption>
</figure>

## Enable, then delegate

The order matters, and so does where you do it.

1. **Enable trusted access, from the service.** Use that service's own console or CLI where it has one. It can then create what it needs, and later clean it up. Enabling or disabling it with the Organizations calls skips that setup and cleanup, which is why the docs advise against it. If you disable trusted access, the service can no longer act in new accounts, and some services leave stale data behind.
2. **Register a delegated administrator.** Many services have a "delegated administrator" setting in their own console. For those that support it, the Organizations call works too:

```
aws organizations list-aws-service-access-for-organization
aws organizations register-delegated-administrator --account-id 111122223333 --service-principal guardduty.amazonaws.com
aws organizations list-delegated-administrators --service-principal guardduty.amazonaws.com
aws organizations list-delegated-services-for-account --account-id 111122223333
aws organizations deregister-delegated-administrator --account-id 111122223333 --service-principal guardduty.amazonaws.com
```

3. **Sign in to the delegated account** and manage the service from there.

A delegated administrator gets the service-specific permissions the service defines, plus read-only access to Organizations (listing accounts, OUs, policies, handshakes). It cannot create or invite accounts and cannot change the organization; those stay with the management account.

| Rule | Detail |
|---|---|
| **Per service** | each service has its own rules on how many delegated administrators and in which Regions |
| **One only** | for example GuardDuty, Security Hub and Macie allow one delegated administrator per organization |
| **Several** | for example StackSets (up to 5 member accounts), Health (up to 5), S3 Storage Lens, VPC Reachability Analyzer |
| **Regions** | some services delegate per Region: do it in your home Region and every Region you operate in |
| **Power** | StackSets delegation gives full permission to deploy into the organization's accounts, and it cannot be limited to certain OUs |
| **SCPs** | SCPs apply to delegated administrator accounts, because they are member accounts |
| **Removal** | you cannot remove an account that is a delegated administrator until you deregister it |

## Where each service belongs

AWS suggests putting each service in the account whose team owns it, so the management account does none of it.

| Account | Delegated services |
|---|---|
| **Security tooling** | GuardDuty, Security Hub, Inspector, Macie, Detective, Firewall Manager, IAM Access Analyzer (organization-wide analyzer), CloudTrail organization trail management, Config aggregator, Audit Manager |
| **Identity** | IAM Identity Center, the delegated administrator for IAM (centralized root access), organization policy management |
| **Backup** | AWS Backup and the delegation of backup policies |
| **Network** | IPAM, Network Manager, VPC Reachability Analyzer |
| **Operations tooling** | Systems Manager (Change Manager, Explorer, OpsCenter), CloudFormation StackSets, AWS Health, License Manager, Account Management (alternate contacts) |

Put GuardDuty, Security Hub and Macie in the same account: the findings stay one click apart.

## Delegating policy management

There is a second kind of delegation. By default only the management account can create and attach organization policies. A **resource-based delegation policy** lets chosen member accounts do it, for chosen policy types.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListAndDescribeStructure",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
      "Action": [
        "organizations:DescribeOrganization",
        "organizations:DescribeOrganizationalUnit",
        "organizations:DescribeAccount",
        "organizations:ListRoots",
        "organizations:ListOrganizationalUnitsForParent",
        "organizations:ListParents",
        "organizations:ListChildren",
        "organizations:ListAccounts",
        "organizations:ListAccountsForParent",
        "organizations:ListTagsForResource"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ManageTagPoliciesOnly",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
      "Action": [
        "organizations:DescribePolicy",
        "organizations:ListPolicies",
        "organizations:ListPoliciesForTarget",
        "organizations:ListTargetsForPolicy",
        "organizations:CreatePolicy",
        "organizations:UpdatePolicy",
        "organizations:DeletePolicy",
        "organizations:AttachPolicy",
        "organizations:DetachPolicy"
      ],
      "Resource": "*",
      "Condition": {
        "StringLikeIfExists": {
          "organizations:PolicyType": "TAG_POLICY"
        }
      }
    }
  ]
}
```

The management account saves it with `put-resource-policy` and reads it back with `describe-resource-policy`. Two follow-ups are easy to miss: the people in the delegated account still need **IAM permissions** for the same actions, and since 30 June 2026 the delegation policy no longer accepts `NotAction` or `NotResource` (older ones keep working).

```
aws organizations put-resource-policy --content file://delegation-policy.json
aws organizations describe-resource-policy
```

Delegated policy administrators can manage policies created by any account of the organization, the management account's included, so scope them to the policy types they need.

> **Note:** Creating accounts and inviting accounts cannot be delegated. Only the management account does those.

> **Key idea:** Enable trusted access from the service, register a member account as its delegated administrator, and spread the services across the security, backup, network and operations accounts so the management account stays idle.
