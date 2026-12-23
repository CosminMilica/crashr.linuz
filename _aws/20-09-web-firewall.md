---
title: "Web firewall"
order: 9
level: security-services
summary: "AWS WAF: web ACLs and rules on CloudFront, ALB and API Gateway, managed rule groups, rate-based rules, the Count-first rollout, forwarded IPs, body limits and logging."
topics: ["AWS WAF", "web ACL", "managed rules", "rate limiting"]
takeaways:
  - "A web ACL holds rules checked in priority order, and the first Allow or Block ends the check; the default action decides the rest."
  - "Create the web ACL in the same Region as a regional resource; for CloudFront the scope is CLOUDFRONT and the Region is us-east-1."
  - "Start every new rule in Count, read the logs and sampled requests, fix false positives, and only then switch to Block."
  - "A rate-based rule counts requests per key, by default the client IP, so behind a proxy you must aggregate on the forwarded IP."
  - "WAF inspects only the first part of a body, 8 KB on ALB by default, so it is not a replacement for validating input in the application."
---

## Where WAF sits

**AWS WAF** inspects HTTP and HTTPS requests before your application sees them. It does not look at other protocols and it does not scan your code. You attach a **web ACL** (access control list; the newer console calls it a *protection pack*) to a resource that terminates web traffic:

- a CloudFront distribution,
- an Application Load Balancer,
- an API Gateway REST API,
- AppSync, a Cognito user pool, App Runner, and some others.

The **scope** is part of the web ACL. A `REGIONAL` web ACL lives in the Region of the resource it protects. A `CLOUDFRONT` web ACL must be created in **us-east-1**, whatever your distribution's origins are. A web ACL is not shared across Regions; use a template (see the Terraform and CloudFormation sections) to create the same one in each.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="A request from a client goes to the web ACL in front of CloudFront or an ALB. The web ACL checks rules by priority: a rate-based rule, then managed rule groups. A blocked request gets a 403 response. An allowed request goes on to the application. Every decision can be logged.">
    <defs><marker id="a2009-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="66" width="130" height="48" rx="8" /><text x="65" y="90">client</text></g>
    <g class="node node--call"><rect x="190" y="0" width="300" height="212" rx="8" /><text x="340" y="26">web ACL</text></g>
    <g class="node node--proc"><rect x="216" y="48" width="248" height="40" rx="8" /><text x="340" y="68">1 rate-based rule</text></g>
    <g class="node node--proc"><rect x="216" y="100" width="248" height="40" rx="8" /><text x="340" y="120">2 managed rule groups</text></g>
    <g class="node node--proc"><rect x="216" y="152" width="248" height="40" rx="8" /><text x="340" y="172">default action</text></g>
    <g class="node node--ok"><rect x="560" y="30" width="184" height="48" rx="8" /><text x="652" y="54">application</text></g>
    <g class="node node--muted"><rect x="560" y="134" width="184" height="48" rx="8" /><text x="652" y="158">403 response</text></g>
    <path class="edge" d="M130 90H190" marker-end="url(#a2009-arrow)" />
    <path class="edge" d="M490 54L560 54" marker-end="url(#a2009-arrow)" />
    <path class="edge" d="M490 158L560 158" marker-end="url(#a2009-arrow)" />
    <text class="edge-label" x="525" y="42">allow</text>
    <text class="edge-label" x="525" y="146">block</text>
  </svg>
  <figcaption>The first rule with a terminating action decides; a request that matches nothing gets the default action</figcaption>
</figure>

## Rules and actions

A web ACL is an ordered list. Each rule has a **priority** (lowest number first), a **statement** (what it matches) and an **action**. Evaluation stops at the first rule with a terminating action.

| Action | Effect |
|---|---|
| Allow | accept the request; stop checking |
| Block | reject (403 by default, and you can give a custom response); stop checking |
| **Count** | only counts, and adds an optional label or header; checking goes on |
| CAPTCHA, Challenge | make the client solve a puzzle or run a script, and then carry a token; paid extras |

The **default action** (Allow or Block) applies to what no rule decided. For a public site it is Allow, and you block the bad. For an internal API with a known set of callers it can be Block, with rules that allow the good.

