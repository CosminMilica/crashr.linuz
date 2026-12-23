---
title: "Grafana"
order: 8
level: cloudwatch
summary: "Amazon Managed Grafana in front of CloudWatch: creating a workspace, sign-in, roles, the IAM role that reads CloudWatch, the data source settings, and cross-account access."
topics: ["Amazon Managed Grafana", "workspace role", "CloudWatch data source", "cross-account"]
takeaways:
  - "Amazon Managed Grafana signs users in with IAM Identity Center or SAML only; it has no local or IAM user logins."
  - "A workspace reads CloudWatch through an IAM role; service-managed mode creates it, customer-managed mode uses your own role."
  - "The role needs read actions for CloudWatch metrics and Logs, `ec2:Describe*` for tags, `tag:GetResources` and `oam:List*`."
  - "For another account, the data source assumes a role there with Assume Role ARN, and that role trusts the workspace role."
  - "Pricing follows active users per month by role, so give Viewer to most people and Editor and Admin to few."
---

## Why Grafana on top of CloudWatch

CloudWatch dashboards are good for a single account and a single product. Grafana is the choice when a board must combine CloudWatch with other sources (Prometheus, Loki, a SQL database, Elasticsearch), when teams already know it, or when you want one place for alerting across sources. The job ad that asks for Grafana usually means this: you will build boards over several data sources. The tool itself (panels, variables, transformations, alerting, provisioning) is taught in the Observability course, starting with the [Grafana architecture]({{ site.baseurl }}{% link _obs/10-01-grafana-architecture.md %}); this module is only what is specific to running it as an AWS service and reading CloudWatch from it, and the [next module]({{ site.baseurl }}{% link _aws/18-09-grafana-queries.md %}) is the queries.

**Amazon Managed Grafana** (AMG) runs Grafana for you: a **workspace** is one Grafana server, with the upgrades, scaling and high availability handled by AWS. You still own the dashboards, data sources and users.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 262" role="img" aria-label="Users sign in with IAM Identity Center to an Amazon Managed Grafana workspace. The workspace uses its workspace IAM role to call CloudWatch in the same account, and to assume the data source role in a second account to read CloudWatch there. Alternatively, a monitoring account with a sink makes the second account visible without assuming a role.">
    <defs><marker id="a1808-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="100" width="150" height="50" rx="8" /><text x="75" y="118">users</text><text x="75" y="136">Identity Center</text></g>
    <path class="edge" d="M152 125H178" marker-end="url(#a1808-arrow)" />
    <g class="node node--proc"><rect x="180" y="88" width="170" height="74" rx="8" /><text x="265" y="112">Managed Grafana</text><text x="265" y="132">workspace role</text></g>
    <path class="edge" d="M352 108L418 42" marker-end="url(#a1808-arrow)" />
    <text class="edge-label" x="360" y="66">own account</text>
    <path class="edge" d="M352 142L418 208" marker-end="url(#a1808-arrow)" />
    <text class="edge-label" x="360" y="200">AssumeRole</text>
    <g class="node node--ok"><rect x="420" y="10" width="280" height="60" rx="8" /><text x="560" y="30">CloudWatch, 111122223333</text><text x="560" y="50">metrics, logs, alarms</text></g>
    <g class="node node--ok"><rect x="420" y="180" width="280" height="60" rx="8" /><text x="560" y="200">shop-prod, 123456789012</text><text x="560" y="220">role shop-grafana-datasource</text></g>
  </svg>
  <figcaption>The workspace reads its own account with its workspace role and other accounts by assuming a role there; a sink in the monitoring account is the alternative</figcaption>
</figure>

## The workspace

| Setting | Choices and notes |
|---|---|
| Sign-in | **IAM Identity Center** or **SAML**. No IAM users, no local passwords |
| Roles | **Admin**, **Editor**, **Viewer**, assigned to users or groups; a Viewer cannot use Explore, an Editor cannot edit data sources |
| Permission type | **service-managed** (AWS creates the role) or **customer-managed** (you bring the role) |
| Account access | the current account, or the whole AWS Organization |
| Version | versions 9, 10, 12 and 13, chosen at creation (13 for PromQL against CloudWatch, 10.4 or later for the best Grafana alerting) |
| Network | public by default; a VPC connection reaches private data sources; network access control limits source addresses |
| Alerting | Grafana alerting must be turned on when you create the workspace |

Cost has the shape of a subscription per **active user** and month, different for Editor and Admin than for Viewer, plus whatever the data sources charge (the CloudWatch API calls, below). A workspace for a team of ten who look at boards is mostly Viewers.

```
aws grafana create-workspace --workspace-name shop-observability --account-access-type CURRENT_ACCOUNT --authentication-providers AWS_SSO --permission-type SERVICE_MANAGED --grafana-version 10.4 --workspace-data-sources CLOUDWATCH --client-token 2f1a7c52-3c4b-4d19-9b0f-0a1b2c3d4e5f
aws grafana describe-workspace --workspace-id g-a1b2c3d4e5 --query "workspace.[status,endpoint]"
```

The status moves from `CREATING` to `ACTIVE`; the endpoint is the URL users open. A new workspace has no users with a role: give them one.

```
aws grafana update-permissions --workspace-id g-a1b2c3d4e5 --update-instruction-batch 'action=ADD,role=ADMIN,users=[{id=94482488-3041-7026-d5cb-e9a9f4b0b1c2,type=SSO_USER}]'
```

