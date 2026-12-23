---
title: "Quorum queues"
order: 7
level: messaging
summary: "Replicated quorum queues on Amazon MQ: leader and followers across three AZs, classic versus quorum, policies and priorities, poison messages and the delivery limit, the settings that change between 4.2 and 4.3, and how to migrate."
topics: ["quorum queue", "policy", "delivery-limit", "dead-letter exchange"]
takeaways:
  - "A quorum queue has a leader and followers, one per AZ, and a message is safe when a majority has it; a lost AZ costs only a leader election."
  - "Declare it with the argument `x-queue-type=quorum`; on 4.2 and later it is already the default queue type, and classic queues are no longer replicated."
  - "Quorum queues are a poor fit for transient queues, very long backlogs and lowest-latency needs; keep backlogs short."
  - "A policy for quorum queues must set `apply-to` to `quorum_queues` and drop every `ha-*` key and `queue-mode`; only one policy applies to a queue, the highest priority."
  - "RabbitMQ 4.2 gives quorum queues a default `delivery-limit` of 20, so set a dead-letter target or a higher limit on purpose."
---

## Replicated queues

A message in a single-instance broker lives on one disk. In a cluster you want it on several nodes, so that losing one node, or one Availability Zone, loses nothing. RabbitMQ has had two ways to do that.

- **Classic mirrored queues.** One main copy and mirrors, with an automatic synchronization step when a node returns. They are the old design: removed in RabbitMQ 4, and deprecated before that.
- **Quorum queues.** A newer queue type built on the **Raft** consensus algorithm. This is the replicated queue to use.

A quorum queue has one **leader** and, in a three-node cluster, two **followers**, each on a different node and therefore in a different AZ. Publishers and consumers talk to the leader, which copies every message to the followers. A message is confirmed when a **majority** (two of three) has written it. If the leader's node goes away, the followers vote and one of them becomes the new leader. Clients reconnect and carry on, and nothing that was confirmed is lost.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="A quorum queue on a three-node cluster. Normally the leader is in AZ a and followers are in AZ b and AZ c, and the leader replicates to both. When AZ a is lost, the followers elect a new leader in AZ b, and AZ c remains a follower.">
    <defs><marker id="a1707-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="0" y="30" style="text-anchor:start">normal</text>
    <g class="node node--ok"><rect x="120" y="8" width="170" height="44" rx="8" /><text x="205" y="30">AZ a: leader</text></g>
    <g class="node node--proc"><rect x="330" y="8" width="170" height="44" rx="8" /><text x="415" y="30">AZ b: follower</text></g>
    <g class="node node--proc"><rect x="540" y="8" width="170" height="44" rx="8" /><text x="625" y="30">AZ c: follower</text></g>
    <path class="edge" d="M290 30H330" marker-end="url(#a1707-arrow)" />
    <path class="edge" d="M205 52V76H625V52" marker-end="url(#a1707-arrow)" />
    <text class="edge-label" x="415" y="70">replicate</text>
    <text class="edge-label" x="0" y="160" style="text-anchor:start">AZ a lost</text>
    <g class="node node--muted"><rect x="120" y="138" width="170" height="44" rx="8" /><text x="205" y="160">AZ a: down</text></g>
    <g class="node node--ok"><rect x="330" y="138" width="170" height="44" rx="8" /><text x="415" y="160">AZ b: leader</text></g>
    <g class="node node--proc"><rect x="540" y="138" width="170" height="44" rx="8" /><text x="625" y="160">AZ c: follower</text></g>
    <path class="edge" d="M500 160H540" marker-end="url(#a1707-arrow)" />
    <text class="edge-label" x="415" y="206">new leader by majority vote</text>
  </svg>
  <figcaption>Two of three copies are enough to confirm and to elect, so the queue survives the loss of one zone</figcaption>
</figure>

On Amazon MQ the replication factor is 3 for a cluster and Amazon MQ resets it to 3 if you change the initial group size. A single-instance broker has nothing to replicate to, so quorum queues give no extra safety there.

## Which queue type

| | **Quorum** | **Classic** |
|---|---|---|
| replicated | yes, across the three nodes | on 4.x no: one node holds it; on 3.13 clusters it is mirrored |
| default type | on 4.2 and later brokers | 3.13 |
| declare | argument `x-queue-type` = `quorum` | `classic` (or no argument on 3.13) |
| poison messages | has a delivery limit | no |
| long backlogs | not recommended | no such advice |
| transient queues | not meant for them | supported until 4.3, which rejects non-durable, non-exclusive queues |
| lowest latency | not the priority | the better fit |

Use quorum queues for everything that must survive a node loss (orders, payments, jobs). A classic queue is acceptable for something throwaway on one node. Do not mix queue types in a policy: one policy cannot cover both.

If a 3.13 cluster is in your care, its default policy sets `ha-mode: all` and `ha-sync-mode: automatic` on classic queues. During a maintenance restart, a returning node must resynchronize each queue, and a synchronization **blocks** the queue until it ends. Long queues take long and can exhaust memory, so that generation of brokers limits queue length with `max-length` and `overflow: reject-publish`. Quorum queues replace that whole mechanism, which is a large part of the reason to migrate.

