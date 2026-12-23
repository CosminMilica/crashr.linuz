---
title: "Operating DynamoDB"
order: 9
level: caching-and-nosql
summary: "Expire items with TTL, react to changes with streams, recover with point-in-time restore and backups, replicate across Regions, and the settings to check on every table."
topics: ["TTL", "DynamoDB Streams", "PITR", "global tables"]
takeaways:
  - "TTL deletes items whose Number attribute (epoch seconds) has passed, for free, but can lag by days: filter expired items in reads."
  - "A stream keeps item changes for 24 hours, in order per item; a Lambda consumer sees them at least once, so make it idempotent."
  - "Point-in-time recovery keeps 1 to 35 days at per-second granularity and always restores to a new table."
  - "A restore does not bring back auto scaling, IAM policies or alarms; script them so the restored table is complete."
  - "Global tables replicate across Regions with last-writer-wins by default; routing traffic away from a failed Region is your job."
---

## Expire data with TTL

Sessions, idempotency keys and one-time tokens are useless after a while. **Time to Live** removes them without a job of yours. You name one attribute of the table as the TTL attribute, and each item stores the moment it expires in that attribute.

The rules are strict:

- The attribute must be a **Number** holding a Unix time in **seconds**. Any other type, or milliseconds, is ignored (the item never expires).
- An item more than five years past its time is not picked up.
- Deletion is a background process. It usually happens within a few days after the time, so an expired item can still be read, and still costs storage and reads, until it is removed.
- The delete does not consume write capacity. It does appear in the stream, marked as made by the service.

```
aws dynamodb update-time-to-live \
  --table-name shop-sessions \
  --time-to-live-specification Enabled=true,AttributeName=expires_at

aws dynamodb describe-time-to-live --table-name shop-sessions
```

```python
import time

import boto3
from boto3.dynamodb.conditions import Attr, Key

table = boto3.resource("dynamodb", region_name="eu-central-1").Table("shop-sessions")


def start_session(session_id, customer_id, hours=12):
    table.put_item(
        Item={
            "session_id": session_id,
            "customer_id": customer_id,
            "expires_at": int(time.time()) + hours * 3600,
        }
    )


def live_session(session_id):
    response = table.query(
        KeyConditionExpression=Key("session_id").eq(session_id),
        FilterExpression=Attr("expires_at").gt(int(time.time())),
    )
    return response["Items"][0] if response["Items"] else None
```

The filter in `live_session` is the part people forget: until the sweeper runs, the table still returns sessions that are logically dead. On a global table, a TTL delete is replicated to the other Regions and costs write units there.

## React to changes with streams

A **DynamoDB stream** is an ordered log of the item changes of one table, kept for **24 hours**. Each change appears once in the stream, and the changes to one item appear in the order they happened. You choose what a record carries when you enable it, and you cannot edit the choice later (you disable the stream and enable a new one):

| View type | Record holds |
|---|---|
| `KEYS_ONLY` | the key attributes of the changed item |
| `NEW_IMAGE` | the item after the change |
| `OLD_IMAGE` | the item before the change |
| `NEW_AND_OLD_IMAGES` | both |

```
aws dynamodb update-table \
  --table-name shop-orders \
  --stream-specification StreamEnabled=true,StreamViewType=NEW_AND_OLD_IMAGES
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 172" role="img" aria-label="Change flow. The application writes to the table shop-orders. Each change becomes a record in the stream, kept 24 hours. A Lambda function reads the stream in batches, with at-least-once delivery. The TTL background process deletes expired items from the table, and those deletes also appear in the stream.">
    <defs><marker id="a1609-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="150" height="56" rx="8" /><text x="75" y="18">application</text><text x="75" y="40">writes</text></g>
    <g class="node node--proc"><rect x="198" y="0" width="150" height="56" rx="8" /><text x="273" y="18">table</text><text x="273" y="40">shop-orders</text></g>
    <g class="node node--call"><rect x="396" y="0" width="150" height="56" rx="8" /><text x="471" y="18">stream</text><text x="471" y="40">kept 24 hours</text></g>
    <g class="node node--proc"><rect x="594" y="0" width="150" height="56" rx="8" /><text x="669" y="18">Lambda</text><text x="669" y="40">at least once</text></g>
    <g class="node node--muted"><rect x="198" y="112" width="150" height="56" rx="8" /><text x="273" y="130">TTL process</text><text x="273" y="152">background</text></g>
    <path class="edge" d="M150 28H198" marker-end="url(#a1609-arrow)" />
    <path class="edge" d="M348 28H396" marker-end="url(#a1609-arrow)" />
    <path class="edge" d="M546 28H594" marker-end="url(#a1609-arrow)" />
    <path class="edge" d="M273 112V56" marker-end="url(#a1609-arrow)" />
    <text class="edge-label" x="285" y="88" style="text-anchor:start">deletes expired items</text>
  </svg>
  <figcaption>The stream records every change, TTL deletes included, so a consumer can archive or index what expires</figcaption>
</figure>

The usual consumer is a Lambda function through an event source mapping; the [event sources]({{ site.baseurl }}{% link _aws/12-04-event-sources.md %}) lesson explains batches, retries and why a failing batch blocks its shard. The stream has its own endpoint, apart from the table's. A consumer sees a record **at least once**, so make the handler safe to run twice:

```python
def handler(event, context):
    for record in event["Records"]:
        if record["eventName"] == "REMOVE":
            expired = record.get("userIdentity", {}).get("principalId") == "dynamodb.amazonaws.com"
            archive_order(record["dynamodb"]["OldImage"], expired)
        else:
            index_order(record["dynamodb"]["NewImage"])
