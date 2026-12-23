---
title: "DNS failover"
order: 4
level: dns-and-load-balancing
summary: "Route 53 health checks, how a check decides healthy or unhealthy, Evaluate Target Health on alias records, and an active-passive failover from the shop to a standby page."
topics: ["health check", "failover record", "Evaluate Target Health", "calculated check"]
takeaways:
  - "A Route 53 endpoint check is healthy while more than 18% of its worldwide checkers say so, so one bad network path cannot fail it."
  - "On an alias to a load balancer set Evaluate Target Health to `Yes` instead of creating health checks for its instances."
  - "A record with no health check is always healthy, and when every record is unhealthy Route 53 treats all as healthy."
  - "Recovery time is detection time plus the record's TTL: roughly interval times failure threshold, then up to the TTL."
  - "For failover use health checks, not console or API edits: the control plane is in `us-east-1`, the answering data plane is global."
---

## What a health check does

Records do not know whether the server behind them works. A **Route 53 health check** tests a resource from outside, and the DNS record linked to it is then included in answers or left out. This turns routing policies into **DNS failover**: unhealthy records stop being handed out and users move to the healthy ones. Failover is slow compared with a load balancer, because clients keep a cached answer for the TTL, but it is the usual way to move users to **another load balancer or another Region**.

There are five kinds of checks:

| Kind | Checks | Use it for |
|---|---|---|
| **Endpoint (public)** | an IP address or a domain name over HTTP, HTTPS or TCP, optionally a string in the response | a public server or load balancer |
| **Private endpoint** | the same, but from a **health check source** that you create inside your VPC | resources in private subnets or reachable only over VPN or Direct Connect |
| **Calculated** | other health checks: healthy when enough children are healthy | "at least 2 of 3 web servers are up" |
| **CloudWatch alarm** | the data stream behind an alarm, not the alarm state | anything you can measure, for example a queue depth or database metric |
| **Routing control (ARC)** | an on and off switch in Amazon Application Recovery Controller | manual, tested failover that also works when the console does not |

## How a public check decides

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="Health checkers in many Regions send requests to the endpoint at the chosen interval. Each checker marks the endpoint failed after the failure threshold of consecutive misses. Route 53 collects the verdicts. If more than 18 percent of the checkers see the endpoint as healthy, the check is healthy. Otherwise it is unhealthy, and the linked records are left out of DNS answers.">
    <defs><marker id="a0804-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="56" width="180" height="56" rx="8" /><text x="90" y="75">checkers</text><text x="90" y="97">many Regions</text></g>
    <g class="node node--proc"><rect x="270" y="0" width="200" height="56" rx="8" /><text x="370" y="19">your endpoint</text><text x="370" y="41">GET /healthz</text></g>
    <g class="node node--call"><rect x="270" y="112" width="200" height="56" rx="8" /><text x="370" y="131">Route 53</text><text x="370" y="153">counts verdicts</text></g>
    <g class="node node--ok"><rect x="560" y="112" width="180" height="56" rx="8" /><text x="650" y="131">over 18%</text><text x="650" y="153">healthy: serve</text></g>
    <path class="edge" d="M180 74L270 36" marker-end="url(#a0804-arrow)" />
    <path class="edge" d="M180 94L270 138" marker-end="url(#a0804-arrow)" />
    <path class="edge" d="M470 140H560" marker-end="url(#a0804-arrow)" />
    <text class="edge-label" x="125" y="26">every 30 s or 10 s</text>
    <text class="edge-label" x="200" y="158">verdicts</text>
    <text class="edge-label" x="515" y="130">vote</text>
  </svg>
  <figcaption>Each checker applies the failure threshold alone; Route 53 then needs more than 18% of them to see the endpoint as healthy</figcaption>
</figure>

