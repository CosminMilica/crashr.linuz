---
title: "Listeners & rules"
order: 6
level: dns-and-load-balancing
summary: "How an ALB listener checks rules in priority order, the conditions and actions you can use, an HTTP to HTTPS redirect, host and path routing for the shop, and weighted forwarding for blue-green releases."
topics: ["listener", "listener rule", "redirect", "weighted forward"]
takeaways:
  - "Rules run from the lowest priority number up; the first match wins and the default rule is always last."
  - "A rule has up to five condition values (three per condition) and exactly one final routing action: `forward`, `redirect` or `fixed-response`."
  - "A path condition matches but never rewrites: `/api/*` reaches the target as `/api/...` unchanged."
  - "Path patterns are case sensitive, host names are not, and `*.example.com` does not match `example.com`."
  - "A weighted forward splits requests (0 to 999 per target group) but does not fail over if one group is empty or unhealthy."
---

## Listeners

A **listener** is the part of an ALB that waits for client connections on a protocol and a port. It supports HTTP and HTTPS, on any port from 1 to 65535, and a balancer needs at least one listener to receive anything. Two listeners cover most shops:

| Listener | Purpose | Default action |
|---|---|---|
| HTTP `:80` | send everyone to HTTPS | `redirect` to `https://#{host}:443/#{path}?#{query}` with status 301 |
| HTTPS `:443` | the real traffic; **terminates TLS** (certificate, security policy: the TLS module) | `forward` to the web target group |

An HTTPS listener "terminates" TLS: the balancer decrypts the request, routes it, and by default sends it to the target over HTTP. If the targets must see the encrypted stream themselves, use an NLB with a TCP listener on 443 instead, and give up request routing. WebSockets and HTTP/2 (HTTPS listeners only) work without configuration; an upgraded WebSocket connection no longer goes through rule evaluation.

## Rules

