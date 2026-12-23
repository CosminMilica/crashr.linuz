---
title: "Flow logs"
order: 8
level: vpc-security
summary: "Record who talked to whom in a VPC: scopes and destinations, the IAM role, custom formats, how to read ACCEPT and REJECT records, queries in Logs Insights and Athena, and what is never logged."
topics: ["VPC Flow Logs", "ACCEPT / REJECT", "custom format", "Athena"]
takeaways:
  - "A flow log records metadata per flow (addresses, ports, bytes, ACCEPT or REJECT), never payloads, per VPC, subnet or interface."
  - "Records arrive late: aggregation of up to 10 minutes (1 minute optional), then about 5 minutes to CloudWatch Logs or 10 to S3."
  - "A flow log cannot be edited: delete it and create a new one to change fields, role or destination."
  - "An ACCEPT for the request plus a REJECT for the reply points at a network ACL, because security groups are stateful."
  - "DNS to the Resolver, instance metadata, DHCP, Time Sync and router traffic never appear in flow logs."
---

## Metadata about every flow

**VPC Flow Logs** keep a record of the IP traffic that enters or leaves your network interfaces: who talked to whom, on which port, how many packets and bytes, and whether the traffic was **accepted or rejected**. Not the contents. Capture happens outside the data path, so a flow log cannot slow the network and you can create or delete one at any time.

| Choice | Options |
|---|---|
| **Scope** | a VPC, a subnet or a single network interface; a subnet or VPC covers every interface in it, including ones created later, and including interfaces that AWS services created for load balancers, RDS, ElastiCache, NAT gateways and transit gateways |
| **Traffic type** | `ACCEPT`, `REJECT` or `ALL` |
| **Destination** | CloudWatch Logs, S3 or Amazon Data Firehose |
| **Aggregation interval** | 10 minutes by default, or 1 minute (more records); on Nitro-based instances it is always 1 minute or less |

| Destination | Good for | Query with |
|---|---|---|
| **CloudWatch Logs** | live troubleshooting and alarms through metric filters | Logs Insights |
| **S3** | long, cheap retention and big searches | Athena |
| **Firehose** | streaming the records into other tools | whatever the stream feeds |

Records are not real time. After a flow is captured it takes about 5 minutes to appear in CloudWatch Logs and about 10 in S3, and delivery is best effort. The first records for a new flow log can take several minutes to show up, and nothing appears until there is traffic.

## Create one

The log needs permission to write. For CloudWatch Logs you give it an **IAM role** whose trust policy names the flow logs service; for S3 the bucket needs a policy for the delivery service (AWS adds it for you if you can edit the bucket policy, and the bucket owner must add it otherwise).

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:DescribeLogGroups",
        "logs:DescribeLogStreams"
      ],
      "Resource": "*"
    }
  ]
}
```

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "vpc-flow-logs.amazonaws.com"
      },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": {
          "aws:SourceAccount": "123456789012"
        },
        "ArnLike": {
          "aws:SourceArn": "arn:aws:ec2:eu-central-1:123456789012:vpc-flow-log/*"
        }
      }
    }
  ]
}
```

The first document is the permission policy of the role, the second its trust policy. The two conditions stop another account's flow log from using your role (the confused deputy problem from the IAM section). People who create flow logs need `ec2:CreateFlowLogs`, `ec2:DescribeFlowLogs` and `ec2:DeleteFlowLogs`.

```
aws ec2 create-flow-logs --resource-type VPC --resource-ids vpc-0abc123def456789a --traffic-type ALL --log-destination-type s3 --log-destination arn:aws:s3:::shop-flow-logs/prod/ --max-aggregation-interval 60 --log-format '${version} ${vpc-id} ${subnet-id} ${instance-id} ${interface-id} ${srcaddr} ${dstaddr} ${srcport} ${dstport} ${protocol} ${packets} ${bytes} ${start} ${end} ${action} ${log-status} ${tcp-flags} ${flow-direction} ${pkt-srcaddr} ${pkt-dstaddr} ${traffic-path}'
aws ec2 create-flow-logs --resource-type Subnet --resource-ids subnet-0a1b2c3d4e5f60011 --traffic-type REJECT --log-group-name shop-flow-logs --deliver-logs-permission-arn arn:aws:iam::123456789012:role/shop-flow-logs
aws ec2 describe-flow-logs --query "FlowLogs[].[FlowLogId,ResourceId,TrafficType,LogDestinationType,FlowLogStatus]" --output table
```

The first command uses a **custom format**, the second the **default** one. You cannot change a flow log after you create it, neither the format nor the role nor the destination: delete it with `aws ec2 delete-flow-logs --flow-log-ids fl-0a1b2c3d4e5f60001` and create a new one. Deleting does not delete the data already written. A resource can have up to 250 flow log subscriptions.

> **Note:** if you want to know why a connection fails, create the log for the **interface or subnet** involved, not the whole VPC, and use `REJECT` only. A VPC-wide `ALL` log is the most expensive choice and the hardest to read.

## Reading a record