| Setting | What it does | Notes |
|---|---|---|
| Request interval | seconds between requests from each checker, `30` or `10` | the fast `10` costs extra; you cannot change it later |
| Failure threshold | consecutive failures (or passes) before the status flips | the default is 3 |
| HTTP, HTTPS | a TCP connect within 4 seconds, then a `2xx` or `3xx` within 2 seconds | HTTPS checks do **not** validate the certificate, so an expired one does not fail them |
| TCP | a TCP connect within 10 seconds | |
| String matching | the response body must contain your text, case sensitive, in the first 5,120 bytes | up to 255 characters; costs extra |
| Domain name or IP | what to resolve and check | a domain name is resolved with IPv4 only; local, private and non-routable addresses cannot be checked from the internet |
| Inverted | flips the result | a new inverted check starts as unhealthy |

A new check counts as healthy until it has enough data. Checks of non-AWS endpoints, HTTPS, string matching and fast intervals are priced above the basic check.

Practical rules:

- Check a cheap **`/healthz` path** that proves the app is up and can reach what it needs, not a page that calls every dependency of every dependency, or one slow database turns the whole site "down".
- Make sure the security group or firewall of the target allows the Route 53 checker addresses; a firewalled endpoint is reported dead.
- For an EC2 instance behind no load balancer, give it an Elastic IP and check that address; when you delete the instance, delete its check.
- Create **one check per endpoint**, with the **endpoint's own name** (not the name of the record that points to it). A check on the record's own name gives unpredictable results.

## Alias records and Evaluate Target Health

For AWS targets you do not create checks. You set **Evaluate Target Health** to `Yes` on the alias record, and the record inherits the health of the target:

| Alias target | Counts as healthy when |
|---|---|
| Application or Network Load Balancer | every target group that has targets has at least one healthy target; a target group with **no** targets is unhealthy |
| another record in the same zone | that record is healthy |
| S3 website, API Gateway, interface endpoint | always (these are highly available by design), so use a health check instead if you need failover |
| CloudFront | not allowed (the setting cannot be `true`) |

If you set both Evaluate Target Health and a health check on an alias, **both** must pass. The load balancer's own target health checks (target groups module) are what Route 53 reads here, so a bad deployment that empties a target group can steer DNS away from that load balancer.

## How Route 53 chooses when checks are involved

1. Pick a record by the routing policy (weight, latency, primary first, and so on).
2. If it is unhealthy, pick another with the same rule and repeat.
3. A record **without a health check is always healthy**, even an alias with Evaluate Target Health set to `No`.
4. If **no record in the group is healthy**, Route 53 treats all as healthy and answers anyway: a **fail-open**, so that a wrongly configured check cannot turn an overloaded site into a site with no DNS answer.
5. In a weighted group, records with weight 0 are considered only when every record with a weight above 0 is unhealthy.

## Active-passive failover for the shop

The shop runs in `eu-central-1`. The standby is a static "we are back soon" page on an S3 bucket set up as a website. The primary and the secondary are two alias records with the same name, each with a `Failover` value.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="A user asks Route 53 for shop.example.com. When the primary alias record, which evaluates the health of the shop load balancer in eu-central-1, is healthy, Route 53 answers with the load balancer address. When the load balancer has no healthy target, Route 53 answers with the secondary alias record, the S3 website endpoint that shows a maintenance page.">
    <defs><marker id="a0804-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="56" width="150" height="56" rx="8" /><text x="75" y="75">user</text><text x="75" y="97">DNS query</text></g>
    <g class="node node--call"><rect x="230" y="56" width="190" height="56" rx="8" /><text x="325" y="75">Route 53</text><text x="325" y="97">failover set</text></g>
    <g class="node node--ok"><rect x="520" y="0" width="220" height="56" rx="8" /><text x="630" y="19">PRIMARY</text><text x="630" y="41">shop ALB, healthy</text></g>
    <g class="node node--muted"><rect x="520" y="112" width="220" height="56" rx="8" /><text x="630" y="131">SECONDARY</text><text x="630" y="153">S3 maintenance page</text></g>
    <path class="edge" d="M150 84H230" marker-end="url(#a0804-arrow2)" />
    <path class="edge" d="M420 70L520 36" marker-end="url(#a0804-arrow2)" />
    <path class="edge" d="M420 98L520 140" marker-end="url(#a0804-arrow2)" />
    <text class="edge-label" x="410" y="38">while healthy</text>
    <text class="edge-label" x="414" y="162">primary down</text>
  </svg>
  <figcaption>Route 53 answers with the primary while it is healthy and with the secondary only when it is not</figcaption>
