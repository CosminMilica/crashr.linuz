---
title: "Brokers"
order: 5
level: messaging
summary: "Amazon MQ for RabbitMQ: what a managed broker is, single-instance and cluster deployments, instance types and storage, versions and end-of-support dates, default resource limits, and creating a broker."
topics: ["Amazon MQ", "RabbitMQ", "cluster deployment", "m7g"]
takeaways:
  - "Amazon MQ runs RabbitMQ (or ActiveMQ) as a broker for you, with the standard protocols, so existing applications connect unchanged."
  - "Use `CLUSTER_MULTI_AZ` (three nodes in three AZs behind a Network Load Balancer) for production; single-instance is for development."
  - "RabbitMQ 4.x runs only on `mq.m7g`; 4.3 is recommended, and 3.13 is deprecated since 15 December 2026 with support ending 15 June 2027."
  - "Amazon MQ sets default limits per instance type for connections, channels, queues, vhosts and message size; raise them with a configuration, after testing."
  - "A broker takes about 15 minutes to create, the instance type and subnets are chosen early, and subnets and security group cannot be swapped later."
---

## What Amazon MQ is

SQS and SNS are AWS-native: you call their HTTPS APIs. Many companies already run applications that talk **AMQP** to a **RabbitMQ** server, or JMS to ActiveMQ. Rewriting them for SQS costs more than the queue is worth. **Amazon MQ** runs the real open-source broker for you: it provisions the servers and disks, patches the operating system and the engine, replaces failed hardware and sends metrics to CloudWatch. Your code keeps using the same client libraries and the same exchanges, queues and bindings, only the connection address changes.

You still own the broker's **configuration**: users, virtual hosts, policies, queue design, sizing and how clients behave. Amazon MQ gives you a broker, not a bottomless queue: its capacity is the instance size you chose, and a careless client can fill its memory (the Operating lesson shows what happens).

Amazon MQ supports two engines, **ActiveMQ Classic** and **RabbitMQ**. This course follows RabbitMQ, the one that job postings name next to Redis and the ELK stack. A *broker* in Amazon MQ means one RabbitMQ deployment: the node or nodes, their disks and one endpoint.

## Deployment modes

In the API the setting is `DeploymentMode`. RabbitMQ has two values (`ACTIVE_STANDBY_MULTI_AZ` is for ActiveMQ).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 270" role="img" aria-label="Two deployment modes. Single-instance: clients connect through a Network Load Balancer to one broker in availability zone a, with one EBS volume. Cluster: clients connect through a Network Load Balancer to three RabbitMQ nodes, one in each of three availability zones, each with its own EBS volume, and the queues are replicated across the nodes.">
    <defs><marker id="a1705-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="0" y="12" style="text-anchor:start">SINGLE_INSTANCE</text>
    <g class="node node--muted"><rect x="0" y="26" width="110" height="44" rx="8" /><text x="55" y="48">clients</text></g>
    <g class="node node--call"><rect x="150" y="26" width="100" height="44" rx="8" /><text x="200" y="48">NLB</text></g>
    <g class="node node--proc"><rect x="300" y="26" width="190" height="44" rx="8" /><text x="395" y="48">broker, AZ a</text></g>
    <g class="node node--muted"><rect x="540" y="26" width="80" height="44" rx="8" /><text x="580" y="48">EBS</text></g>
    <path class="edge" d="M110 48H150" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M250 48H300" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M490 48H540" marker-end="url(#a1705-arrow)" />
    <text class="edge-label" x="0" y="98" style="text-anchor:start">CLUSTER_MULTI_AZ</text>
    <g class="node node--muted"><rect x="0" y="164" width="110" height="44" rx="8" /><text x="55" y="186">clients</text></g>
    <g class="node node--call"><rect x="150" y="164" width="100" height="44" rx="8" /><text x="200" y="186">NLB</text></g>
    <g class="node node--ok"><rect x="300" y="114" width="190" height="40" rx="8" /><text x="395" y="134">node, AZ a</text></g>
    <g class="node node--ok"><rect x="300" y="166" width="190" height="40" rx="8" /><text x="395" y="186">node, AZ b</text></g>
    <g class="node node--ok"><rect x="300" y="218" width="190" height="40" rx="8" /><text x="395" y="238">node, AZ c</text></g>
    <g class="node node--muted"><rect x="540" y="114" width="80" height="40" rx="8" /><text x="580" y="134">EBS</text></g>
    <g class="node node--muted"><rect x="540" y="166" width="80" height="40" rx="8" /><text x="580" y="186">EBS</text></g>
    <g class="node node--muted"><rect x="540" y="218" width="80" height="40" rx="8" /><text x="580" y="238">EBS</text></g>
    <path class="edge" d="M110 186H150" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M250 186H275V134H300" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M250 186H300" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M250 186H275V238H300" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M490 134H540" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M490 186H540" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M490 238H540" marker-end="url(#a1705-arrow)" />
    <path class="edge" d="M634 118H646V254H634" />
    <text class="edge-label" x="650" y="190" style="text-anchor:start">replicated</text>
  </svg>
  <figcaption>The load balancer keeps the endpoint stable when a node is replaced; the cluster survives the loss of one AZ</figcaption>
