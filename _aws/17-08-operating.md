---
title: "Operating"
order: 8
level: messaging
summary: "Running an Amazon MQ for RabbitMQ broker: the maintenance window and reboots, broker configurations, engine upgrades and the RabbitMQ 3.13 to 4 path, CloudWatch and Prometheus metrics, and the memory and disk alarms that block publishers."
topics: ["maintenance window", "configuration", "upgrade", "memory alarm"]
takeaways:
  - "Maintenance runs weekly for up to two hours; a cluster restarts one node at a time (two stay up), a single instance is offline during the restart."
  - "Instance type, version and configuration changes wait for the next window or a `reboot-broker`; clients must reconnect on their own."
  - "Go from 3.13 to 4.3 in steps: `mq.m7g`, classic mirrored queues to quorum, 3.13 to 4.2, then 4.2 to 4.3; 3.13 support ends on 15 June 2027."
  - "RabbitMQ 4 brokers have no per-queue CloudWatch metrics: scrape the Prometheus endpoints (4.2 and later) or use the management API."
  - "A memory or disk alarm blocks every publisher in the cluster; watch `RabbitMQMemUsed` against its limit and `RabbitMQDiskFree` against its limit."
---

## The maintenance window

Amazon MQ patches the operating system, the engine and the hardware under your broker, and applies the changes you have queued (a new instance type, a version, a configuration revision). It does this inside a **weekly maintenance window**, which lasts up to two hours depending on the work. You choose the day and time when you create the broker and can move it later, but at most four times before the next window runs. Times are in UTC unless you pass a time zone.

```
aws mq update-broker --broker-id b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9 --maintenance-window-start-time DayOfWeek=SUNDAY,TimeOfDay=03:00,TimeZone=Europe/Berlin
aws mq describe-broker --broker-id b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9 --query '{window: MaintenanceWindowStartTime, pendingType: PendingHostInstanceType, pendingVersion: PendingEngineVersion}'
aws mq reboot-broker --broker-id b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9
```

`describe-broker` shows what is still waiting in the `Pending...` fields. `reboot-broker` applies it now instead of waiting.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 164" role="img" aria-label="A cluster maintenance window in three steps. In step one node a restarts while nodes b and c run. In step two node b restarts while a and c run. In step three node c restarts while a and b run. At every step at least two nodes are running, and connections to the restarting node are cut.">
    <text class="edge-label" x="150" y="12">step 1</text>
    <text class="edge-label" x="372" y="12">step 2</text>
    <text class="edge-label" x="594" y="12">step 3</text>
    <text class="edge-label" x="0" y="44" style="text-anchor:start">node a</text>
    <text class="edge-label" x="0" y="94" style="text-anchor:start">node b</text>
    <text class="edge-label" x="0" y="144" style="text-anchor:start">node c</text>
    <g class="node node--call"><rect x="70" y="24" width="160" height="32" rx="8" /><text x="150" y="40">restarting</text></g>
    <g class="node node--ok"><rect x="292" y="24" width="160" height="32" rx="8" /><text x="372" y="40">running</text></g>
    <g class="node node--ok"><rect x="514" y="24" width="160" height="32" rx="8" /><text x="594" y="40">running</text></g>
    <g class="node node--ok"><rect x="70" y="74" width="160" height="32" rx="8" /><text x="150" y="90">running</text></g>
    <g class="node node--call"><rect x="292" y="74" width="160" height="32" rx="8" /><text x="372" y="90">restarting</text></g>
    <g class="node node--ok"><rect x="514" y="74" width="160" height="32" rx="8" /><text x="594" y="90">running</text></g>
    <g class="node node--ok"><rect x="70" y="124" width="160" height="32" rx="8" /><text x="150" y="140">running</text></g>
    <g class="node node--ok"><rect x="292" y="124" width="160" height="32" rx="8" /><text x="372" y="140">running</text></g>
    <g class="node node--call"><rect x="514" y="124" width="160" height="32" rx="8" /><text x="594" y="140">restarting</text></g>
  </svg>
  <figcaption>Each step cuts the connections of one node; clients that reconnect to the endpoint land on a running node</figcaption>
</figure>

What clients see:

- **Cluster:** one node at a time goes down, at least two stay up, and every connection to the node that goes down is severed. Applications that reconnect (the Clients lesson) lose a few seconds. On 3.13 clusters with classic mirrored queues, each returning node also synchronizes its queues, and a sync blocks the queue, so keep queues short.
- **Single instance:** the broker is offline while it restarts. Persistent messages on its volume survive.
- A reboot takes about 5 minutes, longer after an instance size change or with deep queues. A cluster broker keeps serving during a reboot, node by node.
- During maintenance Amazon MQ may replace instances with new ones; the endpoint stays the same because of the load balancer.
- Resource names with unusual characters can block maintenance, which is why the naming rule exists (letters, digits, `- _ . : /`).

Put the window in the quietest hour, and tell the teams that connect. Test it: a staging broker that is restarted on a schedule shows you which client forgets to reconnect.

