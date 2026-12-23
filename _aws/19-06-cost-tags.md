---
title: "Cost tags"
order: 6
level: audit-and-cost
summary: "A tagging schema for a team, how tags get onto resources by default, and how to activate them as cost allocation tags so the bill splits by service, environment and owner."
topics: ["tagging schema", "cost allocation tags", "backfill", "Cost Categories"]
takeaways:
  - "Accounts split the bill for free; tags split what is inside an account, once the key is activated as a cost allocation tag."
  - "Activation happens in the management account, takes up to 24 hours and is not retroactive without a 12-month backfill."
  - "A backfill changes which keys count as active in past months; costs from before a resource was tagged stay untagged."
  - "Define a small mandatory schema, version it, and apply it in code: provider default tags, launch templates, ECS propagation."
  - "Measure the share of spend with no value for your required keys, and treat it as the number to push down."
---

## Which part of the bill is this?

The bill says "EC2: a lot". You want "the checkout API in production, owned by the payments team". Two tools split a bill:

| Tool | Splits by | Effort | Accuracy |
|---|---|---|---|
| **Accounts** | the account (prod, staging, dev, sandbox) | none: it is how the organization is built | exact ([Billing & tags]({{ site.baseurl }}{% link _aws/05-08-billing-and-tags.md %}) explained why one payer sees all) |
| **Tags** | anything you can label: service, team, cost center | you must tag everything, and enforce it | as good as your coverage |
| **Cost Categories** | rules that group accounts, tags and services into your own categories | small, on top of the other two | follows them |

Use accounts for the big cut (environment) and tags for what lives in one account (service, owner). A tag that no one activated does not exist for billing, and the next sections are about that gap.

## A schema for the shop

A tag with a free-form value is a typo waiting to happen: `prod`, `Prod` and `production` are three groups. Write down a small **schema**: the mandatory keys, the allowed values, the spelling, who may add keys. The AWS tagging guide suggests the same list, and that you keep the schema in a version-controlled repository that everyone can read.

| Key | Allowed values | Mandatory | Used for |
|---|---|---|---|
| `Environment` | `prod`, `staging`, `dev`, `sandbox` | yes | cost split, schedules that stop non-production at night |
| `Service` | `api`, `worker`, `web`, `data`, `platform` | yes | cost per service |
| `Owner` | team name from the team list | yes | who gets the cost report and the page |
| `CostCenter` | `100-` and a number | yes | finance chargeback |
| `ManagedBy` | `terraform`, `cloudformation`, `manual` | no | finding hand-made resources |

Rules that save pain:

- **Few mandatory keys.** Four is workable. A resource holds up to 50 user tags, and the `required-tags` Config rule checks up to six.
- **One spelling.** Keys and values are case sensitive. Choose capitalized keys as above, and let a tag policy fix the case (Billing & tags).
- **No secrets and no personal data** in tags: they appear in bills, exports and event records.
- **The `aws:` prefix is reserved.** AWS creates tags such as `aws:createdBy` or `aws:cloudformation:stack-name` for you; you cannot create or edit them.
- A tag key has **one value per resource**; model "shared by two teams" with an `Owner` such as `platform`, not two values.

## Putting tags on resources

Tag in code, where it cannot be forgotten, and use manual tagging only to clean up.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="A tagging cycle in five steps. Define the schema. Apply it in code, with provider default tags, launch templates and ECS propagation. Enforce it, with a tag policy, a service control policy and a Config required-tags rule. Activate the keys as cost allocation tags. Report and measure the share of untagged spend, then go back to define and fix gaps.">
    <defs><marker id="a1906-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="21" width="136" height="50" rx="6" /><text x="69" y="41">1 define</text><text x="69" y="61">schema</text></g>
    <path class="edge" d="M137 46H161" marker-end="url(#a1906-head)" />
    <g class="node node--proc"><rect x="161" y="21" width="136" height="50" rx="6" /><text x="229" y="41">2 apply</text><text x="229" y="61">in code</text></g>
    <path class="edge" d="M297 46H321" marker-end="url(#a1906-head)" />
    <g class="node node--proc"><rect x="321" y="21" width="136" height="50" rx="6" /><text x="389" y="41">3 enforce</text><text x="389" y="61">and detect</text></g>
    <path class="edge" d="M457 46H481" marker-end="url(#a1906-head)" />
    <g class="node node--ok"><rect x="481" y="21" width="136" height="50" rx="6" /><text x="549" y="41">4 activate</text><text x="549" y="61">in billing</text></g>
    <path class="edge" d="M617 46H641" marker-end="url(#a1906-head)" />
    <g class="node node--ok"><rect x="641" y="21" width="118" height="50" rx="6" /><text x="700" y="41">5 report</text><text x="700" y="61">and measure</text></g>
    <path class="edge" d="M700 71V118H69V71" marker-end="url(#a1906-head)" />
    <text class="edge-label" x="384" y="112">fix the gaps, change the schema</text>
  </svg>
  <figcaption>Tagging is a loop: measure the untagged spend and feed it back into the schema and the code</figcaption>
