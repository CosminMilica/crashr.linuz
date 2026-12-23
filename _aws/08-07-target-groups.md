---
title: "Target groups"
order: 7
level: dns-and-load-balancing
summary: "Target types, health check settings and target states, deregistration delay, slow start, balancing algorithms, stickiness, and a table for reading 502, 503 and 504 errors."
topics: ["target group", "health check", "deregistration delay", "502 503 504"]
takeaways:
  - "A target group holds the targets, the port and the health check; an ALB or NLB forwards to it, and one group serves one balancer."
  - "ALB defaults: check every 30 s, 2 failures make a target unhealthy, 5 passes make it healthy again, success code `200`."
  - "Deregistration delay is 300 s by default: the target drains in-flight requests, then goes `unused`."
  - "If every target is unhealthy the balancer sends to all of them, so a bad health check shows up as errors, not as silence."
  - "502 means a bad answer from the target, 503 means no usable target, 504 means the target was too slow or unreachable."
---

## What a target group is

The listener decides **which group**, the target group decides **which target**. It holds the registered targets, the protocol and port used to reach them, and the **health check** that keeps unhealthy ones out of rotation. One target group can be used with only one load balancer, but a target can be registered in several groups (for example the same instance on two ports).

| Target type | Registered by | Use it for |
|---|---|---|
| `instance` | instance ID; traffic goes to the instance's primary private address | EC2 and Auto Scaling groups |
| `ip` | IP address from the VPC subnets, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` or `100.64.0.0/10` (never public addresses) | ECS tasks and EKS pods (they own an address), peered VPCs, on-premises hosts over VPN or Direct Connect |
| `lambda` | one function (ALB only) | a function behind a path |
| `alb` | one Application Load Balancer (NLB only) | the NLB-in-front-of-ALB pattern |

The type cannot be changed later. An Auto Scaling group or an ECS service registers and deregisters targets for you when the group is attached to it, so you rarely call the registration commands by hand. ECS tasks with `awsvpc` networking are `ip` targets (the Containers section).

An ALB sends requests to targets over HTTP/1.1 by default; the protocol version of the group can be HTTP/2 or gRPC (HTTPS listener, `forward` actions only). The load balancer does not validate the certificate of an HTTPS target, so self-signed certificates work between the balancer and the targets inside the VPC.

## Health checks

The balancer sends a request to each target at a fixed interval, and a target gets traffic only while it is healthy. Settings, with the defaults for an ALB (and where an NLB differs):

| Setting | ALB default | Range | Meaning |
|---|---|---|---|
| protocol | HTTP | HTTP, HTTPS | NLB also has TCP, and defaults to it |
| port | the traffic port | | send the check to another port if the app has an admin port |
| path | `/` | a URI | NLB HTTP checks also default to `/` |
| timeout | 5 s | 2 to 120 s | no answer within this time is a failure (NLB: 6 s for HTTP, 10 s for TCP and HTTPS) |
| interval | 30 s | 5 to 300 s | time between checks of one target |
| healthy threshold | 5 | 2 to 10 | consecutive passes before it is healthy again |
| unhealthy threshold | 2 | 2 to 10 | consecutive failures before it is taken out |
| success codes | `200` | 200 to 499 | NLB: `200-399` |

With the defaults a dead target leaves rotation after about 2 times 30 = 60 seconds, and a repaired one comes back after 5 times 30 = 150 seconds. A **new** target must pass one check, and then it starts to receive traffic at once, whatever the healthy threshold says. For a faster rollout shorten the interval (for example 10 s), and keep the healthy threshold at 2 or 3.

Every ALB node checks every target on its own, so the target sees more checks than one per interval. Make the endpoint cheap: a static `200` for "the process is up", or a short check of what the app needs to serve (a connection pool that works). Do not call the whole dependency chain from it; one slow downstream makes every target unhealthy at once.

The check request carries a `Host` header with the target's **private IP address** (and the port, if not default), not your public name. An app that routes by virtual host and answers 404 or 421 to unknown names fails the check for that reason.

### Target states

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Target states. A newly registered target is initial and becomes healthy after it passes the first check. A healthy target becomes unhealthy after the unhealthy threshold of failures, and healthy again after the healthy threshold of passes. Deregistering a target makes it draining, and when the deregistration delay ends or no connection is left it becomes unused.">
    <defs><marker id="a0807-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="150" height="56" rx="8" /><text x="75" y="28">initial</text></g>
    <g class="node node--ok"><rect x="270" y="0" width="150" height="56" rx="8" /><text x="345" y="28">healthy</text></g>
    <g class="node node--call"><rect x="590" y="0" width="150" height="56" rx="8" /><text x="665" y="28">unhealthy</text></g>
    <g class="node node--proc"><rect x="270" y="140" width="150" height="56" rx="8" /><text x="345" y="168">draining</text></g>
    <g class="node node--muted"><rect x="590" y="140" width="150" height="56" rx="8" /><text x="665" y="168">unused</text></g>
    <path class="edge" d="M150 28H270" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M420 18H590" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M590 40H420" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M345 56V140" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M420 168H590" marker-end="url(#a0807-arrow)" />
    <text class="edge-label" x="210" y="20">1 pass</text>
    <text class="edge-label" x="505" y="10">2 fails</text>
    <text class="edge-label" x="505" y="60">5 passes</text>
    <text class="edge-label" x="400" y="106">deregister</text>
    <text class="edge-label" x="505" y="190">delay over</text>
  </svg>
  <figcaption>The numbers are the ALB defaults; a target in a zone that is not enabled, or in a stopped state, shows as unused too</figcaption>
</figure>

`describe-target-health` shows the state with a **reason code**: the prefix says who is at fault (`Elb.` is the balancer, `Target.` is the target).

| Reason code | Usually means |
|---|---|
| `Target.ResponseCodeMismatch` | the app answered, but not with a success code: wrong path, redirect, auth |
| `Target.Timeout` | no answer in time: firewall, wrong port, overloaded app |
| `Target.FailedHealthChecks` | the check failed for another reason (connection refused, bad TLS) |
| `Target.NotInUse` | the group is in no listener rule, or the target's zone is not enabled |
| `Target.NotRegistered` | the target is not in this group |
| `Target.DeregistrationInProgress` | draining |

Typical fixes for a target that never becomes healthy: the **target's security group** must allow the balancer's group on the health check port (and the balancer's group must allow outbound to it); the **network ACL** must allow the traffic and the ephemeral ports (1024 to 65535); the **path** must exist and return a success code; and the app must answer within the timeout.

**Fail-open.** If every target in a group is unhealthy, the balancer sends requests to **all** of them anyway. A wrongly configured health check therefore usually shows as errors rather than as a total blackout, and a short outage of every target does not turn into a dead site. You can set a threshold (a minimum count or percentage of healthy targets) under which the group is treated as unhealthy: for **DNS failover** (the balancer's node address leaves DNS for that zone) or for **routing failover** (traffic goes to all targets, healthy or not, to avoid overloading the few that are left). The DNS threshold must be greater than or equal to the routing one.

## Draining, warming and spreading

| Attribute | Default | What it does |
|---|---|---|
| `deregistration_delay.timeout_seconds` | 300 (0 to 3600) | a deregistering target gets no new requests (`draining`) and keeps in-flight ones until they end or the delay passes |
| `slow_start.duration_seconds` | 0 (off), 30 to 900 | after registration a target gets a growing share of requests instead of a full share at once |
| `load_balancing.algorithm.type` | `round_robin` | `least_outstanding_requests` favors the target with the fewest open requests; `weighted_random` can mitigate anomalies |
| `stickiness.enabled` | false | bind a client to one target with a cookie |
| `load_balancing.cross_zone.enabled` | follows the balancer | turn off per group only on purpose |

- **Deregistration delay.** If your longest request is 20 seconds, 300 is wasteful: every rolling deploy waits for it. Set the delay a little above the longest request. If the delay is too short, in-flight requests get a 502. A target that closes the connection itself during draining gives the client a 5xx. An idle target completes at once. For an NLB, the delay applies to connections, and an extra attribute can close the remaining connections when the delay ends. The app must also handle `SIGTERM` and finish its work (Kubernetes shutdown is in the Kubernetes course).
- **Slow start** is for apps that need a warm cache or JIT before they take full load. It cannot be combined with the `least_outstanding_requests` or `weighted_random` algorithms.
- **Least outstanding requests** suits requests of very different length; `round_robin` is fine for uniform ones.
- **Stickiness** has two kinds: a balancer cookie (`AWSALB`, 1 second to 7 days, default 1 day) or your own application cookie (the name cannot start with `AWSALB`, `AWSALBAPP` or `AWSALBTG`). It does not work if cross-zone is off. A stateless app that keeps its session in Redis or a database needs no stickiness and scales more evenly.

## Reading 502, 503 and 504

| Code | Meaning | Look at |
|---|---|---|
| **502** Bad gateway | the target answered wrongly or closed the connection | the target reset (`RST`) or closed the connection while a request was open, often because its **keep-alive is shorter than the ALB idle timeout** (set it longer than 60 s); a malformed response or headers; a response header over 32 KB; a deregistration delay shorter than a request; for Lambda, an error, a throttle, or a body over 1 MB |
| **503** Service unavailable | no target can take the request | a target group with no registered targets, or every target `unused` |
| **504** Gateway timeout | the target did not answer in time | the connection took over 10 seconds to open, or the target did not respond within the idle timeout; a network ACL that blocks the ephemeral ports from targets to nodes; a slow query |
| **403** from an ALB rule | your own fixed response or a WAF block | the rule list and the web ACL |

The ALB's own metrics separate the cases: `HTTPCode_ELB_5XX_Count` counts errors the balancer made, `HTTPCode_Target_5XX_Count` counts the target's own 5xx, and `UnHealthyHostCount` and `HealthyHostCount` (per target group) show the pool; alarm on a non-zero `Minimum` of the unhealthy count for more than one data point, which means every node sees a problem. If the target count is fine and the target sees no request, read the **access log** entry for the request: it has the target's address, the processing times and both status codes. CloudWatch is in its own section.

## Commands

```
aws elbv2 create-target-group --name shop-api --protocol HTTP --port 8080 --vpc-id vpc-0abc123def456789a --target-type ip --health-check-path /healthz --health-check-interval-seconds 15 --healthy-threshold-count 2 --unhealthy-threshold-count 2 --matcher HttpCode=200
aws elbv2 modify-target-group-attributes --target-group-arn $TG_API_ARN --attributes Key=deregistration_delay.timeout_seconds,Value=30 Key=slow_start.duration_seconds,Value=60
aws elbv2 register-targets --target-group-arn $TG_API_ARN --targets Id=10.0.11.25,Port=8080 Id=10.0.12.31,Port=8080
aws elbv2 describe-target-health --target-group-arn $TG_API_ARN --query "TargetHealthDescriptions[].[Target.Id,TargetHealth.State,TargetHealth.Reason]" --output table
aws elbv2 deregister-targets --target-group-arn $TG_API_ARN --targets Id=10.0.11.25,Port=8080
```

`describe-target-health` is the first command to run when a deployment "does not receive traffic". A release script that registers new targets should poll this table until the new targets are `healthy` before it deregisters the old ones, and every rollout or rollback of a service behind a balancer is easiest to follow in this one table.

> **Note:** The health check decides what the balancer does, but not what Auto Scaling or ECS do. An Auto Scaling group can use the balancer's verdict to replace instances, and an ECS service stops a task that fails it; both are set up in their own sections. A check that is too strict can start a loop of replacements.

> **Key idea:** the target group is where traffic meets reality: a cheap health check on the right port, a deregistration delay that matches your longest request, and the target health table decide whether a deploy is smooth.