A listener holds a list of **rules**. For every request the ALB goes through them from the **lowest priority number to the highest**, takes the first rule whose conditions all match, and performs its actions. The **default rule** has no conditions, is always evaluated last and cannot be deleted.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A request enters the HTTPS listener. Rule 10 checks the path pattern slash api slash star; if it matches, the request goes to the api target group, otherwise to rule 20. Rule 20 checks that the host is admin.shop.example.com and the source IP is the office range; if it matches, the request goes to the admin target group, otherwise to the default rule. The default rule forwards to the web target group.">
    <defs><marker id="a0806-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="78" width="130" height="56" rx="8" /><text x="65" y="97">request</text><text x="65" y="119">:443</text></g>
    <g class="node node--call"><rect x="190" y="0" width="250" height="52" rx="8" /><text x="315" y="26">10 path /api/*</text></g>
    <g class="node node--call"><rect x="190" y="80" width="250" height="52" rx="8" /><text x="315" y="106">20 host admin + IP</text></g>
    <g class="node node--call"><rect x="190" y="160" width="250" height="52" rx="8" /><text x="315" y="186">default</text></g>
    <g class="node node--ok"><rect x="540" y="0" width="200" height="52" rx="8" /><text x="640" y="26">api targets</text></g>
    <g class="node node--ok"><rect x="540" y="80" width="200" height="52" rx="8" /><text x="640" y="106">admin targets</text></g>
    <g class="node node--ok"><rect x="540" y="160" width="200" height="52" rx="8" /><text x="640" y="186">web targets</text></g>
    <path class="edge" d="M130 96L190 30" marker-end="url(#a0806-arrow)" />
    <path class="edge" d="M440 26H540" marker-end="url(#a0806-arrow)" />
    <path class="edge" d="M440 106H540" marker-end="url(#a0806-arrow)" />
    <path class="edge" d="M440 186H540" marker-end="url(#a0806-arrow)" />
    <path class="edge" d="M315 52V80" marker-end="url(#a0806-arrow)" />
    <path class="edge" d="M315 132V160" marker-end="url(#a0806-arrow)" />
    <text class="edge-label" x="368" y="70">no match</text>
    <text class="edge-label" x="368" y="150">no match</text>
    <text class="edge-label" x="490" y="18">match</text>
  </svg>
  <figcaption>The first matching rule wins, so put the most specific rules at the lowest numbers; the default catches the rest</figcaption>
</figure>

Leave gaps in the numbers (10, 20, 30) so you can slip a rule in between later. A rule is a priority, one or more conditions, one or more actions, and optional transforms.

### Conditions

| Condition | Matches | Notes |
|---|---|---|
| `host-header` | the requested host name | not case sensitive, up to 128 characters; `*` is any run, `?` one character; `*.example.com` matches `test.example.com` but **not** `example.com` |
| `path-pattern` | the URL path, without the query string | **case sensitive**, up to 128 characters; `/img/*` |
| `http-header` | a header name and value | several allowed per rule |
| `http-request-method` | GET, POST, and so on | |
| `query-string` | a key and value pair | several allowed per rule |
| `source-ip` | the client address range (CIDR) | the address of the connection the ALB sees |

All conditions of a rule must match. Inside one condition up to three values are alternatives (any one matches). A rule has at most five condition values in total. Wildcard characters are limited as well, and regular expressions (for host, header and path) do not support lookaheads, lookbehinds or backreferences. Path rules are evaluated after the URL is normalized.

A path match **routes but does not rewrite**: `/img/*` sends `/img/a.jpg` to the target as `/img/a.jpg`. Either serve the app under that prefix, or add a URL rewrite transform to the rule.

### Actions

| Action | Does | Use it for |
|---|---|---|
| `forward` | sends to one target group, or to several with weights | normal routing, blue-green |
| `redirect` | answers `301` or `302` with a new protocol, host, port, path or query | HTTP to HTTPS, old host names |
| `fixed-response` | answers with a status (2xx, 4xx or 5xx), a content type and a body | a maintenance page, blocking a path with 403 |
| `authenticate-oidc`, `authenticate-cognito` | signs users in before routing (HTTPS listeners) | internal tools behind single sign-on |
| `jwt-validation` | checks a JWT access token | API protection at the edge |

A rule must have exactly one of `forward`, `redirect` or `fixed-response`, and it runs last. HTTP/2 and gRPC target groups accept only `forward`.

## Blue-green with weighted target groups

A `forward` action can name up to five target groups, each with a **weight from 0 to 999**. Requests are split by weight: 10 and 20 send a third and two thirds. Because this works per request, it is a sharper tool than the DNS weights of the previous modules: the new version can take 5% of requests the moment you save the rule, and 0 puts it back.

- If a target group is **empty or fully unhealthy**, the balancer does **not** move its share to the others. Watch the target group health while you shift.
- Sticky sessions are not guaranteed with weighted groups unless you turn on **target group stickiness** on the rule, which adds an `AWSALBTG` cookie.
- ECS blue-green and CodeDeploy do this shifting for you (Deploying section).

## The shop's listeners

```
aws elbv2 create-listener --load-balancer-arn $ALB_ARN --protocol HTTP --port 80 --default-actions 'Type=redirect,RedirectConfig={Protocol=HTTPS,Port=443,StatusCode=HTTP_301}'
aws elbv2 create-listener --load-balancer-arn $ALB_ARN --protocol HTTPS --port 443 --certificates CertificateArn=$CERT_ARN --ssl-policy ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09 --default-actions Type=forward,TargetGroupArn=$TG_WEB_ARN
aws elbv2 create-rule --listener-arn $LISTENER_ARN --priority 10 --conditions Field=path-pattern,Values='/api/*' --actions Type=forward,TargetGroupArn=$TG_API_ARN
aws elbv2 describe-rules --listener-arn $LISTENER_ARN --query "Rules[].[Priority,Conditions[0].Field,Actions[0].Type]" --output table
aws elbv2 set-rule-priorities --rule-priorities RuleArn=$RULE_ARN,Priority=15
```

A rule with two conditions, the admin host and the office range, is easier to read from a file:

```json
[
  { "Field": "host-header", "HostHeaderConfig": { "Values": ["admin.shop.example.com"] } },
  { "Field": "source-ip", "SourceIpConfig": { "Values": ["198.51.100.0/24"] } }
]
```

```
aws elbv2 create-rule --listener-arn $LISTENER_ARN --priority 20 --conditions file://admin-conditions.json --actions Type=forward,TargetGroupArn=$TG_ADMIN_ARN
```

A maintenance switch is one rule at priority 1 with no condition on the path and a fixed response (remove the rule to go live again):

```json
[
  {
    "Type": "fixed-response",
    "FixedResponseConfig": {
      "StatusCode": "503",
      "ContentType": "text/plain",
      "MessageBody": "The shop is down for maintenance. Back soon."
    }
  }
]
```

```
aws elbv2 create-rule --listener-arn $LISTENER_ARN --priority 1 --conditions Field=path-pattern,Values='/*' --actions file://maintenance-action.json
```

Weighted blue-green is a `modify-listener` (or `modify-rule`) with a forward action that lists both groups:

```json
[
  {
    "Type": "forward",
    "ForwardConfig": {
      "TargetGroups": [
        { "TargetGroupArn": "arn:aws:elasticloadbalancing:eu-central-1:123456789012:targetgroup/shop-blue/0123456789abcdef", "Weight": 95 },
        { "TargetGroupArn": "arn:aws:elasticloadbalancing:eu-central-1:123456789012:targetgroup/shop-green/0123456789abcdef", "Weight": 5 }
      ]
    }
  }
]
```

```
aws elbv2 modify-listener --listener-arn $LISTENER_ARN --default-actions file://blue-green.json
```

Quotas to remember (per Region, most can be raised): 50 listeners and 100 rules (not counting the default) per ALB, 5 target groups per action and 100 per ALB. Rules count when you design the layout: many small services behind one balancer is cheaper than one balancer each, until you hit the limit.

> **Note:** The default rule of an HTTPS listener is what unknown paths and wrong host names reach. If it forwards to your main app, scanners and typos hit your app. A default `fixed-response` of 404 or 421 is a stricter default, with real routes as explicit rules.

> **Key idea:** a listener evaluates its rules from the lowest priority up, the first full match picks one action, and the default rule catches the rest; use redirect for HTTP, host and path conditions for routing, and weighted forwards for per-request blue-green shifts.