## Policies

A **policy** attaches settings to every queue or exchange whose name matches a regular expression, without touching the client code. You set them through the management API (or the web console).

```
MQ=https://b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9.mq.eu-central-1.on.aws/api
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"type": "fanout", "durable": true}' "$MQ/exchanges/shop/shop.dead"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"durable": true, "arguments": {"x-queue-type": "quorum"}}' "$MQ/queues/shop/order-jobs-dead"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X POST -H 'content-type: application/json' -d '{"routing_key": ""}' "$MQ/bindings/shop/e/shop.dead/q/order-jobs-dead"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"pattern": "^order-jobs$", "apply-to": "quorum_queues", "priority": 10, "definition": {"delivery-limit": 5, "dead-letter-exchange": "shop.dead"}}' "$MQ/policies/shop/order-jobs-poison"
```

Rules that apply on Amazon MQ:

- **One policy wins.** RabbitMQ applies exactly one policy to a queue, the matching one with the highest `priority`. Policies are not merged. On a cluster Amazon MQ's own default policies have priority 1, so give yours a higher number.
- **Only quorum keys in a quorum policy.** Remove every key that begins with `ha-` and `queue-mode`, and replace an overflow of `reject-publish-dlx`. Set `apply-to` to `quorum_queues`. A policy for classic queues is a different policy with `classic_queues`.
- **Amazon MQ adds the HA keys for you** on the 3.13 generation if a classic policy lacks them, and the default policies adopt the new queue type by themselves.
- **Defaults live in the default vhost only.** A new vhost such as `shop` starts with no policy: add one.
- **Limits and overflow.** `max-length` with `overflow: reject-publish` makes a full queue refuse new messages. Producers must then use publisher confirms and handle a negative confirm, or they lose the message without noticing.

## Poison messages and the delivery limit

A message that makes a consumer fail is requeued, redelivered, fails again, and so on, the same story as with SQS. A quorum queue counts deliveries. When the count passes the `delivery-limit`, the message is dropped or, if a dead-letter exchange is configured, dead-lettered.

| Point | Detail |
|---|---|
| default | on 4.2 and later, quorum queues have a delivery limit of **20** |
| risk | without a dead-letter target, the message is **deleted** after the limit |
| set it | with a policy (`delivery-limit`, `dead-letter-exchange`), as above; from 4.3 you can change the limit in a policy without redeclaring the queue |
| stuck consumers | `consumer_timeout` (30 minutes by default) closes a channel whose delivery stays unacknowledged; from 4.3 you can set it per queue or per consumer |

The dead-letter exchange plays the role of the SQS DLQ: the failed message lands in a queue where somebody can look at it. The monitoring and redrive habits from the Dead letters lesson apply: alarm on that queue and fix the cause before moving messages back.

## Priorities and delay

- **4.2:** quorum queues accept message priorities with no setup, but only two levels: 5 and above is high, the rest normal, delivered 2 high for each 1 normal, so normal messages still progress.
- **4.3:** strict priorities with up to 32 levels (0 to 31), switched on with the `x-max-priority` argument; higher always goes first. Upgrading from 4.2 changes behavior: low-priority messages can starve behind a steady stream of high ones.
- **4.3:** delayed retry with growing back-off, set by policy keys (`delayed-retry-type`, `delayed-retry-min`, `delayed-retry-max`) or queue arguments.
- On 3.13, quorum queues have no priority at all; use several queues.

## Reliability checklist

| Setting | Why |
|---|---|
| durable queue, persistent messages | survive restarts |
| publisher confirms, manual acks | no silent loss on either side |
| short queues (use `max-length`, scale consumers) | long backlogs push memory and disk toward their alarms, and quorum queues suit them least |
| messages well under 1 MB; claim check for big payloads | big messages stress replication and memory |
| names with letters, digits, `-`, `_`, `.`, `:` and `/` only | other characters can block some maintenance operations |
| a dead-letter target and an alarm on it | poison messages do not vanish |

## Moving from classic to quorum

You need this before leaving 3.13, because a broker with classic mirrored queues cannot be upgraded to 4.x. There are three routes:

1. **The queue migration tool** from Amazon MQ (web console, Admin, Queue Migration, or the HTTP API). It converts classic mirrored queues to quorum queues on 3.13 and above.
2. **A new vhost.** Create it with quorum as the default type, copy the definitions (edited to quorum), point the new vhost at the old one with federation, move producers and consumers, then drain what is left with a **shovel** and delete it when empty.
3. **In place, with downtime.** Stop clients, shovel the messages to a temporary quorum queue, delete the old queue, recreate it as a quorum queue with the same name and bindings, shovel back.

Clients rarely need code changes, since the argument `x-queue-type` is the only change on declare. They must still follow the new rules: durable queues only, per-consumer prefetch and no assumptions about a mirrored queue's behavior. Quorum queues relax the redeclaration check by default, so redeclaring one with slightly different arguments does not raise a channel error.

> **Key idea:** On a cluster, declare quorum queues and set a policy with a delivery limit and a dead-letter exchange per vhost; keep queues short, and leave classic mirroring behind before RabbitMQ 3.13 ends.
