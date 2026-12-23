---
title: "Guard rails"
order: 3
level: deploying
summary: "What keeps a stack safe between updates: stack policies, termination protection, a least-privilege service role, rollback triggers on alarms, drift detection, and the way out of a stuck rollback."
topics: ["stack policy", "service role", "rollback triggers", "drift detection"]
takeaways:
  - "A stack policy blocks update actions per resource, applies to everyone, cannot be removed once set and is only a fail-safe, not access control."
  - "With a service role, the pipeline needs `iam:PassRole` plus CloudFormation actions; the role holds the real permissions."
  - "Rollback triggers watch up to 5 alarms during the update and for up to 180 minutes after it."
  - "Drift detection compares only the properties your template sets, so set them explicitly even when you want the default."
  - "`UPDATE_ROLLBACK_FAILED` is fixed with `continue-update-rollback`; skip resources only as a last resort."
---

## Three moments to protect

A stack can be damaged before an update (a bad template), during one (a deployment that breaks the app) and between updates (someone edits a resource by hand). CloudFormation has a tool for each moment.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Before the update</span><span class="stack-mode">review</span></div>
    <ul><li>Validate and lint the template, read the change set, stack policy blocks updates to protected resources, <code>DeletionPolicy</code> keeps data.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">During the update</span><span class="stack-mode">limit and watch</span></div>
    <ul><li>Service role limits what the deployment may do, rollback triggers undo it when an alarm fires, rollback restores the last good state.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Between updates</span><span class="stack-mode">detect</span></div>
    <ul><li>Termination protection blocks deleting the stack, drift detection finds changes made outside CloudFormation.</li></ul>
  </div>
  <figcaption>Each guard rail covers a different moment; none of them replaces reading the change set</figcaption>
</figure>

Before the template reaches CloudFormation, `validate-template` catches syntax errors. The open-source `cfn-lint` checks properties and values against the resource schemas, and CloudFormation Guard checks your own rules (for example "every bucket has encryption and the `Service` tag"). Run them in the pipeline step before the change set.

## Stack policy

A **stack policy** lists, in JSON, which update actions may touch which resources. A stack has none by default. Once you set one, everything not explicitly allowed is denied, so the first statement is normally an "allow all" and the later ones deny the dangerous cases.

```json
{
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "Update:*",
      "Principal": "*",
      "Resource": "*"
    },
    {
      "Effect": "Deny",
      "Action": ["Update:Replace", "Update:Delete"],
      "Principal": "*",
      "Resource": "LogicalResourceId/ImagesBucket"
    },
    {
      "Effect": "Deny",
      "Action": "Update:*",
      "Principal": "*",
      "Resource": "*",
      "Condition": {
        "StringLike": { "ResourceType": ["AWS::RDS::*"] }
      }
    }
  ]
}
```

| Part | Rule |
|---|---|
| `Action` | `Update:Modify` (in place), `Update:Replace`, `Update:Delete`, or `Update:*` |
| `Principal` | required, and only `*` is allowed: the policy applies to everyone |
| `Resource` | `LogicalResourceId/Name`, with `*` wildcards in the name |
| `Condition` | only `ResourceType`; use `StringLike` when the value has wildcards |
| overlap | a `Deny` always beats an `Allow` |

```
aws cloudformation set-stack-policy --stack-name shop-data --stack-policy-body file://policy.json
```

Three facts decide how you use it. You cannot remove a stack policy, only replace it with a looser one. It is **not** access control: IAM decides who may call `UpdateStack`; the stack policy is a seat belt against an accidental update. And it is enforced on change sets, with no override: to update a protected resource through a change set you must first loosen the policy. A direct `update-stack` can carry a temporary one with `--stack-policy-during-update-body`.

**Termination protection** is the matching switch for deleting the whole stack: with it on, `delete-stack` fails until someone turns it off. It is off by default and costs nothing to enable on every production stack.

```
aws cloudformation update-termination-protection --stack-name shop-data --enable-termination-protection
```

## The service role

