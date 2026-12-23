---
title: "Clients"
order: 6
level: messaging
summary: "Connecting to an Amazon MQ for RabbitMQ broker: the endpoint, AMQP over TLS and certificate checks, a Python Pika publisher and consumer, users, virtual hosts and permissions through the management API, and the authentication options."
topics: ["AMQPS", "Pika", "vhost", "broker users"]
takeaways:
  - "Clients connect with `amqps://` on port 5671; verify the broker's certificate by its host name against the `subjectAltName`, never pin it, never turn verification off."
  - "Amazon MQ creates one administrator; every other RabbitMQ user, vhost and permission goes through the management API or web console."
  - "A RabbitMQ permission is three regular expressions (configure, write, read) per user and vhost; give applications only what they use."
  - "Use one connection per process and one channel per thread, publisher confirms, manual acks, and reconnect logic: the broker restarts nodes in maintenance."
  - "Beyond internal users, the broker supports OAuth 2.0, IAM (through outbound federation), LDAP, HTTP and client certificates."
---

## The endpoint

After creation, `describe-broker` returns the broker's endpoints. For RabbitMQ they look like this:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>amqps://</code><small>AMQP with TLS</small></span>
    <span class="part part--2"><code>b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9</code><small>broker id</small></span>
    <span class="part part--3"><code>.mq.eu-central-1.on.aws</code><small>Region and domain</small></span>
    <span class="part part--4"><code>:5671</code><small>AMQPS port</small></span>
  </div>
  <figcaption>The RabbitMQ web console and the management API answer on the same host name over HTTPS</figcaption>
</figure>

- The `on.aws` domain is dual-stack (IPv4 and IPv6). The older `<id>.mq.<region>.amazonaws.com` name is IPv4 only. A private broker uses the IP type of its subnets for good.
- The broker speaks **AMQP 0-9-1** with TLS. RabbitMQ 4 also supports **AMQP 1.0** and JMS. There is no plain-text port: TLS is required, at version 1.2 (1.3 is not offered).
- Reaching a **private** broker needs a path into the VPC: workers in the VPC, a VPN or Direct Connect, or an SSH tunnel to a host in the VPC for the web console. The broker's security group must allow the AMQPS port (5671) from the client groups. Closing that rule is also the quick way to cut a runaway client off.
- The management API and web console are the tools for users, vhosts and policies, and they work with the same credentials.

## Verify the certificate

TLS protects the traffic only if the client checks who it talks to. The broker presents a certificate whose **subject alternative names** (SAN) list the broker's host name. Do this:

- connect to the **host name from the endpoint**, not to an IP address or an alias of your own, and let the TLS library match it against the SAN;
- do **not** match on the Common Name: it is a short opaque label, not the broker name;
- do **not** disable verification, and do **not pin** one certificate or its subject: Amazon MQ rotates broker certificates, and is replacing the shared regional wildcard certificate with one certificate per broker. Matching the host name against the SAN works for both.

Python's `ssl.create_default_context()` does exactly this: it loads the system trust store and checks the host name.

## A Python client

This module connects to the `shop` vhost, publishes an order job with confirmation and consumes with manual acknowledgement. It needs the Pika library (`python3 -m pip install pika`). Save it as `shop_mq.py`.

