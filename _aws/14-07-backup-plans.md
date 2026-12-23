---
title: "Backup plans"
order: 7
level: block-and-file
summary: "Schedule and retain backups of many AWS services in one place with AWS Backup: plans, rules, tag-based selections, lifecycle, and when Data Lifecycle Manager is enough."
topics: ["AWS Backup", "backup plan", "tag selection", "Data Lifecycle Manager"]
takeaways:
  - "A backup plan holds rules (schedule, vault, retention); a resource selection says which resources the plan protects."
  - "Select by tag, such as `backup=daily`, so new resources are protected without anyone editing the plan."
  - "Retention is `DeleteAfterDays`; moving to cold storage needs a total of 90 days more than the transition day."
  - "When rules overlap, AWS Backup keeps the backup from the rule with the longer retention."
  - "Data Lifecycle Manager only schedules EBS snapshots and AMIs; use AWS Backup for several services and for copy and lock."
---

## One place for the schedule

Every service in this section has its own way to take a copy: EBS snapshots, EFS replication, RDS automated backups, DynamoDB backups, S3 versioning. Left alone, each team invents its own schedule, retention and alerts, and nobody can answer "is everything backed up?". **AWS Backup** is the central service for that: you define a **backup plan** once, say which resources it covers, and AWS Backup runs the jobs, stores the results in **vaults**, copies them to other Regions or accounts, and reports on it.

It supports a long list of resource types, among them EBS volumes, EC2 instances, EFS and FSx file systems, RDS and Aurora, DynamoDB, S3 and EKS. For most of them AWS Backup uses the service's own snapshot machinery, so a restore gives you the same kind of resource back. Costs follow the shape of storage per GB per month in each tier, plus charges for restores and for early deletion from cold storage.

## The moving parts

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 176" role="img" aria-label="How AWS Backup works. A backup plan with its rules gives the schedule and a resource selection by tag gives the targets. Together they start a backup job. The job stores a recovery point in a vault. A copy rule then copies the recovery point to a vault in another Region or account.">
    <defs><marker id="a1407-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="190" height="44" rx="6" /><text x="95" y="22">backup plan</text></g>
    <g class="node node--proc"><rect x="0" y="80" width="190" height="44" rx="6" /><text x="95" y="102">tag selection</text></g>
    <g class="node node--call"><rect x="276" y="40" width="150" height="44" rx="6" /><text x="351" y="62">backup job</text></g>
    <g class="node node--ok"><rect x="500" y="40" width="242" height="44" rx="6" /><text x="621" y="62">vault: recovery points</text></g>
    <g class="node node--muted"><rect x="380" y="128" width="362" height="44" rx="6" /><text x="561" y="150">vault in other Region or account</text></g>
    <path class="edge" d="M190 22H233V54H276" marker-end="url(#a1407-arrow)" />
    <path class="edge" d="M190 102H233V70H276" marker-end="url(#a1407-arrow)" />
    <path class="edge" d="M426 62H500" marker-end="url(#a1407-arrow)" />
    <path class="edge" d="M621 84V128" marker-end="url(#a1407-arrow)" />
    <text class="edge-label" x="236" y="14">when</text>
    <text class="edge-label" x="236" y="116">what</text>
    <text class="edge-label" x="463" y="54">store</text>
    <text class="edge-label" x="670" y="112">copy rule</text>
  </svg>
  <figcaption>The plan says when, the selection says what, and the vault keeps the result</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **Backup plan** | a policy: one or more rules |
| **Rule** | a schedule, a start window, a target vault, a lifecycle (retention), optional copy actions and tags |
| **Resource selection** | which resources the plan covers, by ARN, resource type or tag, and the IAM role AWS Backup uses |
| **Backup job** | one run of a rule for one resource |
| **Recovery point** | the result of a job: a backup you can restore from |
| **Vault** | the container for recovery points, with its own encryption key and access policy (next module) |