</figure>

| Where | How it gets the tags |
|---|---|
| Terraform | `default_tags` in the `provider "aws"` block tags every resource it creates (see [Provider blocks]({{ site.baseurl }}{% link _tf/03-04-provider-blocks.md %})) |
| CloudFormation | the `Tags` property on a resource, and the stack adds `aws:cloudformation:stack-name`, `stack-id` and `logical-id` for free; tags added by outside automation make drift |
| Auto Scaling group | tags on the group with `PropagateAtLaunch=true`, or `TagSpecifications` in the launch template |
| ECS services | `propagateTags` (`SERVICE` or `TASK_DEFINITION`) copies tags to tasks, only at service creation; `enableECSManagedTags` adds the cluster and service tags |
| Hand-made resources | **Tag Editor** finds resources by type or tag and edits tags in bulk |
| Pipelines | a CloudFormation Hook or a Guard rule rejects a template without the tags before it deploys |
| Detect gaps | the Config `required-tags` rule (previous module) |
| Prevent gaps | a tag policy for allowed values, and an SCP that denies creating resources without the key (Billing & tags) |

## Activating cost allocation tags

A tag on a resource is not a column on your bill until you **activate** its key. There are two kinds: **user-defined** tags (they show as `user:Service` in the cost report) and **AWS-generated** tags (`aws:createdBy`), activated separately. Only the management account of an organization, or a standalone account, can activate them.

```
aws ce list-cost-allocation-tags --status Inactive --type UserDefined --region us-east-1
aws ce update-cost-allocation-tags-status --cost-allocation-tags-status TagKey=Service,Status=Active TagKey=Environment,Status=Active TagKey=Owner,Status=Active TagKey=CostCenter,Status=Active --region us-east-1
aws ce start-cost-allocation-tag-backfill --backfill-from 2026-06-01T00:00:00Z --region us-east-1
aws ce list-cost-allocation-tag-backfill-history --region us-east-1
```

A key appears in the inactive list once resources carrying it have shown up in your billing data. The billing APIs answer in `us-east-1`, hence `--region`.

| Fact | Detail |
|---|---|
| Delay | up to 24 hours before tags appear in the console, Cost Explorer and the reports |
| From when | usage after activation; earlier months need a **backfill** |
| Backfill | applies each key's current active or inactive state to past months, from the first day of the current month or any of the previous 12; one request per 24 hours, and none while another runs |
| What backfill does not do | it adds no tags to old usage: cost before a resource was tagged stays untagged |
| Totals | tagged and untagged spend together equal the Bills page total, so nothing disappears, it only sits in the "no tag" group |
| Related | **account tags** and **user attributes** can also feed cost allocation: useful when the account is the cost unit |

## Measure it

The number to watch is the **share of spend without a value for your mandatory keys**. Group a month by a tag and read the group with an empty value:

```
aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=TAG,Key=Service --region us-east-1
```

Track the untagged share each month, post it where the owners can see it, and set a target such as "under 10 percent of spend untagged". Some charges cannot be tagged ahead of time, such as the subscription and unused fees of Reserved Instances and Savings Plans; treat those as **shared costs** and read them by account or amortized cost rather than chasing a tag. **Cost Categories** let you define such rules once: group accounts and tags into named categories that then appear as a dimension in Cost Explorer, Budgets and the reports. Whoever creates a new account or a new Terraform module owns the question "does this carry the four tags?"

> **Key idea:** Accounts split the bill for free; for the rest, write a four-key schema, apply it in code, activate the keys in the management account, request a backfill, and track the untagged share of spend until it is small.