</figure>

```json
{
  "Comment": "failover: shop ALB first, S3 maintenance page second",
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "shop.example.com",
        "Type": "A",
        "SetIdentifier": "primary",
        "Failover": "PRIMARY",
        "AliasTarget": {
          "HostedZoneId": "Z0ALB123EXAMPLE",
          "DNSName": "shop-alb-1234567890abcdef.eu-central-1.elb.amazonaws.com",
          "EvaluateTargetHealth": true
        }
      }
    },
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "shop.example.com",
        "Type": "A",
        "SetIdentifier": "secondary",
        "Failover": "SECONDARY",
        "AliasTarget": {
          "HostedZoneId": "Z0S3WEB123EXAMPLE",
          "DNSName": "shop.example.com.s3-website.eu-central-1.amazonaws.com",
          "EvaluateTargetHealth": false
        }
      }
    }
  ]
}
```

The S3 alias needs the bucket to be named exactly like the record (`shop.example.com`) and set up for website hosting; its hosted zone ID is the one that belongs to the bucket's Region. A health check for an endpoint that is not a load balancer is created with a JSON config and then linked to a record through `HealthCheckId`:

```
aws route53 create-health-check --caller-reference 2026-12-23-shop-eip --health-check-config file://hc-shop-eip.json
aws route53 get-health-check-status --health-check-id $HC_ID
aws route53 get-health-check-last-failure-reason --health-check-id $HC_ID
```

```json
{
  "Type": "HTTPS",
  "IPAddress": "203.0.113.25",
  "Port": 443,
  "ResourcePath": "/healthz",
  "FullyQualifiedDomainName": "shop.example.com",
  "RequestInterval": 30,
  "FailureThreshold": 3,
  "EnableSNI": true
}
```

`get-health-check-status` lists what each checker saw, and `get-health-check-last-failure-reason` tells you why a check last failed, which is the first thing to read when a check flips for no obvious reason.

## Speed, limits and monitoring

- **Time to switch** is roughly the detection time (interval times failure threshold, so about 90 seconds with the defaults) plus the record TTL, because resolvers keep the old answer. For failover records use a TTL of 60 to 120 seconds. An alias to a load balancer already uses 60.
- **Use the data plane.** The APIs and the console for DNS and health checks run in `us-east-1`. The system that answers queries and runs the checks is spread over the world and does not depend on that control plane. A plan that says "edit the record during the outage" depends on the control plane. A plan that says "the health check flips the record" does not. For hands-on, tested switches use ARC routing controls.
- **Calculated checks** hide noise: create one check per server without alarms, then one parent that is healthy when enough children are, and alarm on the parent.
- **Watch the checks.** Health check metrics are written to CloudWatch in `us-east-1` only; create alarms there and send them to SNS. An alarm takes a few minutes to arrive.
- **Test the secondary.** A standby that was never tested fails at the worst moment, and the fail-open rule hides a bad setup until then.

> **Note:** Failover to another Region with a database behind it is a data question, not a DNS one: the standby needs the data and a way to become the writer. That belongs to the Well-Architected and recovery section.

> **Key idea:** a health check lets Route 53 stop handing out a dead record, and the speed of the switch is detection time plus TTL; use Evaluate Target Health for AWS targets, keep one check per endpoint, and rely on the data plane, not the console, during an outage.