```
import os
import ssl
import time

import pika

HOST = os.environ["MQ_HOST"]
EXCHANGE = "shop.orders"
QUEUE = "order-jobs"


def connect():
    params = pika.ConnectionParameters(
        host=HOST,
        port=5671,
        virtual_host="shop",
        credentials=pika.PlainCredentials(os.environ["MQ_USER"], os.environ["MQ_PASSWORD"]),
        ssl_options=pika.SSLOptions(ssl.create_default_context(), HOST),
        heartbeat=60,
        connection_attempts=5,
        retry_delay=5,
    )
    return pika.BlockingConnection(params)


def publish(body):
    with connect() as conn:
        channel = conn.channel()
        channel.confirm_delivery()
        channel.basic_publish(
            exchange=EXCHANGE,
            routing_key=QUEUE,
            body=body,
            properties=pika.BasicProperties(delivery_mode=2, content_type="application/json"),
            mandatory=True,
        )


def handle(channel, method, properties, body):
    try:
        print("processing", body)
        channel.basic_ack(delivery_tag=method.delivery_tag)
    except Exception:
        channel.basic_nack(delivery_tag=method.delivery_tag, requeue=True)


def consume():
    while True:
        try:
            conn = connect()
            channel = conn.channel()
            channel.basic_qos(prefetch_count=10)
            channel.basic_consume(queue=QUEUE, on_message_callback=handle)
            channel.start_consuming()
        except (pika.exceptions.AMQPConnectionError, pika.exceptions.ConnectionClosedByBroker):
            time.sleep(5)
```

Habits in the script that the broker's guidance asks for:

- **One connection per process, one channel per thread.** Connections are costly and capped by instance type; channels are cheap. Opening a connection per message ("connection churn") is the classic way to hit the limits. A publisher that sends often should keep its connection open instead of the `with connect()` shortcut above.
- **Persistent messages and durable queues** (`delivery_mode=2`) survive a restart, and **publisher confirms** tell the producer when the broker has taken the message. `mandatory=True` turns an unroutable message into an error instead of silent loss.
- **Manual acknowledgements** after the work is done, so a crash returns the message. This is the same idea as the SQS delete.
- **Prefetch** (`basic_qos`) limits how many unacknowledged messages one consumer holds. Use a per-consumer limit; the channel-wide (global) form is gone in RabbitMQ 4.3.
- **Reconnect.** A cluster restarts one node at a time in maintenance and drops its connections. Pika does not recover for you, so the loop reconnects. Java and other clients can recover automatically, and the **initial** connection still needs a retry of your own.
- **Heartbeat.** The broker's default is 60 seconds, configurable from 60 to 3,600. A connection that misses heartbeats is treated as dead.
- Keep messages small, well under 1 MB; RabbitMQ 4 on Amazon MQ refuses messages above 512 KiB by default. For big payloads send a reference to an S3 object.

## Users, virtual hosts and permissions

RabbitMQ keeps its own users, separate from IAM. Two layers are in play:

| Layer | Who | Controls |
|---|---|---|
| **IAM** (Amazon MQ API) | people and pipelines | creating, changing, rebooting and deleting brokers (`mq:*` actions) |
| **broker users** (RabbitMQ) | applications and operators | connecting, and what they may touch inside a vhost |

At creation, the user you pass becomes an **administrator**. Everything else is done by that administrator through the **management API** or the web console. RabbitMQ users do not appear in the Amazon MQ user API. The account named `guest` does not exist on Amazon MQ, and any user you name `guest` is deleted again from time to time.

A **virtual host** (vhost) is a namespace: its own exchanges, queues, bindings, policies and permissions. Use one vhost per application or environment. The default vhost is `/`, written `%2F` in API paths. A **permission** is three regular expressions per user and vhost, and a resource name must match to be allowed:

| Permission | Allows |
|---|---|
| `configure` | declare, change and delete matching queues and exchanges |
| `write` | publish to matching exchanges |
| `read` | consume from matching queues |

Set up the shop vhost, a topology made by the administrator, and two least-privilege users (replace the host with your broker endpoint):