## Broker configuration

Settings of the RabbitMQ process itself (not policies, which live in RabbitMQ) are kept in a **configuration**, a text file in Cuttlefish format with numbered **revisions**. You create it, edit it into a new revision, attach a revision to a broker and apply it with a reboot or the next window.

```
aws mq create-configuration --name shop-rabbit --engine-type RABBITMQ --engine-version 4.3
aws mq update-configuration --configuration-id c-1234a5b6-78cd-901e-2fgh-3i45j6k178l9 --data "$(printf 'consumer_timeout = 1800000\ncluster_queue_limit = 500\n' | base64 | tr -d '\n')" --description "queue limit"
aws mq update-broker --broker-id b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9 --configuration Id=c-1234a5b6-78cd-901e-2fgh-3i45j6k178l9,Revision=2
aws mq list-configuration-revisions --configuration-id c-1234a5b6-78cd-901e-2fgh-3i45j6k178l9
```

The data is base64 encoded. Values outside the allowed range make the call fail. What lives in a configuration:

| Setting | Default | Purpose |
|---|---|---|
| `consumer_timeout` | 1,800,000 ms (30 min) | close a channel whose delivery is not acknowledged in time; `0` means never |
| `heartbeat` | 60 s (60 to 3,600) | when a silent connection counts as dead |
| resource limits | by instance type | `connection_max`, `channel_max_per_node`, `cluster_queue_limit`, `vhost_max`, `max_message_size` and others (RabbitMQ 4) |
| authentication | internal | OAuth 2.0, LDAP, HTTP, SSL and mTLS options, with ARNs for secrets and certificates |
| `amqp_client.ssl_options.verify` | `verify_peer` | how a federation or shovel on the broker checks the other broker's certificate (RabbitMQ 4; turn it off only for a peer you trust, with a non-public CA) |

A configuration can be removed only through the API (`aws mq delete-configuration`), not the console. Keep the text in Git and generate each revision from it.

## Upgrades

An engine version has the form `X.Y.Z`. **Patch** versions are applied by Amazon MQ in the window or after a reboot (auto minor version upgrade must stay on for 3.13 and later). **Minor and major** upgrades you start yourself:

```
aws mq update-broker --broker-id b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9 --engine-version 4.3
aws mq describe-broker-instance-options --engine-type RABBITMQ --host-instance-type mq.m7g.large
```

The second command lists the engine versions an instance type supports. The rules:

- You can only go to the **next supported** version. RabbitMQ 3.x does not allow skipping a minor version.
- Amazon MQ announces each end of support at least **90 days** ahead. After the date, brokers on that version are upgraded in their maintenance windows within 45 days, and you cannot create new brokers on a version within 30 days of its end.
- A single-instance broker is offline during a reboot; a cluster restarts node by node.

### From RabbitMQ 3.13 to 4

| Date | What happens |
|---|---|
| 15 December 2026 | 3.13 is deprecated and gets no upstream fixes |
| 8 February 2027 | no new 3.13 brokers, no new brokers on `mq.m5` |
| 22 March 2027 | `mq.m5` reaches end of life; remaining `m5` brokers are moved to `m7g` in a rolling upgrade |
| 14 May 2027 | recommended date to finish moving off classic mirrored queues |
| 15 June 2027 | end of support: single-instance brokers still on 3.13 are upgraded to 4.2; **cluster** brokers still on 3.13 lose network access |

The path has four steps, in this order:

1. **Change to `mq.m7g`**, because RabbitMQ 4 does not run on `mq.m5` or `mq.t3`. It is an instance type change, applied by reboot or in the window.
2. **Migrate classic mirrored queues to quorum queues** (the Quorum queues lesson). Amazon MQ refuses the upgrade while mirrored queues exist. A single-instance broker has none, and 4.x still supports classic queues there.
3. **Upgrade 3.13 to 4.2 in place** with `update-broker --engine-version 4.2` and a reboot. Amazon MQ blocks all connections during the upgrade, for a time that depends on how many queues there are and how deep. There is no downtime-free managed path: a blue-green move to a new broker is your own work and needs client changes.
4. **Upgrade 4.2 to 4.3.** A direct jump from 3.13 to 4.3 is not possible.

Checks that save an incident:

- An **eligibility check** runs at the start. If it finds mirrored queues, or a 3.13 broker with the Khepri metadata store enabled (which has no in-place path), the broker goes to `CRITICAL_ACTION_REQUIRED` with the action code `RABBITMQ_BROKER_NOT_UPGRADEABLE_TO_V4`, keeps serving, and does not upgrade.
- After the upgrade the **default resource limits of 4.x apply**, and they are lower than the maximums that 3.13 allowed. If you used more connections, channels or queues than the new defaults, new ones are refused. Read your current counts first and raise the limits in the configuration.
- If the cluster uses a customer managed KMS key, the role that calls `UpdateBroker` needs `kms:CreateGrant` and `kms:DescribeKey` on it.
- Read the breaking changes of each step: for 4.2 the default queue type is quorum, the default delivery limit is 20, and old `amqplib` clients (before 0.10.7) cannot connect; for 4.3, non-durable non-exclusive queues and global QoS are rejected, and classic queues stop honoring `consumer_timeout`.

