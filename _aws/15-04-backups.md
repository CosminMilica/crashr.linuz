---
title: "Backups"
order: 4
level: rds
summary: "Automated backups and point-in-time restore, manual snapshots, retention and the backup window, copying and sharing snapshots across Regions and accounts, and a restore routine you can rehearse."
topics: ["automated backups", "point-in-time restore", "snapshots", "retention"]
takeaways:
  - "Automated backups keep a daily snapshot plus transaction logs, so you can restore to any second inside the 0 to 35 day retention period."
  - "A restore always creates a new instance with a new endpoint; it never overwrites the original."
  - "The API default retention is 1 day, the console's is 7: set it explicitly, and note that going between 0 and a value restarts the instance."
  - "Manual snapshots never expire and are not deleted with the instance; automated backups are, unless you retain them."
  - "Sharing an encrypted snapshot needs a customer managed KMS key; copy it to another Region for disaster recovery."
---

## Two kinds of backup

| | Automated backups | Manual snapshots |
|---|---|---|
| Made by | RDS, daily in your backup window, plus transaction logs | you, or AWS Backup |
| Kept for | the retention period (0 to 35 days) | until you delete them |
| Restore to | any point in time inside the period | the moment of the snapshot |
| Deleted with the instance | yes, unless you ask to retain them | no |
| Counted against a quota | no | 100 per Region |

Both are made from the storage volumes, so they cover the whole instance (every database in it), not one database. The first snapshot is full and later ones store only changed blocks. All of it lives in S3, which RDS manages for you. For one database out of many, restore the instance and dump what you need (the SQL & Databases course has the dump and restore tools).

Backup storage is free up to the total size of your provisioned database storage in the Region; above that you pay per GB-month. Many snapshots of a large database, or retained backups of deleted instances, are how a quiet line item becomes a loud one.

## Automated backups

RDS takes a storage snapshot every day inside the **backup window**, and uploads the transaction logs to S3 about every five minutes. Together they allow point-in-time restore.

| Setting | Behaviour |
|---|---|
| `--backup-retention-period` | 0 to 35 days; 0 turns automated backups off. The API default is 1 day, the console proposes 7 |
| `--preferred-backup-window` | `hh:mm-hh:mm` in UTC. Left empty, RDS picks 30 random minutes in an 8-hour block for the Region |
| Overlap | the backup window cannot overlap the weekly maintenance window |
| Long backup | a backup that outlasts the window continues until it finishes |
| Stopped instance | no backups while stopped, and the stopped days do not count against retention |
| Skipped backups | RDS may skip a daily backup on a very busy database; point-in-time restore still works |

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --backup-retention-period 14 --preferred-backup-window 02:00-02:30 --apply-immediately
```

> **Note:** Changing retention from 0 to a nonzero value, or the other way, causes an outage. You also cannot set 0 on an instance that has read replicas. Treat the first setting at creation as the real one.

A Single-AZ instance may pause storage I/O for a moment, usually a few seconds, when a backup starts. In a Multi-AZ deployment of MySQL, MariaDB, Oracle and PostgreSQL the backup is taken from the standby, so the primary does not pause.

Pick retention from the question "how long until we notice a bad change?". Seven days covers most mistakes found within a week; 14 or 35 suits regulated or slow-moving data. Beyond 35 days use manual snapshots or AWS Backup (section 14, with EBS and EFS).

## Point-in-time restore

You choose a timestamp, RDS finds the last daily backup before it, and replays the logs up to that moment.

<figure class="flow" style="--w: 750px">
  <svg viewBox="-2 -2 754 154" role="img" aria-label="How point-in-time restore works. The last daily backup before the chosen time and the transaction logs uploaded every five minutes both feed a replay step that stops at the restore time, which produces a new instance with a new endpoint.">
    <defs><marker id="a1504-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="10" width="230" height="52" rx="8" /><text x="115" y="28">last daily backup</text><text x="115" y="48">before the time</text></g>
    <g class="node node--proc"><rect x="0" y="88" width="230" height="52" rx="8" /><text x="115" y="106">transaction logs</text><text x="115" y="126">every 5 minutes</text></g>
    <path class="edge" d="M230 36L296 64" marker-end="url(#a1504-arrow)" />
    <path class="edge" d="M230 114L296 86" marker-end="url(#a1504-arrow)" />
    <g class="node node--call"><rect x="298" y="50" width="200" height="52" rx="8" /><text x="398" y="68">replay logs</text><text x="398" y="88">up to the time</text></g>
    <path class="edge" d="M498 76H542" marker-end="url(#a1504-arrow)" />
    <g class="node node--ok"><rect x="544" y="50" width="206" height="52" rx="8" /><text x="647" y="68">new instance</text><text x="647" y="88">new endpoint</text></g>
  </svg>
  <figcaption>The source instance is not touched: the result is a separate instance</figcaption>
</figure>

The latest possible time is a few minutes before now. Ask the instance:

```
aws rds describe-db-instances --db-instance-identifier shop-prod-db --query "DBInstances[0].LatestRestorableTime" --output text
```

Restore to an exact time (or use `--use-latest-restorable-time` instead of `--restore-time`):

```
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier shop-prod-db \
  --target-db-instance-identifier shop-prod-db-restore \
  --restore-time 2026-12-23T09:41:00Z \
  --db-subnet-group-name shop-data \
  --vpc-security-group-ids sg-0abc123def456789a \
  --db-parameter-group-name shop-pg17 \
  --no-publicly-accessible