```
MQ=https://b-1234a5b6-78cd-901e-2fgh-3i45j6k178l9.mq.eu-central-1.on.aws/api
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"default_queue_type": "quorum"}' "$MQ/vhosts/shop"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"type": "direct", "durable": true}' "$MQ/exchanges/shop/shop.orders"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"durable": true, "arguments": {"x-queue-type": "quorum"}}' "$MQ/queues/shop/order-jobs"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X POST -H 'content-type: application/json' -d '{"routing_key": "order-jobs"}' "$MQ/bindings/shop/e/shop.orders/q/order-jobs"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d "{\"password\": \"$API_MQ_PASSWORD\", \"tags\": \"\"}" "$MQ/users/shop-api"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"configure": "", "write": "^shop\\.orders$", "read": ""}' "$MQ/permissions/shop/shop-api"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d "{\"password\": \"$WORKER_MQ_PASSWORD\", \"tags\": \"\"}" "$MQ/users/shop-worker"
curl -u shop-admin:"$MQ_ADMIN_PASSWORD" -X PUT -H 'content-type: application/json' -d '{"configure": "", "write": "", "read": "^order-jobs$"}' "$MQ/permissions/shop/shop-worker"
```

The `tags` field is required and may be empty. A user with no tag can use AMQP but not the management UI; the tags `administrator`, `management`, `monitoring` and `policymaker` add management rights. `shop-api` may publish only to `shop.orders`, and `shop-worker` may only read `order-jobs`. If the API key leaks, nobody can read orders with it. The first sign of a permission error in your client is a channel closed with `ACCESS_REFUSED`.

> **Note:** Amazon MQ applies its default policies and vhost limits to the default vhost only. When you create a vhost, add the policies you need (queue length limit, delivery limit, dead lettering) to it yourself, as the Quorum queues lesson shows.

## Where a connection can fail

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 108" role="img" aria-label="Four checks on every AMQP connection, in order: TLS and the broker name, the login of the user, the virtual host, and the permissions on the queue or exchange. Below each check the typical error is shown: a certificate error, access refused, not allowed, and access refused again.">
    <defs><marker id="a1706-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="150" height="48" rx="8" /><text x="75" y="24">1 TLS name</text></g>
    <g class="node node--proc"><rect x="198" y="0" width="150" height="48" rx="8" /><text x="273" y="24">2 login</text></g>
    <g class="node node--proc"><rect x="396" y="0" width="150" height="48" rx="8" /><text x="471" y="24">3 vhost</text></g>
    <g class="node node--ok"><rect x="594" y="0" width="150" height="48" rx="8" /><text x="669" y="24">4 permission</text></g>
    <path class="edge" d="M150 24H198" marker-end="url(#a1706-arrow)" />
    <path class="edge" d="M348 24H396" marker-end="url(#a1706-arrow)" />
    <path class="edge" d="M546 24H594" marker-end="url(#a1706-arrow)" />
    <text class="edge-label" x="75" y="78">certificate error</text>
    <text class="edge-label" x="273" y="78">ACCESS_REFUSED</text>
    <text class="edge-label" x="471" y="78">NOT_ALLOWED</text>
    <text class="edge-label" x="669" y="78">ACCESS_REFUSED</text>
  </svg>
  <figcaption>The error text tells you which check failed: fix the name or trust store, the password, the vhost permission, or the regular expression</figcaption>
</figure>

## Other ways to sign in

Internal users are the default and fine for service accounts. For people, and for a company that already has a directory, the broker can delegate the login:

| Method | How it works |
|---|---|
| simple (internal) | users and permissions stored in RabbitMQ |
| **OAuth 2.0** | an identity provider issues tokens; scopes carry the permissions |
| **IAM** | IAM credentials are exchanged for a token through IAM outbound federation; permissions are mapped with scope aliases in the broker configuration (RabbitMQ 3.13, and 4.2 and later) |
| **LDAP** | users and permissions come from a directory |
| **HTTP** | an HTTP service of your own decides |
| **SSL certificate** | mutual TLS: the client certificate names the user; no password crosses the network |

Several methods can be on at once, for example OAuth for people and internal users for applications. A private broker that uses OAuth or LDAP must be able to reach the provider from its VPC, which is what private networking is for. These methods are set in the broker configuration, as the Operating lesson explains.

> **Key idea:** Connect over `amqps://` on 5671 and verify the broker name against the certificate; build the topology as the administrator, and give each application its own user with regular expressions that cover only its own queue or exchange.