</figure>

| | **Single-instance** | **Cluster** |
|---|---|---|
| nodes | 1, in one AZ, with one EBS volume | 3, one per AZ, each with its own EBS volume |
| state | on that one volume | users, queues and metadata shared across the nodes |
| a node or AZ fails | the broker is down until it is replaced; the endpoint stays the same | the other nodes keep serving; a replacement node is started and rejoins |
| maintenance | the broker is offline while it restarts | one node at a time, at least two stay up |
| covered by the SLA | no | yes |
| use for | development, tests, cheap internal tools | production |

Both modes sit behind a **Network Load Balancer** that Amazon MQ manages, so the endpoint does not change when a broker instance is replaced during maintenance or after a hardware failure. A cluster runs three nodes, so it costs more than a single instance of the same size, which is the price of surviving a failure.

## Instance types and storage

The instance type is a family and a size, such as `mq.m7g.large`. Use the **m7g** family for new brokers: RabbitMQ 4 runs only on it.

| Type | vCPU | Memory | Use |
|---|---|---|---|
| `mq.m7g.medium` | 1 | 4 GiB | evaluation and tests of the application |
| `mq.m7g.large` | 2 | 8 GiB | smallest production size |
| `mq.m7g.xlarge` | 4 | 16 GiB | production |
| `mq.m7g.2xlarge` to `16xlarge` | 8 to 64 | 32 to 256 GiB | production, larger loads |

Notes:

- `mq.m5` (RabbitMQ 3.13 only) is on its way out, and `mq.t3.micro` was withdrawn: it is gone for new brokers and its support ended on 1 October 2026.
- You can change the instance type later, and Amazon MQ applies it in the next maintenance window or after a reboot. It is a restart, so plan for it.
- **Storage.** A single-instance broker has 200 GB of EBS. In a cluster each node has its own volume whose default depends on the size (15 GB for `large`, 25 GB for `xlarge`). On RabbitMQ 4.x clusters you can set the size yourself in steps of 5 GB, up to a ceiling per type (75 GB for `large`, 125 GB for `xlarge`, 500 GB at the top). A full disk blocks every publisher, so size it for your backlog.
- Pricing has the usual shape: broker instance hours plus storage, a cluster counting three instances. Test with `medium`, decide with load tests, and remember that an idle broker still bills.

## Versions

You pick the engine version when you create the broker (major and minor, such as `4.3`). If you leave it out you get the newest. Patch versions are applied by Amazon MQ in the maintenance window.

| Version | Status in December 2026 |
|---|---|
| 4.3 | recommended; `mq.m7g` only |
| 4.2 | supported; `mq.m7g` only; the first 4.x release on Amazon MQ |
| 3.13 | **deprecated since 15 December 2026**; no new brokers after 8 February 2027; end of support 15 June 2027 |

At the end of support, a single-instance broker still on 3.13 is upgraded for you in a maintenance window, and a **cluster** still on 3.13 loses network access. Plan the move early; the Operating lesson has the steps.

Things Amazon MQ does not support: RabbitMQ **streams** (creating one loses data), JSON-structured logging, TLS 1.3 on the broker, and on RabbitMQ 4 local random exchanges and message interceptors.

## Network placement

