---
title: "Cheat sheet"
order: 10
level: messaging
summary: "Section 17 on one page: SQS queue types, visibility and polling, dead-letter queues, SNS fan-out and filters, Amazon MQ for RabbitMQ brokers, clients, quorum queues and operations, and how to choose."
topics: ["cheat sheet"]
---

## Queues & messaging on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-01-queue-types.md %}">Queue types</a></h3>
    <dl>
      <dt><code>standard</code></dt><dd>near-unlimited throughput, at least once, best-effort order</dd>
      <dt><code>FIFO (.fifo)</code></dt><dd>order per <code>MessageGroupId</code>, dedup for 5 minutes</dd>
      <dt>cycle</dt><dd>send, receive (hides), delete (removes)</dd>
      <dt>retention</dt><dd>4 days default, 60 seconds to 14 days</dd>
      <dt>message</dt><dd>up to 1 MiB, 100 attributes, batch of 10</dd>
      <dt><code>create-queue --attributes</code></dt><dd>type is fixed at creation</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-02-receiving.md %}">Receiving</a></h3>
    <dl>
      <dt>visibility timeout</dt><dd>30 s default, 0 to 12 h; above the processing time</dd>
      <dt><code>change-message-visibility</code></dt><dd>heartbeat; 0 gives the message back; 12 h cap from first receive</dd>
      <dt>long polling</dt><dd><code>WaitTimeSeconds</code> 1 to 20, set <code>ReceiveMessageWaitTimeSeconds=20</code></dd>
      <dt>delay</dt><dd>queue or message, 0 to 15 minutes</dd>
      <dt>batch calls</dt><dd>read <code>Failed</code>; retry only those entries</dd>
      <dt>in flight</dt><dd>about 120,000; delete after every success</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-03-dead-letters.md %}">Dead letters</a></h3>
    <dl>
      <dt><code>RedrivePolicy</code></dt><dd><code>deadLetterTargetArn</code> and <code>maxReceiveCount</code> on the source</dd>
      <dt>rules</dt><dd>same type, account and Region as the source</dd>
      <dt>retention</dt><dd>DLQ longer than source (14 days)</dd>
      <dt>alarm</dt><dd><code>ApproximateNumberOfMessagesVisible</code> of the DLQ at 1 or more</dd>
      <dt><code>start-message-move-task</code></dt><dd>redrive; max 500 msg/s, 36 h; no edit</dd>
      <dt>idempotent handler</dt><dd>unique key, conditional update, business id</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-04-topics.md %}">Topics</a></h3>
    <dl>
      <dt>fan-out</dt><dd>topic, then one SQS queue per consumer</dd>
      <dt>queue policy</dt><dd><code>sns.amazonaws.com</code> may <code>sqs:SendMessage</code>, <code>aws:SourceArn</code> = topic</dd>
      <dt><code>RawMessageDelivery</code></dt><dd><code>true</code> removes the JSON envelope</dd>
      <dt><code>FilterPolicy</code></dt><dd>AND across keys, OR across values; up to 15 minutes</dd>
      <dt>retries</dt><dd>SQS and Lambda: 23 days; subscription DLQ via <code>RedrivePolicy</code></dd>
      <dt>FIFO topic</dt><dd>SQS subscribers only, message group id required</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-05-brokers.md %}">Brokers</a></h3>
    <dl>
      <dt><code>SINGLE_INSTANCE</code></dt><dd>one node, one AZ; development</dd>
      <dt><code>CLUSTER_MULTI_AZ</code></dt><dd>3 nodes, 3 AZs behind an NLB; production</dd>
      <dt><code>mq.m7g.*</code></dt><dd>required for 4.x; <code>large</code> and up for production</dd>
      <dt>versions</dt><dd>4.3 recommended; 3.13 ends 15 June 2027</dd>
      <dt>not supported</dt><dd>streams, TLS 1.3, JSON logging</dd>
      <dt><code>create-broker</code></dt><dd>about 15 minutes; subnets and security group fixed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-06-clients.md %}">Clients</a></h3>
    <dl>
      <dt><code>amqps://host:5671</code></dt><dd>TLS only; verify the name against the SAN</dd>
      <dt>admin and users</dt><dd>first admin from create; rest through <code>/api/users</code></dd>
      <dt>permission</dt><dd>configure, write, read regexes per user and vhost</dd>
      <dt>vhost</dt><dd><code>PUT /api/vhosts/shop</code>; default is <code>/</code> (<code>%2F</code>)</dd>
      <dt>good client</dt><dd>one connection, channel per thread, confirms, manual acks, reconnect</dd>
      <dt>other logins</dt><dd>OAuth 2.0, IAM, LDAP, HTTP, client certificate</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-07-quorum-queues.md %}">Quorum queues</a></h3>
    <dl>
      <dt><code>x-queue-type=quorum</code></dt><dd>leader and followers, Raft majority</dd>
      <dt>4.2 and later</dt><dd>quorum is the default; classic is not replicated</dd>
      <dt>policy</dt><dd><code>apply-to: quorum_queues</code>, no <code>ha-*</code>, highest priority wins</dd>
      <dt><code>delivery-limit</code></dt><dd>20 by default on 4.2; add a dead-letter exchange</dd>
      <dt>priorities</dt><dd>4.2 two levels; 4.3 up to 32 levels, strict</dd>
      <dt>migrate</dt><dd>queue migration tool, or new vhost with federation and shovel</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-08-operating.md %}">Operating</a></h3>
    <dl>
      <dt>maintenance window</dt><dd>weekly, up to 2 h; cluster restarts one node at a time</dd>
      <dt><code>reboot-broker</code></dt><dd>apply a pending type, version or configuration now</dd>
      <dt>3.13 to 4.3</dt><dd><code>m7g</code>, mirrored to quorum, 4.2, then 4.3</dd>
      <dt>configuration</dt><dd>base64 revisions; <code>consumer_timeout</code>, limits</dd>
      <dt>metrics</dt><dd>CloudWatch <code>AmazonMQ</code>; Prometheus on 4.2+, ports 16001 to 16003</dd>
      <dt>alarm</dt><dd>memory or disk limit blocks all publishers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/17-09-choosing.md %}">Choosing</a></h3>
    <dl>
      <dt>work queue</dt><dd>SQS</dd>
      <dt>one event, many readers</dt><dd>SNS plus a queue each</dd>
      <dt>content-based event routing</dt><dd>EventBridge</dd>
      <dt>AMQP or JMS application</dt><dd>Amazon MQ for RabbitMQ</dd>
      <dt>ordered, replayable stream</dt><dd>Kinesis Data Streams</dd>
      <dt>always</dt><dd>idempotent consumer, DLQ, alarm</dd>
    </dl>
  </section>
</div>
