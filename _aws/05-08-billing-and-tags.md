---
title: "Billing & tags"
order: 8
level: organizations
summary: "How consolidated billing works across member accounts (one payer, shared discounts and credits) and how tag policies keep cost tags consistent."
topics: ["consolidated billing", "tag policy", "report_required_tag_for", "credits"]
takeaways:
  - "The management account pays every member account's charges; member bills are informational and cost no extra fee."
  - "Usage is combined for volume tiers, Reserved Instance and Savings Plans discounts, and the free tier."
  - "A member account that leaves loses Cost Explorer history from its time in the organization; the payer keeps it."
  - "A tag policy standardizes tag keys, case and values, but untagged resources never show as noncompliant."
  - "Report required tags first, enforce later, and pair enforcement with an SCP that blocks untagged creation."
---

## Consolidated billing

When accounts live in an organization, billing consolidates automatically. There is nothing to turn on and no extra fee.

| Feature | How it works |
|---|---|
| **One payer** | the management account is charged for all member accounts; member owners are not billed |
| **One bill** | you get a single bill per seller of record, with a combined view and a daily downloadable report |
| **Combined usage** | all accounts count as one for volume pricing tiers, Reserved Instance discounts and Savings Plans, then each account gets its share |
| **Free tier** | applied to the organization's total usage, not account by account; free-tier alerts are opt-in and only the management account can enable them |
| **Member view** | members still see their own usage and charges, never other accounts' |
| **Joining mid-month** | the payer is billed from the day the account joins; the previous owner is billed up to that day |
| **Support plans** | priced per member account; a plan does not automatically cover the others |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 128" role="img" aria-label="Three member accounts, shop-prod, shop-staging and shop-dev, send their usage into one combined pool where volume tiers, Reserved Instance and Savings Plans discounts and the free tier apply, and the management account pays one bill.">
    <defs><marker id="a0508-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="170" height="34" rx="6" /><text x="86" y="18">shop-prod</text></g>
    <g class="node node--proc"><rect x="1" y="45" width="170" height="34" rx="6" /><text x="86" y="62">shop-staging</text></g>
    <g class="node node--proc"><rect x="1" y="89" width="170" height="34" rx="6" /><text x="86" y="106">shop-dev</text></g>
    <path class="edge" d="M171 18H251" marker-end="url(#a0508-head)" />
    <path class="edge" d="M171 62H251" marker-end="url(#a0508-head)" />
    <path class="edge" d="M171 106H251" marker-end="url(#a0508-head)" />
    <g class="node node--ok"><rect x="251" y="1" width="260" height="122" rx="8" /><text x="381" y="24">combined usage</text><text x="381" y="52">volume tiers</text><text x="381" y="80">RI + Savings Plans</text><text x="381" y="108">free tier</text></g>
    <path class="edge" d="M511 62H581" marker-end="url(#a0508-head)" />
    <g class="node node--call"><rect x="581" y="1" width="180" height="122" rx="8" /><text x="671" y="35">management</text><text x="671" y="62">account</text><text x="671" y="89">pays the bill</text></g>
  </svg>
  <figcaption>Every member's usage is pooled for pricing, and the management account pays the one bill</figcaption>
</figure>

Things to know:

- **Discounts follow the pool.** A Reserved Instance or Savings Plan bought in one account can discount matching usage in another. Member bills are only informational, because the payer may reallocate the shared discounts.
- **Credits** apply to the account that owns them first, then to the account with the highest spend, largest service charge first, when credit sharing is on. You can turn credit sharing on or off per account, group accounts with a Cost Category, or limit a single credit to chosen accounts. Only accounts in the organization from the first day of the month contribute to that month's shared credit pool.
- **Leaving costs history.** A member that leaves loses access to the Cost Explorer data from its time as a member. The invoices and bills pages it received stay available, and the payer keeps the Cost Explorer data.
- **Billing access.** Cost tools in a member account see only that account. For the whole picture, sign in to the management account; the Audit and cost section covers Cost Explorer, Budgets and the reports.
- **Account name equals cost line.** The account is the default cost unit, so good names and tags on accounts (environment, owner, cost center) already make the bill readable.

## Tag policies

Tags carry cost and ownership across accounts, so they have to be consistent. `CostCenter`, `costcenter` and `Cost-Center` are three different keys in the bill. A **tag policy** standardizes them for the whole organization.

A tag policy can:

| Rule | What it does |
|---|---|
| **Define the key and its case** | `CostCenter` is the accepted spelling; without a case rule, the policy treats keys as lowercase |
| **List allowed values** | `prod`, `staging`, `dev`; a value can use one `*` wildcard |
| **Enforce** (`enforced_for`) | blocks tagging operations that break the rule, for the resource types you list |
| **Report required tags** (`report_required_tag_for`) | lists resources of the given types that lack the required key |

Limits that surprise people:

- a policy only judges tags that exist: **untagged resources do not appear as noncompliant**, and a report only lists resources that have had at least one user tag;
- enforcement works for a defined list of services and resource types, and a wildcard such as `ec2:ALL_SUPPORTED` covers one service at a time, never all services;
- basic enforcement checks values and case only, it does not demand that a tag exists;
- up to 50 user tags fit on a resource, so required tags must stay well below that;
- reports and the effective policy can take up to 48 hours to catch up with a change.

```json
{
  "tags": {
    "Environment": {
      "tag_key": { "@@assign": "Environment" },
      "tag_value": { "@@assign": ["prod", "staging", "dev", "sandbox"] },
      "enforced_for": { "@@assign": ["ec2:ALL_SUPPORTED"] }
    },
    "CostCenter": {
      "tag_key": { "@@assign": "CostCenter" },
      "report_required_tag_for": { "@@assign": ["ec2:instance", "s3:bucket", "rds:db"] }
    }
  }
}
```

The `policy key` (`Environment`) must match the tag key apart from case. Here `Environment` values are enforced on EC2 and `CostCenter` is only reported as required on three resource types.

Tag policies use the same inheritance operators as declarative policies, so the root can define the keys and an OU can narrow the values with `@@assign`, `@@append` or `@@remove`.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 80" role="img" aria-label="Tag policy inheritance. The root policy defines the tag keys and their case, the Prod OU policy narrows the allowed values, together they form the effective tag policy of an account, and the effective policy is used for compliance reports or for enforcement.">
    <defs><marker id="a0508-head2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="166" height="74" rx="8" /><text x="84" y="24">root policy</text><text x="84" y="52">keys + case</text></g>
    <g class="node node--call"><rect x="199" y="1" width="166" height="74" rx="8" /><text x="282" y="24">Prod OU policy</text><text x="282" y="52">narrow values</text></g>
    <g class="node node--ok"><rect x="397" y="1" width="166" height="74" rx="8" /><text x="480" y="24">effective policy</text><text x="480" y="52">of the account</text></g>
    <g class="node node--proc"><rect x="595" y="1" width="166" height="74" rx="8" /><text x="678" y="24">report or</text><text x="678" y="52">enforce</text></g>
    <path class="edge" d="M167 38H199" marker-end="url(#a0508-head2)" />
    <path class="edge" d="M365 38H397" marker-end="url(#a0508-head2)" />
    <path class="edge" d="M563 38H595" marker-end="url(#a0508-head2)" />
  </svg>
  <figcaption>Parent policies merge into the effective policy that the account is judged against</figcaption>
</figure>

## Rolling out tags

1. Enable the policy type and write a small policy, with reporting only.
2. Attach it to one test account, and read its **effective policy**.
3. Widen it to an OU, then the organization, and read the compliance results (Resource Groups in the account, or an organization-wide report from the management account).
4. Turn on enforcement for chosen services only after the reports are clean.
5. Add an **SCP** that denies creating resources without the key, for the services that support tag-based conditions, because tag policies alone never block untagged creation.

```
aws organizations enable-policy-type --root-id r-ab12 --policy-type TAG_POLICY
aws organizations create-policy --name shop-tags --description "Environment and CostCenter" --type TAG_POLICY --content file://shop-tags.json
aws organizations attach-policy --policy-id p-examplepolicyid333 --target-id 123456789012
aws organizations describe-effective-policy --policy-type TAG_POLICY --target-id 123456789012
aws resourcegroupstaggingapi start-report-creation --s3-bucket shop-tag-reports --region us-east-1
aws resourcegroupstaggingapi describe-report-creation --region us-east-1
```

The report command runs in the management account in `us-east-1`, with a bucket in that Region that has the bucket policy the tagging guide gives, and only one report can run at a time. Which tags to choose, and how they reach the bill as cost allocation tags, is the Audit and cost section's topic.

> **Key idea:** Consolidated billing gives one payer, shared discounts and one bill for free; tag policies make the tags on that bill consistent, but only if you report first, enforce carefully and block untagged creation with an SCP.