```

`eventName` is `INSERT`, `MODIFY` or `REMOVE`. A delete made by TTL carries a `userIdentity` of type `Service` with the principal `dynamodb.amazonaws.com`, which is how you tell it from a user's delete. For loads that need more than a day of history or many readers, DynamoDB can also send changes to Kinesis Data Streams.

## Backups and recovery

Two features, and you can use both.

| | Point-in-time recovery (PITR) | On-demand backup |
|---|---|---|
| what | continuous backup | a full copy at one moment |
| window | 1 to 35 days (default 35), restore to any second, up to about five minutes ago | kept until you delete it |
| price | by the size of the table and its local indexes (not by the window) | by the size of the backup |
| impact | none on the table | none on the table |
| scheduling | automatic once on | by you, or with AWS Backup plans, which add schedules, vaults and cross-account copies |

PITR is **off by default** and costs nothing until you turn it on. For every table that matters, turn it on:

```
aws dynamodb update-continuous-backups \
  --table-name shop-orders \
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true,RecoveryPeriodInDays=35

aws dynamodb describe-continuous-backups --table-name shop-orders
```

A restore **always creates a new table**, with no effect on the source. Pick a moment before the damage:

```
aws dynamodb restore-table-to-point-in-time \
  --source-table-name shop-orders \
  --target-table-name shop-orders-restored \
  --restore-date-time 2026-12-05T09:30:00Z

aws dynamodb wait table-exists --table-name shop-orders-restored

aws dynamodb create-backup \
  --table-name shop-orders \
  --backup-name shop-orders-before-migration
```

What a restore copies and what it does not matters in an emergency. The data and the indexes come back, and you may change the indexes, billing mode and encryption on the way (leaving indexes out makes it faster and cheaper). **Auto scaling policies, IAM policies and CloudWatch alarms do not come back**; set them again, or keep them in Terraform so that applying the code completes the table. The usual repair is then to read the lost items from the restored table and write them back, or to point the application at the new table. Turning PITR off and on again resets the earliest restore time. A restore can also go to another Region.

> **Note:** Prevent a deleted table rather than restoring it: switch on **deletion protection** (`update-table --deletion-protection-enabled`) for production tables. If a table with PITR on is deleted anyway, DynamoDB keeps a free system backup of it (named after the table, with `$DeletedTableBackup`) for 35 days, and you can restore the table from that.

## Global tables

A **global table** is a table replicated into several Regions, and every replica takes reads and writes. You add a replica with `update-table`:

```
aws dynamodb update-table \
  --table-name shop-orders \
  --replica-updates '[{"Create":{"RegionName":"eu-west-1"}}]'
```

There are two consistency modes, chosen at creation and impossible to change afterwards:

| Mode | A write is acknowledged | Cross-Region reads | Pick it for |
|---|---|---|---|
| **MREC**, multi-Region eventual (default) | when stored locally; copied to the other Regions within about a second; conflicting writes resolve by **last writer wins** | can be a little old | lowest latency; a recovery point above zero |
| **MRSC**, multi-Region strong | after at least one other Region has it | strongly consistent on any replica | a recovery point of zero, at higher write latency; three Regions (or two plus a witness) |

Everything is in your hands when a Region fails: the table survives, but the application must send its traffic to a healthy replica (Route 53 or the client's Region setting), and its design must cope with last-writer-wins on a key written in two Regions. Replicated writes cost units in every Region, so the bill grows with the number of replicas.

## Checklist for a production table

| Check | Setting |
|---|---|
| keys follow the access patterns, with many partition key values | table design |
| capacity mode chosen, and on-demand maximum or auto scaling in place | `billing-mode`, scaling policies |
| alarms on throttles and system errors | CloudWatch |
| PITR on, deletion protection on | `update-continuous-backups`, `update-table` |
| encryption at rest: always on (an AWS owned key by default, or an AWS managed or customer managed KMS key you choose) | `SSESpecification` |
| TTL attribute set for data that expires | `update-time-to-live` |
| private path to the table from a VPC | gateway endpoint, in the VPC section |
| least privilege: the app role may only use the actions and tables it needs | IAM policy |

> **Key idea:** switch on PITR and deletion protection for every table that matters, use TTL plus an expiry filter for temporary data, treat the stream as an at-least-once feed, and script everything a restore does not bring back.
