---
title: "Tables & keys"
order: 7
level: caching-and-nosql
summary: "What DynamoDB is, how tables, items and primary keys map to partitions, which read operation to use (GetItem, Query, Scan), consistency, and secondary indexes."
topics: ["DynamoDB", "partition key", "Query vs Scan", "GSI"]
takeaways:
  - "DynamoDB is a regional HTTPS API with no servers to size: you create a table, pick its key, and pay for capacity or requests."
  - "Only the primary key is fixed; the key is a partition key, or a partition key plus a sort key, and it never changes."
  - "`GetItem` and `Query` use the key and read only what they need; `Scan` reads the whole table and should stay a rare tool."
  - "Reads are eventually consistent by default; `ConsistentRead` works on tables but never on a global secondary index."
  - "Design the keys from your access patterns first; add a GSI (20 per table by default) for each other way to look items up."
---

## What it is

**Amazon DynamoDB** is a key-value and document database that you use as an API. There is no server to size, no engine version to patch and no connection pool in a VPC: you call a regional HTTPS endpoint, sign the request with IAM credentials, and AWS stores the data on SSDs in several AZs. Reads and writes stay in the single-digit millisecond range at almost any size, which is why the shop keeps there what is read by key and written often: carts, sessions, idempotency records, order status events.

What you give up is the relational model. There are no joins, no ad-hoc `WHERE` over any column and no foreign keys. You decide how the data will be read before you create the table, and you shape the key around that. For the database that you do query freely, see RDS and Aurora in the previous section.

| Word | Meaning |
|---|---|
| **table** | a collection of items; the unit you create, size and back up |
| **item** | one record, up to 400 KB in total; the counterpart of a row |
| **attribute** | one named value in an item (string, number, binary, boolean, list, map, set); items in one table may have different attributes |
| **primary key** | the only part of the schema that is fixed; uniquely names an item |

## The primary key

There are two forms.

| Form | Made of | Items per key value |
|---|---|---|
| simple | a **partition key** | one item per value |
| composite | a partition key and a **sort key** | many items per partition key, ordered by the sort key |

The partition key is run through a hash function, and the result picks the **partition**, the unit of storage and throughput that holds the item. Items with the same partition key stay together, sorted by the sort key: this group is an **item collection**, and it is what a `Query` reads in one go.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 240" role="img" aria-label="How a key finds its item. The partition key value c-1001 is hashed. The hash selects partition 2 out of three. Inside partition 2 the items of that customer are stored together in ascending order of the sort key order_id.">
    <defs><marker id="a1607-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="70" width="150" height="60" rx="8" /><text x="75" y="88">partition key</text><text x="75" y="112">c-1001</text></g>
    <g class="node node--call"><rect x="190" y="70" width="140" height="60" rx="8" /><text x="260" y="88">hash of the</text><text x="260" y="112">partition key</text></g>
    <g class="node node--muted"><rect x="420" y="0" width="324" height="44" rx="8" /><text x="582" y="22">partition 1</text></g>
    <g class="node node--ok"><rect x="420" y="62" width="324" height="108" rx="8" /><text x="582" y="82">partition 2: sorted by order_id</text><text x="582" y="108">c-1001 | 2026-10-11#a7</text><text x="582" y="130">c-1001 | 2026-11-02#b3</text><text x="582" y="152">c-1001 | 2026-12-05#c9</text></g>
    <g class="node node--muted"><rect x="420" y="188" width="324" height="44" rx="8" /><text x="582" y="210">partition 3</text></g>
    <path class="edge" d="M150 100H190" marker-end="url(#a1607-arrow)" />
    <path class="edge" d="M330 100H420" marker-end="url(#a1607-arrow)" />
  </svg>
  <figcaption>The hash spreads partition key values over partitions; the sort key keeps one customer's orders together and in order</figcaption>
</figure>

A partition can serve at most **3,000 read units and 1,000 write units per second**, whatever the table's total. So the partition key must have many distinct values, with traffic spread over them: `customer_id` is good, `status` (three values) or a date (everyone writes to today) is a hot-partition bug. DynamoDB adapts to uneven load up to those partition limits, but it cannot split one key.

The key attributes and their types (string `S`, number `N`, binary `B`) are declared at creation and **cannot be changed later**. Other attributes need no declaration. The shop keeps orders by customer, newest last:

```
aws dynamodb create-table \
  --table-name shop-orders \
  --attribute-definitions AttributeName=customer_id,AttributeType=S AttributeName=order_id,AttributeType=S \
  --key-schema AttributeName=customer_id,KeyType=HASH AttributeName=order_id,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --deletion-protection-enabled

aws dynamodb wait table-exists --table-name shop-orders
```

`HASH` marks the partition key and `RANGE` the sort key. The order id starts with the date, so sorting by it is sorting by time. Table creation is asynchronous: the status moves from `CREATING` to `ACTIVE`, and the waiter blocks until then. Deletion protection stops a `delete-table` from a bad script until someone turns it off.

