---
title: "Vaults & restores"
order: 8
level: block-and-file
summary: "Protect AWS Backup vaults with access policies and Vault Lock, copy backups to another account and Region, restore from them, and test the restores automatically."
topics: ["backup vault", "Vault Lock", "cross-account copy", "restore testing"]
takeaways:
  - "A vault access policy can deny `backup:DeleteRecoveryPoint`; Vault Lock makes retention rules impossible to bypass, even for root."
  - "A compliance-mode vault lock turns immutable after `ChangeableForDays` (at least 3); test in governance mode first."
  - "Copy backups to a second account with its own locked vault, and to a second Region, so one stolen account cannot delete them all."
  - "A restore always creates something new: an EBS volume, an instance, or a recovery folder on EFS, never an in-place overwrite."
  - "Restore testing runs scheduled restores, deletes them after validation, and gives you the measured recovery time."
---

## Why the vault is the weak spot

The plan from the last module decides what gets backed up. Everything depends on the **vault** that holds it. An attacker with admin rights in the production account, or a script with a typo, can delete the recovery points as easily as the data, and then the backups are worth nothing. Three layers harden a vault, and a fourth copies it out of reach.

## Vault basics

A vault is created with an **encryption key** (a KMS key, usually a customer managed one so you can share it) and has its own **access policy**. Name vaults by purpose, not by resource, and use few of them: a vault per environment and, separately, a locked one.