A record is one line of space-separated fields. The default format has 14 fields, in this order.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>2 123456789012</code><small>version, account</small></span>
    <span class="part part--1"><code>eni-0a1b2c3d4e5f60001</code><small>interface</small></span>
    <span class="part part--2"><code>10.20.0.15 10.20.16.7</code><small>source, destination address</small></span>
    <span class="part part--3"><code>49152 8080 6</code><small>ports, protocol</small></span>
    <span class="part part--4"><code>20 4249</code><small>packets, bytes</small></span>
    <span class="part part--plain"><code>1418530010 1418530070</code><small>start, end (Unix seconds)</small></span>
    <span class="part part--1"><code>ACCEPT OK</code><small>action, log status</small></span>
  </div>
  <figcaption>One flow, seen at the API task's interface: the load balancer sent 20 packets to port 8080 and the traffic was allowed</figcaption>
</figure>

The fields you will actually use:

| Field | Meaning and traps |
|---|---|
| `srcaddr`, `dstaddr` | for traffic through a NAT gateway or a load balancer these are the intermediate layer, not the original client |
| `pkt-srcaddr`, `pkt-dstaddr` | the **packet-level** original addresses; add them to the format whenever NAT, a load balancer or EKS pods are in the path |
| `protocol` | IANA number: 6 is TCP, 17 UDP, 1 ICMP |
| `action` | `ACCEPT` or `REJECT`: allowed or blocked by security groups or network ACLs (a `REJECT` also appears for packets that arrive after a connection closed) |
| `log-status` | `OK`; `NODATA` for no traffic in the interval; `SKIPDATA` when records were dropped because of capacity or an internal error |
| `tcp-flags` | bitmask of FIN (1), SYN (2), RST (4), SYN-ACK (18); ACK and PSH are not recorded, so plain data packets show 0 |
| `flow-direction` | `ingress` or `egress` at the interface |
| `traffic-path` | for egress traffic, the way out: another resource in the VPC, an internet gateway, a virtual private gateway, VPC peering, a gateway endpoint, a local gateway, a transit gateway and so on |
| `vpc-id`, `subnet-id`, `instance-id`, `az-id`, `type` | extra context for a custom format |

`start` and `end` can be up to 60 seconds off from the real packet times, so do not use them to order events more finely than a minute.

## What the records tell you

| You see | It means |
|---|---|
| `ACCEPT` ssh from a known office address | normal |
| `REJECT` inbound on a port you did not open, many sources | internet background scanning; harmless if the security group is tight |
| `REJECT` for traffic you expect to work | a security group or network ACL blocks it: look at both |
| `ACCEPT` for the request and `REJECT` for the reply | the **network ACL** blocks the reply: security groups are stateful, ACLs are not |
| a single `REJECT` and no `ACCEPT` for the same flow | the request never got in: security group or ACL on the inbound side |
| no record for a flow you expect | it never reached the interface (route, DNS, wrong address) or it is in the unlogged list |
| `tcp-flags` 2 (SYN) with `REJECT`, repeated | clients retrying a connection that is being refused |
| `SKIPDATA` | some flows are missing from that interval; the byte totals will be lower than billing data |

**Not logged:** traffic to the Amazon DNS server (your own DNS server **is** logged), Windows license activation, instance metadata (`169.254.169.254`), the Time Sync Service (`169.254.169.123`), DHCP, the reserved router address, and **traffic mirroring** source traffic. If a secondary private IP receives traffic, `dstaddr` shows the primary address unless you add `pkt-dstaddr`.

## Asking questions

Logs Insights on a CloudWatch log group, for the busiest sources of refused connections:

```
fields @timestamp, srcAddr, dstAddr, dstPort, action
| filter action = "REJECT"
| stats count(*) as attempts by srcAddr, dstPort
| sort attempts desc
| limit 20
```

The same question in Athena, over an S3 table with the default format:

```
SELECT srcaddr, dstport, count(*) AS attempts
FROM vpc_flow_logs
WHERE action = 'REJECT'
GROUP BY srcaddr, dstport
ORDER BY attempts DESC
LIMIT 20
```

You do not have to build the Athena table by hand. `aws ec2 get-flow-logs-integration-template` produces a CloudFormation template that creates the table, a partition loader and **predefined queries**: accepted and rejected traffic, rejected TCP, SSH and RDP traffic, administrative ports, top talkers by address, by instance and by subnet, and bytes between pairs. Which of them exist depends on the fields in your format, which is one more reason to choose the format deliberately.

Use the same queries to prove a rule is unused before you remove it (no `ACCEPT` for that port over a few weeks) and to find who talks across availability zones.

## Cost and housekeeping

Publishing flow logs is billed as vended logs: data **ingestion** and **storage** in the destination, plus Athena or Lambda charges when you query or auto-load partitions. A busy VPC produces a lot of records, so:

- Pick the narrowest scope and traffic type that answers your question.
- Keep the 10-minute interval for long-term archives; use 1 minute where you troubleshoot.
- Send long retention to **S3** and set a lifecycle rule; set retention on CloudWatch log groups (CloudWatch section).
- Tag the destination so the spend shows up in cost allocation (Audit & cost section).

> **Key idea:** flow logs say which flows were accepted or rejected, delayed by minutes and cut off at what the interface sees; pick scope, traffic type and a custom format with the original addresses, and read ACCEPT/REJECT pairs to tell a security group from a network ACL.
