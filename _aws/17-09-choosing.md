---
title: "Choosing"
order: 9
level: messaging
summary: "A decision guide for SQS, SNS, EventBridge, Amazon MQ and Kinesis: what each is built for, a head-to-head of SQS and Amazon MQ for RabbitMQ, rules of thumb and the shop's choices."
topics: ["SQS vs SNS", "EventBridge", "Amazon MQ", "Kinesis"]
takeaways:
  - "Default to SQS for work queues and SNS plus one SQS queue per consumer for fan-out; they need no servers."
  - "Pick Amazon MQ when an application already speaks AMQP or JMS, or needs exchange routing, priorities or on-premises compatibility."
  - "Use EventBridge to route events by content, from AWS services, SaaS or other accounts, and Kinesis when many readers need ordered, replayable records."
  - "An Amazon MQ broker has a size, an hourly cost, a maintenance window and an end-of-support calendar; SQS has none of these."
  - "Whatever you choose, the consumer must be idempotent and failures must end in a dead-letter place that someone watches."
---

## Five services, five jobs

All of these move data between parts of a system, which is why they get mixed up. They differ in who receives a message, what is kept, and how the receiver gets it.

| | **SQS** | **SNS** | **EventBridge** | **Amazon MQ** | **Kinesis Data Streams** |
|---|---|---|---|---|---|
| Model | queue, consumers pull | topic, subscribers are pushed to | event bus with rules, targets are pushed to | message broker, protocol-based | ordered stream, consumers read |
| Who gets a message | one consumer of the queue | every subscriber (or those matching a filter) | every target of every matching rule | by routing: one queue consumer, or many queues through exchanges | any number of independent readers, each sees all records |
| Kept | up to 14 days, until deleted | not kept; retried, then dropped or dead-lettered | not kept (optional archive and replay) | in the queue until acknowledged | for the stream's retention, readable again |
| Order | FIFO queue, per message group | FIFO topic, per message group | none promised | per queue | per shard |
| Servers to run | none | none | none | a sized broker | none (capacity mode: on-demand or provisioned shards) |
| Shop example | order jobs to workers | one "order paid" event to receipts, warehouse, audit | "instance stopped" alert, a scheduled job | the ERP of a partner that speaks AMQP | click stream for live dashboards |

What each is best at:

- **SQS** absorbs load and spreads **work** over a pool of consumers. It is the default.
- **SNS** spreads **one event to many** consumers; with queues behind it each consumer is isolated (the Topics lesson).
- **EventBridge** routes events by what is **in** them. It is the right place for events that AWS services and SaaS partners emit, and for cross-account buses; the EventBridge and Scheduler lessons of the Lambda section show it.
- **Amazon MQ** gives you an existing broker's protocol and features as a managed service.
- **Kinesis Data Streams** keeps an ordered, replayable record of events that several readers process in parallel. Records are readable within about a second of writing, and a stream can also be consumed through a queue for per-record work. Choose it for analytics, log intake and per-key ordering at scale, not for a plain work queue.

## SQS or Amazon MQ for RabbitMQ

This is the real decision for a team that has RabbitMQ in its history.

| Question | **SQS** | **Amazon MQ for RabbitMQ** |
|---|---|---|
| How do clients talk | HTTPS API through an SDK, no connection to keep | AMQP 0-9-1 (also AMQP 1.0 and JMS) over TLS, long-lived connections |
| Access control | IAM and queue policies | broker users, vhosts and permissions; OAuth, IAM, LDAP, HTTP or certificates |
| Capacity | elastic, nothing to size | you choose an instance type; limits on connections, channels, queues and message size (512 KiB by default on 4.x) |
| Routing | one queue per send; fan-out through SNS | exchanges, bindings and routing keys, in the broker |
| Failure handling | visibility timeout, DLQ with redrive | acknowledgements, requeue, delivery limit, dead-letter exchange |
| Operations | none; no window, no versions | maintenance window, engine upgrades, end-of-support dates |
| Network | public endpoint, or a private path through a VPC endpoint | a broker in your VPC, or public |
| Cost shape | per request, plus data transfer | per broker instance hour and storage, even when idle |
| Portability | AWS API only | open protocol, so you can move to or from any RabbitMQ (federation and shovels move messages) |

**Rules of thumb**

1. **New application on AWS, plain background work:** SQS. No broker to patch, no sizing, costs almost nothing when idle.
2. **One event, several reactions:** SNS in front of SQS queues.
3. **Existing application that speaks AMQP or JMS:** Amazon MQ, so the migration is a connection string. This is the main reason it exists.
4. **You need broker features:** topic and header routing through exchanges, message priorities, per-queue TTL. Amazon MQ has them; SQS has no built-in equivalent for the routing and priorities.
5. **Hybrid:** an on-premises RabbitMQ that must exchange messages with AWS, through federation or shovels, fits Amazon MQ.
6. **Spiky, small or rare traffic:** SQS. A broker that is idle still costs money, and a production cluster is three nodes.
7. **Need streams or plugins that Amazon MQ does not offer** (RabbitMQ streams are not supported): run RabbitMQ yourself on EC2 or Kubernetes and own all operations, or choose Kinesis.