A vault access policy is a resource-based policy that works on AWS Backup API calls. Two things differ from IAM policies: **wildcards in `Action` are not allowed**, and it only controls the Backup API, not the services' own APIs (an EBS snapshot can also be reached through EC2, so protect that API with IAM too). A common one denies deletion of recovery points to everyone except one role:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlyBackupAdminDeletes",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "backup:DeleteRecoveryPoint",
      "Resource": "*",
      "Condition": {
        "ArnNotEquals": { "aws:PrincipalArn": "arn:aws:iam::123456789012:role/backup-admin" }
      }
    }
  ]
}
```

```
aws backup put-backup-vault-access-policy --backup-vault-name shop-vault --policy file://vault-policy.json
```

This helps against mistakes and limited credentials. It does not help against someone who can edit the policy, which is why the next layer exists.

## Vault Lock

**AWS Backup Vault Lock** adds write-once, read-many behavior to a vault. While it is on, deleting a recovery point before its retention ends, or shortening that retention, is refused. In compliance mode, once the grace period is over, this holds for everyone, including the root user. You can also force a **minimum and maximum retention** on everything that enters the vault: a job or copy that does not fit the range fails. The lock covers new recovery points only; ones already in the vault keep their own settings.

| Mode | How you create it | Who can remove it |
|---|---|---|
| **Governance** | leave out `ChangeableForDays` | users with enough IAM permissions, any time |
| **Compliance** | set `ChangeableForDays` (3 to 36,500) | you, until the grace period ends; after that nobody, not even AWS |

```
aws backup put-backup-vault-lock-configuration --backup-vault-name shop-locked-vault --min-retention-days 14 --max-retention-days 400 --changeable-for-days 7
```

This creates a compliance lock with a seven-day grace period (the minimum is 3 days). During those days you can delete the lock with `delete-backup-vault-lock-configuration` or change it; on day eight the vault and its lock are frozen.

> **Note:** Compliance mode is a one-way door. Once frozen, every recovery point stays until its retention ends, and nothing can shorten that. A backup rule with no expiry (retention "always") then costs money forever. Set a **maximum retention** in the lock, try the whole flow in a governance-mode vault first, and size the retention for cost, not only for safety.

The lock stops deletion through the Backup API. It does not protect the account itself: if the account is closed or lost, its vaults go with it after a limited post-closure period. That is why the lock goes together with the next two ideas.

## Copy out of reach

Backups in the same account as the data share its fate. The standard pattern keeps another copy in a different **account** and a different **Region**.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 130" role="img" aria-label="A backup copy chain. The production vault in the production account is copied to a locked vault in a separate backup account in the same Region, using a cross-account copy. That locked vault is then copied to a DR vault in the backup account in a second Region, using a cross-Region copy.">
    <defs><marker id="a1408-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="-2" y="0" width="192" height="130" rx="8" />
    <rect class="band" x="272" y="0" width="472" height="130" rx="8" />
    <text class="band-label" x="10" y="16">production account</text>
    <text class="band-label" x="284" y="16">backup account</text>
    <g class="node node--proc"><rect x="4" y="50" width="180" height="44" rx="6" /><text x="94" y="72">prod vault</text></g>
    <g class="node node--ok"><rect x="282" y="50" width="180" height="44" rx="6" /><text x="372" y="72">locked vault</text></g>
    <g class="node node--ok"><rect x="556" y="50" width="180" height="44" rx="6" /><text x="646" y="72">DR vault</text></g>
    <path class="edge" d="M184 72H282" marker-end="url(#a1408-arrow)" />
    <path class="edge" d="M462 72H556" marker-end="url(#a1408-arrow)" />
    <text class="edge-label" x="233" y="62">to account</text>
    <text class="edge-label" x="509" y="62">to Region</text>
  </svg>
  <figcaption>The first copy leaves the account that holds the data; the second leaves the Region</figcaption>
</figure>

A **copy action** in a backup rule does this on schedule:

```json
{
  "RuleName": "daily-35d",
  "TargetBackupVaultName": "shop-vault",
  "ScheduleExpression": "cron(0 3 * * ? *)",
  "Lifecycle": { "DeleteAfterDays": 35 },
  "CopyActions": [
    {
      "DestinationBackupVaultArn": "arn:aws:backup:eu-west-1:123456789012:backup-vault:shop-dr-vault",
      "Lifecycle": { "DeleteAfterDays": 35 }
    }
  ]
}
```

What to know about copies:

- The **first copy is full**, later copies of the same resource into the same destination are incremental where the service supports it, and the copy is **re-encrypted** with the destination vault's key. For EBS, a destination key that differs from the source's makes the copy a full one.
- **Cross-Region**: the destination vault exists in the other Region; the copy action names its ARN.
- **Cross-account**: both accounts must be in the same AWS Organization. The management account turns on cross-account backup once in AWS Backup settings. The destination vault gets a customer managed key and a vault policy that allows `backup:CopyIntoBackupVault` from the source account; the source key must be shared with the destination, and the copy role needs `backup:CopyFromBackupVault` (the managed policy `AWSBackupServiceRolePolicyForBackup` has both). Once enabled, any member account can be made a destination, so an SCP that limits which vaults may receive copies is worth adding (the Organizations section covers SCPs).
- Cold-storage recovery points cannot be copied across Regions or accounts.

A **logically air-gapped vault** goes one step further. It is a vault with a compliance lock built in, a retention range you set at creation (minimum 7 days), and an encryption key owned by AWS by default. It can be **shared through AWS Resource Access Manager** with other accounts (even outside your organization), and with multi-party approval you can restore from it even when the account that owns it is locked out. It is the natural target of the second copy above, and you can also send primary backups straight to one.

```
aws backup create-logically-air-gapped-backup-vault --backup-vault-name shop-lag-vault --min-retention-days 14 --max-retention-days 400
```

## Restoring

A restore never replaces the original. It builds something new from a recovery point, and you decide what to do with it.

```
aws backup list-recovery-points-by-backup-vault --backup-vault-name shop-vault --by-resource-type EBS
aws backup get-recovery-point-restore-metadata --backup-vault-name shop-vault --recovery-point-arn arn:aws:ec2:eu-central-1::snapshot/snap-0abc123def456789a
aws backup start-restore-job --recovery-point-arn arn:aws:ec2:eu-central-1::snapshot/snap-0abc123def456789a --iam-role-arn arn:aws:iam::123456789012:role/shop-backup-role --metadata file://restore.json
aws backup describe-restore-job --restore-job-id 11111111-2222-3333-4444-555555555555
```

The second command prints the settings the restore needs for that resource type. Save them as `restore.json`, change what you want (for example the Availability Zone), and pass the file to the third. The role needs the restore policy (`AWSBackupServiceRolePolicyForRestores`).

| Resource | What a restore gives you |
|---|---|
| **EBS** | a new volume: you choose type, size, AZ and optionally a new KMS key; or file-level restore to an S3 bucket |
| **EC2** | a new instance (with its volumes) built from the backup |
| **EFS** | full or item-level restore **into a new directory** under the root, named `aws-backup-restore_` and a timestamp; you copy files back |
| **RDS, DynamoDB, S3** | a new database, table or bucket content in a new place, never over the old one |

For databases the usual flow is: restore to a new resource, check it, then repoint the application or copy the rows you need. The RDS section covers point-in-time restore for databases.

## Restore testing

A backup you have never restored is a hope. **Restore testing** automates the check. A restore testing plan has a schedule and a recovery point selection; one selection per resource type says what to restore. AWS Backup restores into a test, waits for your validation, then deletes the result.

```json
{
  "RestoreTestingPlanName": "shop_monthly_check",
  "ScheduleExpression": "cron(0 6 ? * SUN *)",
  "StartWindowHours": 4,
  "RecoveryPointSelection": {
    "Algorithm": "RANDOM_WITHIN_WINDOW",
    "IncludeVaults": ["*"],
    "RecoveryPointTypes": ["SNAPSHOT"],
    "SelectionWindowDays": 30
  }
}
```

```json
{
  "RestoreTestingSelectionName": "ebs_volumes",
  "IamRoleArn": "arn:aws:iam::123456789012:role/shop-backup-role",
  "ProtectedResourceType": "EBS",
  "ProtectedResourceArns": ["*"],
  "ValidationWindowHours": 24
}
```

```
aws backup create-restore-testing-plan --restore-testing-plan file://rt-plan.json
aws backup create-restore-testing-selection --restore-testing-plan-name shop_monthly_check --restore-testing-selection file://rt-selection.json
```

Notes:

- **Latest or random.** "Latest within window" tests the freshest backup; "random within window" samples older ones, which finds the old recovery point that has quietly gone bad. The window runs from 1 to 365 days.
- **Validation.** The restored resource is kept for the validation window (1 to 168 hours), during which your own code, for example a Lambda function, can check it and report the result with `put-restore-validation-result`. Then AWS Backup deletes it. The restore job's duration is recorded, so you get a **measured recovery time**, a number your disaster recovery plan needs. The Well-Architected and recovery section covers RTO and RPO.
- **Where.** Run the tests in a separate account, as AWS suggests, so a test never competes with production for quotas or touches production names.
- **Cost.** There is a charge per test plus the usual cost of the restored resource while it exists, so start with a small selection.
- Resource types that work: EBS, EC2, EFS, FSx, RDS and Aurora, DynamoDB, S3, Redshift, DocumentDB and Neptune among them.

Alarm on failed restore jobs the same way you do on failed backup jobs (`aws backup list-restore-jobs --by-status FAILED`), and read the [restores and drills lesson]({{ site.baseurl }}{% link _srs/09-07-restores-and-drills.md %}) in the Secure & Reliable Systems course for how to rehearse a full recovery, not just a volume.

> **Key idea:** Put backups in a vault that cannot be emptied (access policy, Vault Lock), copy them to another account and Region, and let restore testing prove on a schedule that a recovery point can actually be restored.