- **Public or private.** `PubliclyAccessible` is a required choice. A public broker has an internet endpoint and uses no subnets or security groups. A **private** broker lives in your VPC with subnets and security groups, and is reachable only from there. Make it private unless a partner outside AWS must connect, and open the broker's security group only to the worker groups (see [Security groups]({{ site.baseurl }}{% link _aws/07-01-security-groups.md %})).
- **Subnets.** A private broker needs at least one subnet, and if you pass several they must be in different AZs. The subnets cannot be changed after creation. It also needs at least one security group; the group cannot be swapped later, though its rules can be edited.
- **Reaching private things.** With **private networking**, a RabbitMQ broker can call out to resources inside a VPC (an LDAP server, an OAuth provider, another broker) through VPC Lattice and AWS RAM.
- **Encryption.** Data at rest is always encrypted: with a key owned by Amazon MQ by default, or with the AWS managed key or your own customer managed KMS key. Traffic uses TLS (the Clients lesson).

## Default limits

New RabbitMQ 4 brokers get guardrails per instance type and mode. For a cluster:

| Type | Connections per node | Channels per node | Queues | vhosts | Exchanges | Max message size |
|---|---|---|---|---|---|---|
| `mq.m7g.medium` | 100 | 300 | 100 | 10 | 100 | 512 KiB |
| `mq.m7g.large` | 500 | 1,500 | 1,000 | 50 | 1,000 | 512 KiB |
| `mq.m7g.xlarge` | 1,000 | 3,000 | 2,000 | 100 | 2,000 | 512 KiB |

Also, 10 consumers per channel, and a shovel count that grows with the size. Raise a limit by setting its key (`connection_max`, `channel_max_per_node`, `cluster_queue_limit`, `vhost_max`, `cluster_exchange_limit`, `consumer_max_per_channel`, `max_message_size`) in the broker configuration, up to the maximum for the type, and test before production. A broker upgraded from 3.13 gets these defaults, which are lower than what 3.13 allowed.

Amazon MQ also creates default **policies** (for example on queue length) in the default virtual host `/`. They are not copied to vhosts that you add, so a new vhost starts without them.

## Create a broker

```
aws mq create-broker --broker-name shop-mq --engine-type RABBITMQ --engine-version 4.3 --host-instance-type mq.m7g.large --deployment-mode CLUSTER_MULTI_AZ --no-publicly-accessible --subnet-ids subnet-0a1b2c3d4e5f60011 subnet-0a1b2c3d4e5f60012 subnet-0a1b2c3d4e5f60013 --security-groups sg-0a1b2c3d4e5f60004 --users "Username=shop-admin,Password=$MQ_ADMIN_PASSWORD" --maintenance-window-start-time DayOfWeek=SUNDAY,TimeOfDay=03:00,TimeZone=Europe/Berlin --auto-minor-version-upgrade --logs General=true
aws mq describe-broker --broker-id b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9 --query '{state: BrokerState, endpoints: BrokerInstances[].Endpoints}'
aws mq list-brokers --query 'BrokerSummaries[].[BrokerName,BrokerState,DeploymentMode,HostInstanceType]' --output table
```

Creation takes about 15 minutes, and `BrokerState` goes from `CREATION_IN_PROGRESS` to `RUNNING`. Other states: `REBOOT_IN_PROGRESS`, `DELETION_IN_PROGRESS`, `CREATION_FAILED` and `CRITICAL_ACTION_REQUIRED` (the broker runs but is degraded, and `describe-broker` shows an action code such as a memory alarm). Poll with a loop that sleeps between `describe-broker` calls, since there is no waiter for brokers.

About the options:

- The `--users` entry creates the first administrator. The password is at least 12 characters, with at least 4 distinct ones and no comma, colon or equals sign. Keep it in a secret store, not in shell history or in Git, and do not put personal data in broker names or user names: they show up in logs and in other services.
- `--logs General=true` sends the general log to CloudWatch Logs. Audit logging is ActiveMQ only.
- `--auto-minor-version-upgrade` lets Amazon MQ apply new patch versions in the maintenance window or after a reboot. It is on by default, and it must stay on for RabbitMQ 3.13 and later.
- The same broker in Terraform is the `aws_mq_broker` resource; the Terraform course starts with the [write, plan, apply loop]({{ site.baseurl }}{% link _tf/01-04-write-plan-apply.md %}).

> **Key idea:** Amazon MQ gives you a real RabbitMQ broker without the servers: choose a three-node cluster on `mq.m7g.large` or larger for production, start on 4.3, keep it private, and treat its limits as part of the design.