By default CloudFormation acts with a temporary session made from **your** permissions, so whoever deploys must be allowed to create every resource in the template. That pushes broad permissions onto every pipeline. A **service role** moves them: you create one IAM role that CloudFormation assumes and attach it to the stack with `--role-arn`. The deployer then needs only the CloudFormation actions and the right to pass that role.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cloudformation:CreateChangeSet",
        "cloudformation:DescribeChangeSet",
        "cloudformation:ExecuteChangeSet",
        "cloudformation:DeleteChangeSet",
        "cloudformation:DescribeStacks",
        "cloudformation:DescribeStackEvents"
      ],
      "Resource": "arn:aws:cloudformation:eu-central-1:123456789012:stack/shop-*/*"
    },
    {
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::123456789012:role/shop-cfn-service",
      "Condition": {
        "StringEquals": { "iam:PassedToService": "cloudformation.amazonaws.com" }
      }
    }
  ]
}
```

The service role's trust policy names `cloudformation.amazonaws.com` as the principal, and its permission policy lists what the templates create (queues, buckets, and so on), nothing else. Pass it on every deploy: `aws cloudformation deploy --role-arn arn:aws:iam::123456789012:role/shop-cfn-service ...`.

> **Note:** once attached, CloudFormation uses the service role for every later operation on that stack. Anyone allowed to update or delete the stack therefore acts with the role's power, whether or not they could pass it. Keep the role narrow and keep the stack permission as narrow as the role.

## Rollback

When an update fails CloudFormation undoes it by default: the stack goes to `UPDATE_ROLLBACK_COMPLETE` on the old state. Two settings change that.

- **Rollback triggers** make a *working* update fail if the application looks sick. You list up to 5 CloudWatch alarms and a monitoring time from 0 to 180 minutes. CloudFormation watches the alarms during the update and for that long after the last resource is done. If any alarm enters `ALARM`, the whole operation rolls back. Only the `ALARM` state counts, so for an alarm that should also fire on missing data, set its missing-data handling to `breaching`. A missing alarm fails the operation.

```
aws cloudformation update-stack \
  --stack-name shop-data \
  --use-previous-template \
  --parameters ParameterKey=Environment,UsePreviousValue=true ParameterKey=MaxReceives,UsePreviousValue=true \
  --rollback-configuration 'RollbackTriggers=[{Arn=arn:aws:cloudwatch:eu-central-1:123456789012:alarm:shop-orders-age,Type=AWS::CloudWatch::Alarm}],MonitoringTimeInMinutes=15'
```

- **Preserve successfully provisioned resources** (on a create, `--disable-rollback`) leaves the resources that worked in place when another one fails, so you can inspect the failure. On an update, the failed resource is rolled back to its last good state, the others keep their new state, and the stack is `UPDATE_FAILED`. You then retry, update, or roll back. It saves time in development; do not use it for production stacks.

Two more commands cover the stuck cases. `cancel-update-stack` stops a running update and rolls it back. And if the rollback itself fails (a resource was deleted by hand, a permission vanished), the stack is `UPDATE_ROLLBACK_FAILED` and cannot be updated:

```
aws cloudformation continue-update-rollback --stack-name shop-data
aws cloudformation continue-update-rollback --stack-name shop-data --resources-to-skip OrdersQueue
```

First fix the cause and run the plain command. If you cannot, `--resources-to-skip` (or `--force-rollback`) marks the resources that cannot roll back as `UPDATE_COMPLETE` and finishes. That leaves the stack and its template disagreeing about those resources, so repair them before the next update, or it can fail the same way again.

## Drift

**Drift** means a resource no longer matches the template: someone changed it in the console or with another tool. CloudFormation can check on demand. Drift detection is asynchronous; there is no waiter, so you poll its status:

```
aws cloudformation detect-stack-drift --stack-name shop-data

aws cloudformation describe-stack-drift-detection-status \
  --stack-drift-detection-id 624af370-311a-11e8-b6b7-500cexample

aws cloudformation describe-stack-resource-drifts \
  --stack-name shop-data \
  --stack-resource-drift-status-filters MODIFIED DELETED
```

| Result | Meaning |
|---|---|
| `IN_SYNC` | the live resource matches the template |
| `MODIFIED` | a property differs; the report lists the expected and the actual value |
| `DELETED` | the resource is gone |
| `NOT_CHECKED` | the resource type does not support drift detection |

Rules that surprise people: CloudFormation compares only the properties your template sets, so a property you left out is never reported (write it explicitly, even at its default value, to track it). Nested stacks are not checked from the parent; run detection on each. The stack must be in a complete or rollback-complete state, and you need read permission on every resource in it.

To resolve drift choose a direction. Either run an update that overwrites the live value (a drift-aware change set shows what that overwrites), or change the template to match what is live, which is right when the manual change was an emergency fix you want to keep. Then run detection again.

> **Key idea:** use the stack policy and termination protection against accidents, a narrow service role so the pipeline holds no broad rights, rollback triggers to let alarms undo a bad deploy, and drift detection to find edits made outside the template.