aws rds wait db-instance-available --db-instance-identifier shop-prod-db-restore
```

Things the restored instance does and does not get:

- A **new endpoint**. Nothing points at it yet.
- The **default** parameter and option groups unless you name yours (do it on the command line, since the console only lets you change them afterwards).
- Your chosen security groups and subnet group. If you give none, defaults apply, and defaults are rarely what you want.
- No read replicas, and the same encryption as the source unless you pass a different key.
- The same class and storage; you may change them, but staying close to the original avoids a failed request or a slow start.
- Volumes that load in the background at up to 4 TiB per hour. The instance is usable at once, but I/O is slower until loading finishes.

### A restore runbook

1. Decide the time: a minute or two before the bad change, from logs or the audit trail.
2. Restore beside the original under a new name.
3. Check the data with a query. If you only need a few rows, copy them back with SQL and delete the restored instance.
4. If the whole database must roll back, stop writes, point the application at the new endpoint (a DNS alias in your own zone makes this one record change, see [records]({{ site.baseurl }}{% link _aws/08-02-records.md %})), re-create replicas, and keep the old instance until you are sure.
5. Delete what you no longer need and enable deletion protection on the one that stays.

Rehearse it quarterly with a real timestamp. Many teams find on that day that the security group, the parameter group or the KMS key was missing from their runbook.

## Manual snapshots and deleting

```
aws rds create-db-snapshot --db-instance-identifier shop-prod-db --db-snapshot-identifier shop-prod-db-before-migration-42
aws rds wait db-snapshot-available --db-snapshot-identifier shop-prod-db-before-migration-42
aws rds restore-db-instance-from-db-snapshot --db-instance-identifier shop-prod-db-clone --db-snapshot-identifier shop-prod-db-before-migration-42 --db-subnet-group-name shop-data --vpc-security-group-ids sg-0abc123def456789a
```

Take one before a risky migration or an upgrade. Restoring from a snapshot always makes a new instance too, and it loads data lazily: blocks come from S3 when first read. A full-table scan of the important tables warms them up.

When you delete an instance you choose what survives:

| Choice | Result |
|---|---|
| `--final-db-snapshot-identifier` | a manual snapshot is taken before deletion; it never expires |
| `--no-delete-automated-backups` | the automated backups stay for the retention period in force at deletion (restore to any time inside it); limited to 40 per Region, and they hold no parameter or option groups |
| neither | nothing remains; recovery is not guaranteed |

```
aws rds delete-db-instance --db-instance-identifier shop-staging-db --final-db-snapshot-identifier shop-staging-db-final --no-delete-automated-backups
```

An unhealthy state can block a final snapshot (for example `creating` or `failed`), and deletion protection must be turned off first.

## Copy and share

| Job | Command | Notes |
|---|---|---|
| disaster recovery copy | `copy-db-snapshot` into another Region | the copy is a manual snapshot there; transfer is billed; an encrypted snapshot needs a key in the destination Region |
| continuous cross-Region copy | `start-db-instance-automated-backups-replication` | copies daily snapshots and logs to another Region so you can restore to a time there; Multi-AZ clusters cannot |
| give another account a copy | share a manual snapshot, they copy and restore | up to 20 accounts |
| analytics | export a snapshot to S3 | written as Parquet, readable from Athena |

```
aws rds copy-db-snapshot --region eu-west-1 --source-db-snapshot-identifier arn:aws:rds:eu-central-1:123456789012:snapshot:shop-prod-db-before-migration-42 --target-db-snapshot-identifier shop-dr-copy --kms-key-id alias/shop-dr-db
aws rds modify-db-snapshot-attribute --db-snapshot-identifier shop-prod-db-before-migration-42 --attribute-name restore --values-to-add 210987654321
```

For an encrypted snapshot, the CLI also needs `--source-region` (it builds the pre-signed request for you) and a `--kms-key-id` in the destination Region.

Rules for sharing:

- Only manual snapshots can be shared. Copy an automated one first.
- An encrypted snapshot cannot be public, and it cannot be shared if it uses your account's default RDS key. Use a customer managed KMS key and give the other account access to it (key policies belong to the Keys, secrets & threats section).
- If the other account restores with your key, their instance depends on it: delete or disable the key and the instance goes to `inaccessible-encryption-credentials`.
- A snapshot with a persistent or permanent option (such as Oracle or SQL Server TDE) cannot be shared.

A copy to a second account, plus a separate backup account, is also the answer to "what if our main account is compromised?". The Well-Architected and recovery section picks this up.

> **Key idea:** Set retention on purpose, rehearse point-in-time restore with real parameters, remember that every restore is a new instance, and keep snapshots outside the failure you fear: another Region for a disaster, another account for a compromise.