Statements come in four kinds. A **match** statement looks at one part of the request (URI path, header, query string, body, source IP or country, size, or an SQL injection or cross-site scripting pattern). A **logical** statement combines others (AND, OR, NOT). A **rate-based** statement counts. A **rule group** statement refers to a bundle of rules that someone else maintains, or you.

Capacity is measured in **web ACL capacity units** (WCU). Every statement costs some, and a web ACL can hold up to 5,000. Managed groups tell you their size before you add them.

## Managed rule groups

Writing your own SQL injection signatures is a bad use of a week. **AWS managed rule groups** are bundles that AWS keeps up to date. Some are free to add and some are paid.

| Group | Covers | WCU |
|---|---|---|
| `AWSManagedRulesCommonRuleSet` | the broad baseline: common vulnerabilities from the OWASP list | 700 |
| `AWSManagedRulesKnownBadInputsRuleSet` | requests known to exploit specific bugs | 200 |
| `AWSManagedRulesSQLiRuleSet` | SQL injection | 200 |
| `AWSManagedRulesAmazonIpReputationList` | addresses that AWS threat intelligence marks as bad | 25 |
| `AWSManagedRulesAnonymousIpList` | VPNs, proxies, hosting providers | 50 |
| `AWSManagedRulesAdminProtectionRuleSet` | exposed administration pages | 100 |
| OS and language groups (Linux, Unix, Windows, PHP, WordPress) | patterns for that stack; add only if you run it | 100 to 200 |

Paid groups cover bots, account takeover and fake account creation. Start with the first four rows.

Two things that bite:

- A group has a **default version** that AWS updates, and optionally fixed versions you can pin. With the default version you get new protection without doing anything, and also a changed behavior without warning. Subscribe to the rule group's notification topic and watch the update announcements.
- A group is a bundle of many rules. For a rule that blocks something legitimate (for example a body size rule against an upload endpoint), do not remove the group. Put **that one rule** in Count with a rule action override, and add your own narrow rule to cover what it was for.

## Roll out in Count mode

A rule you have not tested will block someone real. The method is always the same.

1. Add the rule or group with its action set to **Count** (for a group, an override action of Count).
2. Run real traffic for days, including your busiest period.
3. Read the **sampled requests** and the logs: which requests matched, which rule, and are they bad?
4. Fix the false positives: a scope-down, an exclusion for a path, a Count override for one rule.
5. Switch to Block. Watch the 403 rate for a day.

The rule list below does this for the baseline group and adds a login rate limit. A rule group uses `OverrideAction`, a normal rule uses `Action`.

```json
[
  {
    "Name": "login-rate-limit",
    "Priority": 0,
    "Statement": {
      "RateBasedStatement": {
        "Limit": 100,
        "EvaluationWindowSec": 300,
        "AggregateKeyType": "IP",
        "ScopeDownStatement": {
          "RegexMatchStatement": {
            "RegexString": "^/login",
            "FieldToMatch": { "UriPath": {} },
            "TextTransformations": [{ "Priority": 0, "Type": "NONE" }]
          }
        }
      }
    },
    "Action": { "Count": {} },
    "VisibilityConfig": {
      "SampledRequestsEnabled": true,
      "CloudWatchMetricsEnabled": true,
      "MetricName": "login-rate-limit"
    }
  },
  {
    "Name": "aws-common",
    "Priority": 10,
    "Statement": {
      "ManagedRuleGroupStatement": { "VendorName": "AWS", "Name": "AWSManagedRulesCommonRuleSet" }
    },
    "OverrideAction": { "Count": {} },
    "VisibilityConfig": {
      "SampledRequestsEnabled": true,
      "CloudWatchMetricsEnabled": true,
      "MetricName": "aws-common"
    }
  }
]
```

```
aws wafv2 list-available-managed-rule-groups --scope REGIONAL
aws wafv2 create-web-acl --name shop-web --scope REGIONAL \
  --default-action Allow={} \
  --rules file://rules.json \
  --visibility-config SampledRequestsEnabled=true,CloudWatchMetricsEnabled=true,MetricName=shop-web
aws wafv2 associate-web-acl \
  --web-acl-arn arn:aws:wafv2:eu-central-1:123456789012:regional/webacl/shop-web/1234abcd-12ab-34cd-56ef-1234567890ab \
  --resource-arn arn:aws:elasticloadbalancing:eu-central-1:123456789012:loadbalancer/app/shop/1234567890abcdef
```