Amazon MQ can also feed a Lambda function through an event source mapping, and SQS can too (the Event sources lesson); the choice of messaging system does not decide whether you can use serverless consumers.

## The decision in one picture

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 376" role="img" aria-label="A decision chain. First: does an existing application speak AMQP or JMS? Yes: Amazon MQ. No: do you need replay and per-key order at scale? Yes: Kinesis. No: do you react to AWS or SaaS events? Yes: EventBridge. No: do many consumers need each message? Yes: SNS plus a queue each. No: SQS.">
    <defs><marker id="a1709-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="340" height="48" rx="8" /><text x="170" y="24">App already speaks AMQP or JMS?</text></g>
    <g class="node node--proc"><rect x="0" y="80" width="340" height="48" rx="8" /><text x="170" y="104">Replay and per-key order at scale?</text></g>
    <g class="node node--proc"><rect x="0" y="160" width="340" height="48" rx="8" /><text x="170" y="184">React to AWS or SaaS events?</text></g>
    <g class="node node--proc"><rect x="0" y="240" width="340" height="48" rx="8" /><text x="170" y="264">Many consumers need each message?</text></g>
    <g class="node node--ok"><rect x="494" y="0" width="250" height="48" rx="8" /><text x="619" y="24">Amazon MQ</text></g>
    <g class="node node--ok"><rect x="494" y="80" width="250" height="48" rx="8" /><text x="619" y="104">Kinesis</text></g>
    <g class="node node--ok"><rect x="494" y="160" width="250" height="48" rx="8" /><text x="619" y="184">EventBridge</text></g>
    <g class="node node--ok"><rect x="494" y="240" width="250" height="48" rx="8" /><text x="619" y="264">SNS + a queue each</text></g>
    <g class="node node--ok"><rect x="0" y="322" width="340" height="48" rx="8" /><text x="170" y="346">SQS</text></g>
    <path class="edge" d="M340 24H494" marker-end="url(#a1709-arrow)" />
    <path class="edge" d="M340 104H494" marker-end="url(#a1709-arrow)" />
    <path class="edge" d="M340 184H494" marker-end="url(#a1709-arrow)" />
    <path class="edge" d="M340 264H494" marker-end="url(#a1709-arrow)" />
    <path class="edge" d="M170 48V80" marker-end="url(#a1709-arrow)" />
    <path class="edge" d="M170 128V160" marker-end="url(#a1709-arrow)" />
    <path class="edge" d="M170 208V240" marker-end="url(#a1709-arrow)" />
    <path class="edge" d="M170 288V322" marker-end="url(#a1709-arrow)" />
    <text class="edge-label" x="417" y="16">yes</text>
    <text class="edge-label" x="417" y="96">yes</text>
    <text class="edge-label" x="417" y="176">yes</text>
    <text class="edge-label" x="417" y="256">yes</text>
    <text class="edge-label" x="184" y="70" style="text-anchor:start">no</text>
    <text class="edge-label" x="184" y="150" style="text-anchor:start">no</text>
    <text class="edge-label" x="184" y="230" style="text-anchor:start">no</text>
    <text class="edge-label" x="184" y="310" style="text-anchor:start">no</text>
  </svg>
  <figcaption>A starting point, not a law: the first "yes" decides, and "no" all the way down means SQS</figcaption>
</figure>

## The shop's choices

| Need | Choice | Why |
|---|---|---|
| order jobs (receipt, stock reservation) | SQS standard queue `order-jobs` with a DLQ | work queue, bursts, idempotent handlers |
| status changes of one order, in order | SQS FIFO queue, group id = order id | order within an order, parallel across orders |
| "order paid" for receipts, warehouse, audit | SNS `order-events` with a queue per consumer and filters | one publish, independent consumers |
| an EC2 instance stopped, a nightly clean-up | EventBridge rule and Scheduler | events from AWS, no queue needed |
| the partner ERP, which speaks AMQP | Amazon MQ for RabbitMQ cluster, private, with quorum queues | keep the partner's client code |
| click stream for a live dashboard | Kinesis | many readers, replay, per-key order |

Whatever the service, the same rules hold from the earlier lessons: expect duplicates and write idempotent consumers, bound retries, send what keeps failing to a dead-letter place, and alarm on it. Retries and redrives are how a messaging system fails gracefully, and a dead-letter queue nobody watches is a bug report that nobody reads.

> **Key idea:** Start with SQS, add SNS for fan-out and EventBridge for event routing; reach for Amazon MQ when the protocol or the broker features are the requirement, and for Kinesis when ordered, replayable streams are.
