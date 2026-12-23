---
title: "Budgets & alerts"
order: 8
level: audit-and-cost
summary: "AWS Budgets with actual and forecasted alerts and budget actions, and Cost Anomaly Detection monitors and subscriptions, so a cost surprise reaches a person the same day."
topics: ["AWS Budgets", "budget actions", "Cost Anomaly Detection", "SNS"]
takeaways:
  - "A budget compares spend to a limit you set; an anomaly monitor compares it to a learned pattern. Use both."
  - "Alert on forecasted spend as well as actual spend, because Budgets updates up to three times a day and lags the charge."
  - "A budget action can apply an IAM policy, an SCP or stop EC2 and RDS instances; require manual approval until you trust it."
  - "Two budgets with actions per account are free, and a budget action is a brake on new spending, not a refund."
  - "Anomaly Detection needs up to 24 hours to notice a spike; send alerts to SNS with `IMMEDIATE` frequency or email daily."
---

## A budget is a limit with alarms

A cost surprise costs the same whether you find it on day 2 or day 28. **AWS Budgets** watches your spend against a number you choose and tells you early.

| Budget type | Tracks | Alerts when |
|---|---|---|
| **Cost** | money spent, optionally filtered by service, account, tag, Region and more | actual or forecasted spend passes the threshold |
| **Usage** | units of use (instance hours, GB) | usage passes the threshold |
| **RI and Savings Plans utilization** | how much of the commitment you use | utilization falls **below** the threshold |
| **RI and Savings Plans coverage** | how much usage the commitments cover | coverage falls below the threshold |
| **AI cost** | spend on Bedrock and other AI services, updated within minutes | spend passes the limit; for Bedrock it can block new requests |

The budgeted amount has three methods: **fixed** (the same every period), **planned** (a different amount for each month or quarter, up to 12 months) and **auto-adjusting** (derived from a baseline period you pick, so the limit follows your real spend). Periods are daily, monthly, quarterly, yearly or a custom range such as a project. A budget can count blended, unblended, net or amortized cost, and include or exclude credits, refunds, support fees and tax.

Budgets refresh up to three times a day, roughly every 8 to 12 hours, and billing data itself lags. So a notification always arrives after money was spent, and spend can keep growing afterwards. This is why every cost budget needs two alerts:

| Alert | Type | Threshold | Meaning |
|---|---|---|---|
| early warning | **forecasted** | 100 percent of the budget | at this pace the month will go over |
| late warning | **actual** | 80 percent, then 100 percent | spend is really there |

## Creating one

The shop's production spend, scoped by the `Environment` tag from the previous module (the key must be activated):

```json
{
  "BudgetName": "shop-prod-monthly",
  "BudgetType": "COST",
  "TimeUnit": "MONTHLY",
  "BudgetLimit": { "Amount": "1500", "Unit": "USD" },
  "CostFilters": { "TagKeyValue": ["user:Environment$prod"] }
}
```

```json
[
  {
    "Notification": { "NotificationType": "FORECASTED", "ComparisonOperator": "GREATER_THAN", "Threshold": 100, "ThresholdType": "PERCENTAGE" },
    "Subscribers": [
      { "SubscriptionType": "SNS", "Address": "arn:aws:sns:us-east-1:123456789012:shop-cost-alerts" },
      { "SubscriptionType": "EMAIL", "Address": "platform@example.com" }
    ]
  },
  {
    "Notification": { "NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN", "Threshold": 80, "ThresholdType": "PERCENTAGE" },
    "Subscribers": [
      { "SubscriptionType": "SNS", "Address": "arn:aws:sns:us-east-1:123456789012:shop-cost-alerts" }
    ]
  }
]
```

```
aws budgets create-budget --account-id 123456789012 --budget file://shop-budget.json --notifications-with-subscribers file://shop-notifications.json
aws budgets describe-budgets --account-id 123456789012
aws budgets describe-budget-action-histories --account-id 123456789012 --budget-name shop-prod-monthly
```

Tag keys in `TagKeyValue` use the `user:` prefix and `$` between key and value.