## Metrics

Amazon MQ sends broker metrics to CloudWatch every minute in the `AmazonMQ` namespace, with the dimension `Broker` (and `Node` for per-node values on 4.2 and later). For a cluster the broker-level memory and disk values are the sum of the three nodes, so look at the node metrics too.

| Metric | Why you watch it |
|---|---|
| `RabbitMQMemUsed` against `RabbitMQMemLimit` | when memory passes the limit, publishers are blocked |
| `RabbitMQDiskFree` against `RabbitMQDiskFreeLimit` | when free disk reaches the limit, publishers are blocked |
| `MessageCount`, `MessageReadyCount`, `MessageUnacknowledgedCount` | the backlog, and how much is held by slow or stuck consumers |
| `ConsumerCount` | falls to 0 when workers are down |
| `ConnectionCount`, `ChannelCount` | approaching the per-node limit means connection churn or a leak |
| `PublishRate`, `ConfirmRate`, `AckRate` | publish against confirm shows whether the broker keeps up (AMQP 0-9-1 only) |
| `SystemCpuUtilization`, `NetworkIn`, `NetworkOut` | capacity |

On RabbitMQ 4 there are **no per-queue metrics in CloudWatch** (the `Queue` and `VirtualHost` dimensions are gone); on 3.13 only the first 500 queues are watched. For per-queue detail use the **Prometheus endpoints**, available from 4.2:

- `/metrics`, `/metrics/detailed` (with a metric family chosen by the `family` parameter) and `/metrics/memory-breakdown`; the `per-object` endpoint is not offered.
- The host name is in the `describe-broker` output, and there is one target port per node (16001, 16002, 16003 for a cluster). Access uses HTTPS with the same authentication as the broker, so give the scraper a user of its own.
- Scrape every 60 seconds or slower, which the service recommends for safety.

```
global:
  scrape_interval: 60s
scrape_configs:
  - job_name: shop-rabbitmq
    scheme: https
    basic_auth:
      username: shop-monitor
      password_file: /etc/prometheus/shop-monitor.password
    metrics_path: /metrics
    static_configs:
      - targets:
          - b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9.mq.eu-central-1.on.aws:16001
          - b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9.mq.eu-central-1.on.aws:16002
          - b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9.mq.eu-central-1.on.aws:16003
```

The Prometheus course explains [scraping]({{ site.baseurl }}{% link _obs/07-05-scraping.md %}) and [alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}). Amazon Managed Grafana and the CloudWatch alarms for the AWS side are in the CloudWatch section. Prometheus shows unaggregated values, while CloudWatch aggregates to at least a minute, so the two graphs of one metric can differ.

## Memory and disk alarms

RabbitMQ protects itself. When a node's memory use passes its limit, or its free disk falls to its limit, it raises an **alarm** and **blocks every publisher**; consumers on other connections carry on, but a consumer that shares a connection with a publisher is blocked too. In a cluster a disk alarm on one node blocks all nodes. Amazon MQ fixes the thresholds by instance type, and you cannot change them. The broker moves to `CRITICAL_ACTION_REQUIRED`, and while the alarm lasts a **cluster** broker is not rebooted.

| Cause | Do |
|---|---|
| backlog (`MessageCount` high) | start or add consumers, purge or delete queues you can afford to lose |
| too many connections, channels or queues | find the client, close connections in the web console or block port 5671 in the security group, fix the leak |
| publishing faster than consuming | slow the producers, use `max-length` with `reject-publish` and confirms |
| disk filling | increase the storage size (RabbitMQ 4.x cluster, and while the alarm is on this is the only change allowed), or move to a larger type after the alarm clears |
| huge messages | store the payload in S3 and send a pointer |

Keep publishers and consumers on **separate connections** so that a blocked publisher does not stop the work that would clear the backlog. For storage, watch `RabbitMQDiskFree` for about two weeks. With more than 10 GB of headroom you are fine; at about 5 GB above the limit and falling, grow the volume or the instance. After the cause is gone, an alarm status can take a while (up to several hours for the disk case) to clear.

For a memory alarm, open the node's **Memory details** in the RabbitMQ web console to see what holds the memory (queues, connections, channels). A single-instance broker can be rebooted to free connections, but if clients publish at the same rate it will raise the alarm again.

## Deleting a broker

```
aws mq delete-broker --broker-id b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9
```

This destroys the broker and its messages with no way back. Export definitions (`GET /api/definitions`) and drain queues first; tag brokers so that cleanup jobs can tell test from production.

> **Key idea:** Operate the broker around its window: keep queues short, make clients reconnect, upgrade in the documented order well before the end-of-support date, and alarm on memory and disk before RabbitMQ blocks publishers.