## Reading data

| Operation | Needs | Reads | Cost |
|---|---|---|---|
| `GetItem` | the full key | one item | the item's size, rounded up to 4 KB |
| `Query` | the partition key, plus an optional condition on the sort key | the item collection, or a slice of it, up to 1 MB per call | the total size of what it reads, rounded up to 4 KB |
| `Scan` | nothing | **every** item of the table or index, 1 MB per call | the size of everything evaluated, even when a filter drops most of it |

A **filter expression** on a `Query` or `Scan` runs after the items are read, so it saves network but not capacity. Put what you filter by into the key. Both `Query` and `Scan` return at most 1 MB and then a `LastEvaluatedKey`; pass it as `ExclusiveStartKey` to get the next page, until it is missing.

```
aws dynamodb put-item \
  --table-name shop-orders \
  --item '{"customer_id":{"S":"c-1001"},"order_id":{"S":"2026-12-05#c9"},"total_cents":{"N":"4990"},"status":{"S":"paid"}}'

aws dynamodb query \
  --table-name shop-orders \
  --key-condition-expression "customer_id = :c AND begins_with(order_id, :p)" \
  --expression-attribute-values '{":c":{"S":"c-1001"},":p":{"S":"2026-12"}}' \
  --no-scan-index-forward \
  --limit 10
```

The second call returns the customer's orders of December 2026, newest first (`--no-scan-index-forward` reverses the sort order). In Python, `boto3.resource("dynamodb")` hides the type letters, and you page by hand:

```python
import boto3
from boto3.dynamodb.conditions import Key

table = boto3.resource("dynamodb", region_name="eu-central-1").Table("shop-orders")


def orders_of(customer_id, month):
    kwargs = {
        "KeyConditionExpression": Key("customer_id").eq(customer_id)
        & Key("order_id").begins_with(month),
        "ScanIndexForward": False,
    }
    items = []
    while True:
        page = table.query(**kwargs)
        items.extend(page["Items"])
        if "LastEvaluatedKey" not in page:
            return items
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
```

The role that runs this code gets `dynamodb:Query` and the like on the table ARN; DynamoDB needs no network setup beyond a route to its endpoint. For private subnets without a NAT gateway, add the free [gateway endpoint]({{ site.baseurl }}{% link _aws/07-03-gateway-endpoints.md %}).

## Consistency

A write is acknowledged only after it is stored durably. A read, though, can come from a replica that has not caught up yet.

| Read | Sees | Cost | Available on |
|---|---|---|---|
| eventually consistent (default) | the latest write usually, not always | half a read unit per 4 KB | tables, local and global secondary indexes, streams |
| strongly consistent (`ConsistentRead=true`) | every write that succeeded before it | one read unit per 4 KB | tables and local secondary indexes, **not** global secondary indexes or streams |
| transactional (`TransactGetItems`) | an all-or-nothing snapshot | two read units per 4 KB | tables |

Use the default for pages and lists, and the strong read for the step that must see what was just written, such as "show my order after checkout". Several writes that must succeed together (stock down, order created) use `TransactWriteItems`; they cost double and have their own limits.

## Other ways in: secondary indexes

If you also need orders by order id alone (support is asked for "order 2026-12-05#c9" without the customer), the table's key cannot do it, and a `Scan` is the wrong answer. Add a **global secondary index** (GSI): a second copy of the items, with another key, kept up to date by DynamoDB.

```
aws dynamodb update-table \
  --table-name shop-orders \
  --attribute-definitions AttributeName=order_id,AttributeType=S \
  --global-secondary-index-updates '[{"Create":{"IndexName":"order-id-index","KeySchema":[{"AttributeName":"order_id","KeyType":"HASH"}],"Projection":{"ProjectionType":"KEYS_ONLY"}}}]'
```

You then query with `--index-name order-id-index`. What matters:

- The index key can be any top-level string, number or binary attribute. Its values need not be unique, and it can differ completely from the table key.
- **Projection** decides which attributes are copied: `KEYS_ONLY`, `INCLUDE` (a list) or `ALL`. A query on the index returns only projected attributes; it cannot fetch the rest from the table, so a second `GetItem` follows. A bigger projection costs more storage and write capacity.
- Index reads are always **eventually consistent**.
- Every write to the table also writes to each index it touches, so an index with too little write capacity **throttles writes to the table**. On-demand tables have no such trap; in provisioned mode give the index at least the table's write capacity. Creating a GSI backfills it and can throttle too.
- Up to **20 GSIs per table** by default, and **5 local secondary indexes** (same partition key, another sort key), which exist only if declared at table creation.

> **Key idea:** list your access patterns first, then choose a partition key with many values and a sort key that orders what you read together; reach for `Query` and a GSI before you ever accept a `Scan`.