| Detail | Value |
|---|---|
| Notification targets | email (up to 10 addresses per notification), an SNS topic, or a chat channel through the chat integration |
| SNS topic | needs a policy allowing `budgets.amazonaws.com` to publish; confirm the subscription email SNS sends |
| Who can see a budget | accounts with access to the account that owns it; a member sees a management-account budget only if given access there |
| Quotas | 20,000 budgets per management account, 10 actions per budget |

The SNS topic policy that lets Budgets publish, scoped to your account so no other account can use the service to post to it:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AWSBudgetsSNSPublishingPermissions",
      "Effect": "Allow",
      "Principal": { "Service": "budgets.amazonaws.com" },
      "Action": "SNS:Publish",
      "Resource": "arn:aws:sns:us-east-1:123456789012:shop-cost-alerts",
      "Condition": {
        "StringEquals": { "aws:SourceAccount": "123456789012" },
        "ArnLike": { "aws:SourceArn": "arn:aws:budgets::123456789012:*" }
      }
    }
  ]
}
```

## Budget actions

A **budget action** runs when an alert fires, automatically or after you approve it. There are three kinds.

| Action | Does | Where |
|---|---|---|
| Apply an **IAM policy** | attaches a policy (typically a deny for creating new resources) to named users, groups or roles | the same account |
| Apply an **SCP** | attaches a service control policy to an account or OU | only from the management account |
| **Run an SSM document** or stop instances | stops chosen EC2 or RDS instances | the same account only, not another one |

For the shop's sandbox account, a budget that applies a deny-compute policy to the sandbox role when spend passes 100 percent:

```
aws budgets create-budget-action --account-id 123456789012 --budget-name shop-sandbox-monthly --notification-type ACTUAL --action-type APPLY_IAM_POLICY --action-threshold ActionThresholdValue=100,ActionThresholdType=PERCENTAGE --definition file://deny-compute.json --execution-role-arn arn:aws:iam::123456789012:role/shop-budgets-action --approval-model MANUAL --subscribers SubscriptionType=EMAIL,Address=platform@example.com
```

```json
{
  "IamActionDefinition": {
    "PolicyArn": "arn:aws:iam::123456789012:policy/shop-deny-new-compute",
    "Roles": ["shop-sandbox-developer"]
  }
}
```

The execution role is a service role that Budgets assumes; give it only the permission to attach that one policy (or to apply SCPs, or to stop instances). Rules of thumb:

- **Start with `MANUAL` approval.** You get a notification and a link to review and press run. Move to `AUTOMATIC` only for sandboxes where stopping things is harmless.
- **A deny policy stops new spending, not running spending.** A NAT gateway, a database or a stuck job keeps billing; a stop action covers only EC2 and RDS instances.
- **Two budgets with actions per account are free**, after that they are billed; a budget holds up to 10 actions and an account up to 100.
- The action history lives 60 days in the console, and CloudTrail and `describe-budget-action-histories` hold the full record.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 188" role="img" aria-label="Billing data feeds two watchers. AWS Budgets compares spend with a limit you set, and when an actual or forecasted threshold is crossed it sends a notification and can run a budget action. Cost Anomaly Detection compares spend with a learned pattern per monitor, and an alert subscription sends the anomaly with its root causes to SNS or email.">
    <defs><marker id="a1908-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="61" width="140" height="60" rx="6" /><text x="71" y="83">billing</text><text x="71" y="105">data</text></g>
    <path class="edge" d="M141 82L191 42" marker-end="url(#a1908-head)" />
    <path class="edge" d="M141 100L191 140" marker-end="url(#a1908-head)" />
    <g class="node node--call"><rect x="191" y="11" width="190" height="60" rx="6" /><text x="286" y="33">Budgets</text><text x="286" y="55">limit you set</text></g>
    <g class="node node--call"><rect x="191" y="111" width="190" height="60" rx="6" /><text x="286" y="133">Anomaly Detection</text><text x="286" y="155">learned pattern</text></g>
    <path class="edge" d="M381 41H431" marker-end="url(#a1908-head)" />
    <path class="edge" d="M381 141H431" marker-end="url(#a1908-head)" />
    <g class="node node--proc"><rect x="431" y="11" width="168" height="60" rx="6" /><text x="515" y="33">alert</text><text x="515" y="55">actual, forecast</text></g>
    <g class="node node--proc"><rect x="431" y="111" width="168" height="60" rx="6" /><text x="515" y="133">subscription</text><text x="515" y="155">impact, causes</text></g>
    <path class="edge" d="M599 41H639" marker-end="url(#a1908-head)" />
    <path class="edge" d="M599 141H639" marker-end="url(#a1908-head)" />
    <g class="node node--ok"><rect x="639" y="11" width="120" height="60" rx="6" /><text x="699" y="33">SNS, email</text><text x="699" y="55">or action</text></g>
    <g class="node node--ok"><rect x="639" y="111" width="120" height="60" rx="6" /><text x="699" y="133">SNS</text><text x="699" y="155">or email</text></g>
  </svg>
  <figcaption>Budgets answers "did we cross the line?", Anomaly Detection answers "is today unlike the past?"</figcaption>
</figure>

## Cost Anomaly Detection

A fixed limit does not notice that a service doubled on Tuesday while the month is still under budget. **Cost Anomaly Detection** learns the normal pattern (including weekly and monthly rhythm and growth) and alerts on deviations. It is a feature of Cost Explorer.

- **Monitors** decide what is watched. An **AWS managed monitor** tracks every value of a dimension on its own (every service, every linked account, every value of a tag key or a cost category) and adds new ones automatically. A **customer managed monitor** aggregates up to 10 chosen accounts or tag values, or one cost category value, for special thresholds.
- **Alert subscriptions** decide who hears about it: monitors, a threshold, a frequency and subscribers.
- Enabling Cost Explorer creates a default AWS services monitor and a daily summary subscription, alerting on anomalies above 100 dollars and 40 percent of expected spend. Tighten it for a small bill.

```
aws ce create-anomaly-monitor --anomaly-monitor MonitorName=shop-services,MonitorType=DIMENSIONAL,MonitorDimension=SERVICE --region us-east-1
aws ce create-anomaly-subscription --anomaly-subscription file://shop-anomaly-subscription.json --region us-east-1
aws ce get-anomalies --date-interval StartDate=2026-12-01,EndDate=2026-12-08 --region us-east-1
```

```json
{
  "SubscriptionName": "shop-platform",
  "MonitorArnList": ["arn:aws:ce::123456789012:anomalymonitor/0a1b2c3d-0000-0000-0000-000000000000"],
  "Subscribers": [ { "Type": "SNS", "Address": "arn:aws:sns:us-east-1:123456789012:shop-cost-alerts" } ],
  "Frequency": "IMMEDIATE",
  "ThresholdExpression": {
    "Dimensions": { "Key": "ANOMALY_TOTAL_IMPACT_ABSOLUTE", "MatchOptions": ["GREATER_THAN_OR_EQUAL"], "Values": ["50"] }
  }
}
```

| Setting | Choices |
|---|---|
| Frequency | `IMMEDIATE` through SNS, or `DAILY` and `WEEKLY` summaries by email |
| Threshold | absolute impact (`ANOMALY_TOTAL_IMPACT_ABSOLUTE`), percentage impact, or both with `And` |
| Subscribers | email (up to 10 per subscription) or one SNS topic |
| Root causes | each anomaly lists contributors ranked by dollar impact, split by service, account, Region and usage type |

Know the limits. Detection needs up to 24 hours after the spend, a new service needs 10 days of history, and some charges are not covered (Marketplace except some Bedrock models, Support, Route 53 and a few others). You can mark an alert as a true or false positive with `provide-anomaly-feedback`. A single threshold applies to all values of a managed monitor; for a team with a different appetite, add a customer managed monitor with its own subscription.

> **Note:** Wire the same SNS topic to the people who own the alert. Alerts that land in a mailbox nobody reads are as good as none; chat integration, an incident tool or an EventBridge rule on the anomaly event all work, and the [Observability course]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %}) covers routing alerts.

> **Key idea:** Use a budget with forecasted and actual alerts for limits and an anomaly monitor for surprises, send both to an SNS topic a team reads, and give budget actions manual approval until you trust them.