Before a service can be backed up in a Region, it must be **opted in** for AWS Backup in that Region: `aws backup update-region-settings --resource-type-opt-in-preference EBS=true,EFS=true` and check with `describe-region-settings`. A selection by service name (`arn:aws:ec2:*`) honors the opt-in; a selection by exact resource type does not need it.

## Rules

| Setting | What it does | Good to know |
|---|---|---|
| **Schedule** | a cron expression (as fast as hourly) or a fixed frequency | evaluated in the time zone you set; use UTC or a named zone, since daylight saving shifts local times |
| **Start window** | how long after the scheduled time the job may begin | the job waits in `CREATED` and retries about every 10 minutes until the window ends, then `EXPIRED` |
| **Completion window** | how long the job may run | the console default is 7 days |
| **Lifecycle** | `DeleteAfterDays` for retention, optional `MoveToColdStorageAfterDays` | retention from 1 day to 100 years for snapshots; leave blank and it never expires |
| **Continuous backup** | for resources that support it (such as S3 and RDS), keeps a log so you can restore to a second | retention 1 to 35 days; cannot be scheduled by cron |
| **Copy actions** | copy each recovery point to another vault | covered next module |

Rules to remember:

- **Overlapping rules.** If the start windows of two rules overlap, AWS Backup takes one backup and keeps it under the rule with the **longer retention**. A plan with an hourly rule (kept a day) and a 12-hourly rule (kept a week) therefore has fewer backups than you expect.
- **Cold storage.** Some resource types (including EBS snapshots, through the archive tier) can move to a cheaper cold tier. Items in cold storage must stay there at least 90 days, so `DeleteAfterDays` must be **90 more than** `MoveToColdStorageAfterDays`, and AWS recommends at least 8 days in warm storage before the move. EBS needs the extra flag `OptInToArchiveForSupportedResources`. You cannot copy cold-tier backups across Regions or accounts.
- **Maintenance windows.** Database services cannot start a snapshot backup in the hour before or during their own maintenance window, or the job fails. Schedule around them.
- **Incremental.** For resource types that support it, the first backup is full and later ones store changes. Others make a full copy every time, so check the type before choosing an hourly schedule.

## Building a plan

A vault first (give it a customer managed key if you will copy across accounts), then the plan, then the selection. The plan keeps a daily backup 35 days and a monthly one a year:

```json
{
  "BackupPlanName": "shop-standard",
  "Rules": [
    {
      "RuleName": "daily-35d",
      "TargetBackupVaultName": "shop-vault",
      "ScheduleExpression": "cron(0 3 * * ? *)",
      "StartWindowMinutes": 120,
      "CompletionWindowMinutes": 1440,
      "Lifecycle": { "DeleteAfterDays": 35 }
    },
    {
      "RuleName": "monthly-1y",
      "TargetBackupVaultName": "shop-vault",
      "ScheduleExpression": "cron(0 4 1 * ? *)",
      "Lifecycle": { "MoveToColdStorageAfterDays": 30, "DeleteAfterDays": 365, "OptInToArchiveForSupportedResources": true }
    }
  ]
}
```

The selection picks EBS volumes and EFS file systems carrying the tag `backup=daily`:

```json
{
  "SelectionName": "tagged-daily",
  "IamRoleArn": "arn:aws:iam::123456789012:role/shop-backup-role",
  "Resources": ["arn:aws:ec2:*:*:volume/*", "arn:aws:elasticfilesystem:*:*:file-system/*"],
  "Conditions": { "StringEquals": [ { "ConditionKey": "aws:ResourceTag/backup", "ConditionValue": "daily" } ] }
}
```

Entries in `Resources` combine with OR, and entries in `Conditions` combine with AND, as in IAM. Then:

```
aws backup create-backup-vault --backup-vault-name shop-vault --encryption-key-arn arn:aws:kms:eu-central-1:123456789012:key/1234abcd-12ab-34cd-56ef-1234567890ab
aws backup create-backup-plan --backup-plan file://plan.json
aws backup create-backup-selection --backup-plan-id 11111111-2222-3333-4444-555555555555 --backup-selection file://selection.json
aws backup update-region-settings --resource-type-opt-in-preference EBS=true,EFS=true
```

The role is the one AWS Backup assumes to take backups: its trust policy names `backup.amazonaws.com`, and it carries the AWS managed policy `AWSBackupServiceRolePolicyForBackup` (and `AWSBackupServiceRolePolicyForRestores` if the same role restores). The console creates a default role for you; in code, create your own and keep it in Terraform (see the [Terraform course]({{ site.baseurl }}{% link _tf/01-04-write-plan-apply.md %}) for the workflow).

**Tags drive protection.** A tag-based selection means that a new volume with `backup=daily` is covered from the next run without anyone touching the plan, and removing the tag removes it. Decide the tag key and values once, put them in your modules and your launch templates, and enforce them with tag policies (the Organizations section covers tag policies, and the Audit & cost section covers tagging strategy). `aws backup list-protected-resources` shows what is actually covered, which is the list to compare with your inventory.

An **on-demand backup** takes one resource immediately, for example before a risky change:

```
aws backup start-backup-job --backup-vault-name shop-vault --resource-arn arn:aws:ec2:eu-central-1:123456789012:volume/vol-0abc123def456789a --iam-role-arn arn:aws:iam::123456789012:role/shop-backup-role --lifecycle DeleteAfterDays=14
aws backup list-backup-jobs --by-state FAILED
```

For an EC2 instance, AWS Backup snapshots all attached EBS volumes **at the same moment** by default, a multi-volume crash-consistent backup, with no stopping or coordinating. Application-consistent backups (a database quiesced first) can be built with the pre and post scripts of Data Lifecycle Manager for EBS; for a database, prefer the database service's own backup.

## Data Lifecycle Manager or AWS Backup

**Amazon Data Lifecycle Manager (DLM)** is the EBS-native scheduler. It creates and deletes EBS snapshots and EBS-backed AMIs by tag, with its own cross-Region copy, fast snapshot restore and archive options and up to four schedules per policy:

```json
{
  "PolicyType": "EBS_SNAPSHOT_MANAGEMENT",
  "ResourceTypes": ["VOLUME"],
  "TargetTags": [{ "Key": "backup", "Value": "daily" }],
  "Schedules": [
    {
      "Name": "daily",
      "CreateRule": { "Interval": 24, "IntervalUnit": "HOURS", "Times": ["03:00"] },
      "RetainRule": { "Count": 14 },
      "CopyTags": true
    }
  ]
}
```

```
aws dlm create-lifecycle-policy --description "shop volumes daily" --state ENABLED --execution-role-arn arn:aws:iam::123456789012:role/AWSDataLifecycleManagerDefaultRole --policy-details file://dlm-policy.json
```

| | DLM | AWS Backup |
|---|---|---|
| Covers | EBS snapshots and AMIs only | EBS, EFS, RDS, DynamoDB, S3, FSx and more |
| Retention | by count or by age | by age, with cold tiers |
| Copies and locking | cross-Region and cross-account copy of snapshots | cross-Region and cross-account copy, vault lock, air-gapped vaults, audit reports |
| Restore testing | no | yes |
| Where backups live | plain EBS snapshots you manage through EC2 | recovery points in vaults; for EBS, snapshots you cannot delete through EC2 |

Use DLM when you only have EBS and want plain snapshots with minimal setup. Use AWS Backup when you want one policy across services, central control and proof of restores. Do not run both on the same volume with the same schedule: you pay for two sets of snapshots. A snapshot managed by AWS Backup cannot be deleted through the EC2 API: you delete the recovery point in AWS Backup instead.

> **Key idea:** Write the schedule and retention once as a backup plan, select resources by tag so that new ones are covered automatically, and use DLM only when EBS snapshots are the whole job.