The second rule is later changed from `{"Count": {}}` to `{"None": {}}`, which means "use the actions the rules in the group have" (mostly Block). The first rule changes `Action` to `{"Block": {}}`. Update with `update-web-acl`, which needs the current lock token from `get-web-acl`.

For a CloudFront distribution, create the web ACL with `--scope CLOUDFRONT --region us-east-1` and attach it in the distribution configuration (a web ACL id in the distribution, not `associate-web-acl`).

## Rate-based rules

A **rate-based rule** counts requests per **key** in a sliding window and acts on keys above the limit. It stops credential stuffing, scrapers and a client in a loop.

| Setting | Notes |
|---|---|
| Limit | the smallest is 10 requests per window |
| Window | 60, 120, 300 (default) or 600 seconds |
| Key | the source IP (default), the **forwarded IP** from a header, an ASN, your own keys (a header, a cookie, a query argument), or a constant for all requests |
| Scope-down | restrict counting to some requests, such as `/login` |
| Action | anything except Allow; Block, CAPTCHA, Challenge or Count |

Counting is approximate, and the count restarts when you change the rule. A limit that is too tight blocks an office with one shared address; a limit that is too loose does nothing. Begin in Count, see the real numbers, then set the limit above the busiest legitimate client.

> **Warning:** The default key is the address of the connection that reaches WAF. Attach the web ACL to CloudFront or to the ALB that clients connect to, and it sees the real client. If another proxy or CDN sits in front, every request seems to come from it, so aggregate on the **forwarded IP** (`X-Forwarded-For`) and choose a fallback behavior for requests with a missing or malformed header.

## Limits to know

WAF reads only the first part of a request body: by default 8 KB for an ALB and 16 KB for CloudFront and API Gateway, with a configurable maximum of 64 KB on some. You choose what happens to an oversized body: pass it on, or match it, or treat it as a match for blocking. Attackers know the limit. WAF is a layer, and the application must still validate its input (the Security Engineering course covers input handling).

## Logs

WAF logs every request that it evaluated, with the rule that ended it (`terminatingRule`), any rules that counted (`nonTerminatingMatchingRules`) and labels. Log to a CloudWatch Logs group, an S3 bucket or a Firehose stream. The name must start with `aws-waf-logs-`, and the destination must be in the same Region and account as the web ACL.

```
aws logs create-log-group --log-group-name aws-waf-logs-shop
aws wafv2 put-logging-configuration --logging-configuration \
  ResourceArn=arn:aws:wafv2:eu-central-1:123456789012:regional/webacl/shop-web/1234abcd-12ab-34cd-56ef-1234567890ab,LogDestinationConfigs=arn:aws:logs:eu-central-1:123456789012:log-group:aws-waf-logs-shop
aws wafv2 get-sampled-requests --scope REGIONAL \
  --web-acl-arn arn:aws:wafv2:eu-central-1:123456789012:regional/webacl/shop-web/1234abcd-12ab-34cd-56ef-1234567890ab \
  --rule-metric-name aws-common \
  --time-window StartTime=2026-12-23T08:00:00Z,EndTime=2026-12-23T09:00:00Z \
  --max-items 20
```

Logs can hold secrets, such as authorization headers. Redact those fields in the logging configuration and keep the logs under the same retention rules as other security logs. WAF also publishes metrics per rule to CloudWatch; alarm on a sudden rise of blocked or counted requests.

## Operating it

- Keep the web ACL in code, and review a rule change as any other change.
- Treat Block as a decision with an owner. Someone must check 403 complaints and the log for false positives each week.
- WAF is one layer. It buys time against known patterns and floods of requests, and it does not fix a vulnerable application. The vulnerable-package findings of the previous module still need a fix, and a WAF rule can be a short bridge while the fix is built.

> **Key idea:** Attach a web ACL in the right scope, add managed groups and a rate-based rule in Count mode, read the logs, tune the false positives away, and only then Block.