An Identity Center **group** (`type=SSO_GROUP`) is better than a user: onboarding is then adding a person to a group, with no change to Grafana.

## The IAM role behind the workspace

Grafana does not use the signed-in person's AWS permissions. Everyone who can query a data source reads through the **workspace role**, so what that role may read is what every Editor and Viewer of the workspace can read. Treat it like the role of a service.

- **Service-managed.** The workspace creates a role named like `AmazonGrafanaServiceRole-` plus an id and attaches the AWS managed policy `AmazonGrafanaCloudWatchAccess` when CloudWatch is chosen. This is the quickest start and it needs no IAM work. The organization mode covers the accounts of the organization.
- **Customer-managed.** You create a role whose trust policy trusts `grafana.amazonaws.com`, attach your own policy, and pass the role with `--workspace-role-arn` at creation. Use it when the default policy is wider than you want or when you manage everything in Terraform ([IAM roles for workloads]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}) explains roles and trust).

Trust policy of the role:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {"Service": "grafana.amazonaws.com"},
    "Action": "sts:AssumeRole"
  }]
}
```

The permissions policy below is the documented minimum for the CloudWatch data source: metrics, Logs Insights, EC2 tags and instances for the variable queries, the tagging API for resource lookups, and cross-account observability.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadMetrics",
      "Effect": "Allow",
      "Action": [
        "cloudwatch:DescribeAlarmsForMetric",
        "cloudwatch:DescribeAlarmHistory",
        "cloudwatch:DescribeAlarms",
        "cloudwatch:ListMetrics",
        "cloudwatch:GetMetricStatistics",
        "cloudwatch:GetMetricData",
        "cloudwatch:GetInsightRuleReport"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ReadLogs",
      "Effect": "Allow",
      "Action": [
        "logs:DescribeLogGroups",
        "logs:GetLogGroupFields",
        "logs:StartQuery",
        "logs:StopQuery",
        "logs:GetQueryResults",
        "logs:GetLogEvents"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ReadEc2AndTags",
      "Effect": "Allow",
      "Action": ["ec2:DescribeTags", "ec2:DescribeInstances", "ec2:DescribeRegions", "tag:GetResources"],
      "Resource": "*"
    },
    {
      "Sid": "ReadAcrossAccounts",
      "Effect": "Allow",
      "Action": ["oam:ListSinks", "oam:ListAttachedLinks"],
      "Resource": "*"
    }
  ]
}
```

To narrow it, restrict `logs:StartQuery` and `logs:GetLogEvents` to the log groups the workspace is meant to see (the resource is the log group ARN) and drop the actions you do not use. Every action here is read-only; nothing in it can change a CloudWatch resource.

## The CloudWatch data source

In the workspace, open Connections, Data sources, Add data source, CloudWatch. With the service-managed mode there is a shortcut ("Use AWS data source configuration") that lists the Regions and accounts the role can read and adds the data source for you. By hand, the settings are:

| Setting | Meaning |
|---|---|
| Name, Default | how it appears in panels; Default preselects it for new panels |
| Default Region | the Region a query uses until it chooses another |
| Namespaces of custom metrics | a comma separated list of custom metric namespaces, such as `Shop,CWAgent` |
| Auth Provider | **AWS SDK Default** (the workspace role) or access and secret key; use the first |
| Assume Role ARN, External ID | a role to assume for another account |
| Timeout | the wait for Logs Insights queries |
| X-Ray trace links | links from a log line with an `@xrayTraceId` field to a trace |

Use the **Save & test** button after every policy change; an error there names the call that was denied.

## Another account

There are two ways, and they can be combined.

**Assume a role (per account).** In the shop-prod account (123456789012) create a role that the workspace role may assume, with the read policy above, and give it an external ID:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {"AWS": "arn:aws:iam::111122223333:role/AmazonGrafanaServiceRole-a1b2c3d4e5"},
    "Action": "sts:AssumeRole",
    "Condition": {"StringEquals": {"sts:ExternalId": "shop-grafana-2026"}}
  }]
}
```

The workspace role needs `sts:AssumeRole` on the target role ARN `arn:aws:iam::123456789012:role/shop-grafana-datasource`. Then add a second CloudWatch data source with Assume Role ARN set to that role and External ID `shop-grafana-2026`. One data source per account gives clean permissions and shows in each panel which account a query reads; the cost is one role per account, which is easy to roll out with a StackSet. The external ID guards against the confused deputy problem, as in the [trust policies module]({{ site.baseurl }}{% link _aws/04-02-trust-policies.md %}).

**Cross-account observability.** If the workspace account is the monitoring account of the [previous module]({{ site.baseurl }}{% link _aws/18-07-dashboards-accounts.md %}) (it needs `oam:ListSinks` and `oam:ListAttachedLinks`, which the policy above has), the one CloudWatch data source can read every linked account, and the query editor shows an account picker. Use it with Grafana 9 or later. The Observability Access Manager has no VPC endpoint, so a workspace attached to a VPC needs a NAT gateway to call it.

> **Key idea:** Amazon Managed Grafana reads CloudWatch through one IAM role, so the role is the security boundary: keep it read-only, reach other accounts by an assumed role or by a monitoring account, and give most people the Viewer role.
