---
title: "Organization basics"
order: 3
level: organizations
summary: "How AWS Organizations is built: the organization, the root, OUs, management and member accounts, feature sets, the main limits, and how to protect the management account."
topics: ["AWS Organizations", "management account", "root", "feature sets"]
takeaways:
  - "An organization has one root, up to 5 levels of OUs below it, one management account and any number of member accounts."
  - "Use the all-features set: consolidated billing alone cannot use SCPs, RCPs or trusted service integrations."
  - "You cannot change which account is the management account, so create the organization from an account made for it."
  - "A new organization allows only 10 accounts by default; only the management account can ask for more, up to 50,000."
  - "Keep the management account almost empty: no workloads, very few people, MFA on its root user."
---

## The building blocks

AWS Organizations lets you manage many accounts as one unit. It is a global service, hosted in `us-east-1`, so you use that Region for its quotas, its CLI calls and its SDK clients no matter where your workloads run.

| Term | What it is |
|---|---|
| **Organization** | the collection of accounts you manage centrally, arranged in a tree |
| **Root** | the top of the tree, one per organization, created for you; policies attached here reach everything below |
| **Organizational unit (OU)** | a group of accounts or other OUs; nesting is allowed up to five levels below the root |
| **Management account** | the account that created the organization; it pays all charges and can do everything Organizations can do; it cannot be changed later |
| **Member account** | any other account in the organization; it belongs to only one organization at a time |
| **Policy** | a document attached to the root, an OU or an account to control something for everything below it |
| **Delegated administrator** | a member account allowed to manage a service or policies on the organization's behalf |

The management account sits in the tree like any other account, usually in the root, but it behaves differently: authorization policies (SCPs and RCPs) never restrict it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 164" role="img" aria-label="An organization as a chain. The root contains the Workloads OU, which contains the Prod OU, which contains the account shop-prod. Policies attached at each level flow downward and are inherited. The management account shop-mgmt sits beside the root and is not restricted by authorization policies.">
    <defs><marker id="a0503-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="150" height="38" rx="6" /><text x="76" y="20">Root</text></g>
    <g class="node node--proc"><rect x="209" y="1" width="150" height="38" rx="6" /><text x="284" y="20">Workloads OU</text></g>
    <g class="node node--proc"><rect x="417" y="1" width="150" height="38" rx="6" /><text x="492" y="20">Prod OU</text></g>
    <g class="node node--ok"><rect x="625" y="1" width="130" height="38" rx="6" /><text x="690" y="20">shop-prod</text></g>
    <path class="edge" d="M151 20H209" marker-end="url(#a0503-head)" />
    <path class="edge" d="M359 20H417" marker-end="url(#a0503-head)" />
    <path class="edge" d="M567 20H625" marker-end="url(#a0503-head)" />
    <text class="edge-label" x="180" y="62">child</text>
    <text class="edge-label" x="388" y="62">child</text>
    <text class="edge-label" x="596" y="62">child</text>
    <text class="edge-label" x="380" y="94">policies are inherited from every level above, down to the account</text>
    <g class="node node--muted"><rect x="1" y="120" width="330" height="38" rx="6" /><text x="166" y="139">shop-mgmt: no SCP or RCP applies</text></g>
  </svg>
  <figcaption>Each level inherits the controls of the levels above it; the management account is the one account the authorization policies skip</figcaption>
</figure>

## Feature sets

| Feature set | You get | Notes |
|---|---|---|
| **All features** (the default, and the recommendation) | everything: consolidated billing, policies, delegated administrators, integration with other services | the one you want |
| **Consolidated billing** only | shared billing and nothing else | no SCPs, RCPs or trusted service access; you can still switch to all features later, but every invited member account must accept the change |

## Limits worth knowing

Quotas apply to the whole organization. Some are hard, some adjustable.

| Limit | Default |
|---|---|
| Accounts in an organization | **10**, adjustable; the request must come from the management account; AWS can grant up to 50,000 depending on your qualifications; new organizations may start below 10 |
| Roots per organization | 1 |
| OUs per organization | 2,000 |
| OU nesting | 5 levels below the root |
| Accounts created at the same time | 5 |
| Invitations in 24 hours | 20, or the account maximum if higher |
| Member accounts closed in 30 days | 20% of member accounts or 250, whichever is higher, at most 1,000; not adjustable |
| Closures in progress at once | 3 |
| Tags on a root, OU or account | 50 |
| An invitation to join stays valid | 15 days |

An invitation counts against the account quota while it is pending, and a closed account counts until it is permanently closed. Some services keep their own account limits on top, for example IAM Identity Center and AWS Control Tower.

## Creating the organization

You create it from an existing account, and that account becomes the management account for good. So do not use the account where the shop already runs. Create a fresh, empty account for this job, protect its root user as the Accounts module describes, and sign in with an administrative identity.

```
aws organizations create-organization --feature-set ALL
aws organizations describe-organization
aws organizations list-roots
```

`list-roots` returns the root ID (it starts with `r-`). OU IDs start with `ou-`. The next commands build the Security OU of the starting tree and put an account in it:

```
aws organizations create-organizational-unit --parent-id r-ab12 --name Security
aws organizations list-organizational-units-for-parent --parent-id r-ab12
aws organizations move-account --account-id 123456789012 --source-parent-id r-ab12 --destination-parent-id ou-ab12-11111111
aws organizations list-accounts --query "Accounts[].[Id,Name,State]" --output table
```

A new organization is the moment to add one default protection: an SCP, covered in the service control policies module, that stops member accounts from leaving the organization or closing themselves. Organizations created in the console after 10 July 2026 get that SCP automatically; organizations created from the CLI, an SDK or CloudFormation, and older organizations, must add it by hand.

Organizations is the thing to put under infrastructure as code from the start. The Terraform course explains the workflow in [Infrastructure as code]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}); the same tree, OUs and policies are ordinary resources.

## Protect the management account

Everything flows from this account: it creates accounts, attaches policies, pays the bill and can enable any service integration. And because authorization policies skip it, nothing outside it can fence it in.

| Practice | Detail |
|---|---|
| **Few people, reviewed often** | limit who can sign in to it, and review who holds its root email, password, MFA and phone every month or quarter |
| **Only tasks that need it** | creating and inviting accounts, attaching policies, enabling integrations, and a short list of billing tasks |
| **No workloads** | no EC2, no buckets with application data; resources here are the ones you cannot place elsewhere |
| **Delegate the rest** | register member accounts as delegated administrators so day-to-day work happens outside |
| **Guard against departures** | an SCP at the root that denies `organizations:LeaveOrganization` and `account:CloseAccount` for member accounts |
| **Root user rules** | strong password, MFA, no access keys, a group mailbox, as in the Accounts module |

Winding down is also gated here: you can delete an organization only after every member account is removed, and deleting it cannot be undone and removes the policies you created. Closing the management account itself requires closing or removing every member account first, and is done as the root user from the Account page.

> **Key idea:** An organization is a tree with one root, nested OUs and a management account you can never swap; create it from a fresh account, use all features, and keep the management account nearly empty and tightly guarded.
