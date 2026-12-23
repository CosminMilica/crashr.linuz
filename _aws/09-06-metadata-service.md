---
title: "Metadata service"
order: 6
level: ec2
summary: "How IMDSv2 differs from v1, the four options that matter (tokens, hop limit, endpoint, tags), how launch, account and AMI settings combine, and the safe path to IMDSv2 only."
topics: ["IMDSv2", "hop limit", "HttpTokens", "metadata defaults"]
takeaways:
  - "IMDSv2 needs a `PUT` to `/latest/api/token` for a session token (1 second to 6 hours), then sends it as a header on every `GET`."
  - "The token reply has a hop limit of 1 by default, so it cannot leave the host; containers on a bridge network need 2."
  - "Precedence is launch settings, then account defaults per Region, then the AMI; each option is decided on its own."
  - "Roll out in order: measure `MetadataNoToken`, fix software, require v2 on instances, make it the default, then enforce it."
  - "An IAM or SCP condition on `ec2:MetadataHttpTokens` blocks any launch or change that would allow IMDSv1."
---

## What the service is for

Every instance can read facts about itself from a local web service at `169.254.169.254` (on Nitro instances also at `[fd00:ec2::254]`, if you enable that endpoint). It is not reachable from outside the instance. It returns the instance ID and type, the Availability Zone and Region, network settings, the user data, the instance's tags if you allow it, the Spot interruption notice, and the temporary credentials of the instance profile (the credential flow is in the Workload roles module of the IAM in practice section).

That last item is the reason the service is a security topic. Anything that can make an HTTP request from the instance can read the role's keys. The first version of the service, **IMDSv1**, answered any plain `GET`, which made server-side request forgery (an app tricked into fetching an attacker's URL) a way to steal credentials. **IMDSv2** closes the common routes.

## How IMDSv2 works

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 156" role="img" aria-label="IMDSv2 handshake between an application and the metadata service. Step 1: the application sends a PUT to the token path with a time-to-live header. The service replies with a token. Step 2: the application sends GET requests that carry the token in a header, and the service returns the data.">
    <defs><marker id="a0906-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="140" height="150" rx="8" /><text x="70" y="75">application</text></g>
    <g class="node node--call"><rect x="580" y="0" width="140" height="150" rx="8" /><text x="650" y="75">metadata</text></g>
    <path class="edge" d="M140 30H580" marker-end="url(#a0906-arrow)" />
    <text class="edge-label" x="360" y="20">1. PUT /latest/api/token  (TTL header)</text>
    <path class="edge" d="M580 76H140" marker-end="url(#a0906-arrow)" />
    <text class="edge-label" x="360" y="66">token (reply, hop limit 1)</text>
    <path class="edge" d="M140 122H580" marker-end="url(#a0906-arrow)" />
    <text class="edge-label" x="360" y="112">2. GET ... + token header</text>
  </svg>
  <figcaption>A session first, then requests that carry the token; a request without a valid token gets 401 when tokens are required</figcaption>
</figure>

The pieces, and why each blocks an attack:

- **A `PUT` first.** A forged link, an HTTP redirect or a simple URL-fetching feature issues `GET` requests and cannot make the `PUT` with a custom header.
- **The token is a header.** Requests with it are IMDSv2, requests without it are IMDSv1. A token works only on the instance that created it, lives from 1 second to 6 hours (`X-aws-ec2-metadata-token-ttl-seconds`), and you can keep one and reuse it.
- **A `PUT` that has an `X-Forwarded-For` header is refused**, so a reverse proxy in front of the app cannot be used to reach the service.
- **The reply has a hop limit.** The IP time-to-live of the token reply is 1 by default, so the reply dies at the first router and cannot cross a proxy or leave the host.

Use `/latest/` in paths, not a dated version: asking for a token on a versioned path is answered with 403.

## Options per instance

| Option | Values | Default | Set it when |
|---|---|---|---|
| Endpoint (`HttpEndpoint`) | `enabled`, `disabled` | enabled | rarely `disabled`: it also turns off user data and the injected SSH key |
| IPv6 endpoint (`HttpProtocolIpv6`) | `enabled`, `disabled` | disabled | IPv6-only subnets on Nitro instances |
| Tokens (`HttpTokens`) | `optional` (v1 and v2), `required` (v2 only) | `optional`, unless the account or AMI says otherwise | always `required` |
| Hop limit (`HttpPutResponseHopLimit`) | 1 to 64 | 1 | 2 when containers on the host must reach the service |
| Instance tags (`InstanceMetadataTags`) | `enabled`, `disabled` | disabled | scripts want their own tags without calling `DescribeTags` |

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 112" role="img" aria-label="Hop limit. The reply travels from the metadata service to a process on the host in one hop, which works with a hop limit of 1. To reach a container on the bridge network the reply needs a second hop, so it is dropped when the limit is 1 and delivered when the limit is 2.">
    <defs><marker id="a0906-hop" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="190" height="50" rx="8" /><text x="95" y="25">metadata service</text></g>
    <g class="node node--ok"><rect x="270" y="0" width="190" height="50" rx="8" /><text x="365" y="25">host process</text></g>
    <g class="node node--muted"><rect x="530" y="0" width="190" height="50" rx="8" /><text x="625" y="25">container</text></g>
    <path class="edge" d="M190 25H270" marker-end="url(#a0906-hop)" />
    <path class="edge" d="M460 25H530" marker-end="url(#a0906-hop)" />
    <text class="edge-label" x="230" y="16">hop 1</text>
    <text class="edge-label" x="495" y="16">hop 2</text>
    <text class="edge-label" x="230" y="80">works with limit 1</text>
    <text class="edge-label" x="540" y="80">needs limit 2</text>
  </svg>
  <figcaption>A container on a bridge network is one hop further away, so the token reply reaches it only if the limit is raised to 2</figcaption>
</figure>

The AWS SDKs ask for a token by default. If the reply never arrives in a container, some SDKs wait, retry and then fall back to IMDSv1, which makes every first call slow. Raising the hop limit to 2 fixes the delay but also lets any container on the host read the instance role's credentials. On ECS and EKS, give containers their own roles (task roles, Pod Identity; see the Containers section) and keep the host at hop limit 1 where you can.

## Where the settings come from

You can set these options in three places, and each option is resolved on its own, in this order:

| Order | Source | Notes |
|---|---|---|
| 1 | the launch call or launch template | wins over everything |
| 2 | **account defaults**, per Region | `modify-instance-metadata-defaults`; new launches only, existing instances are untouched |
| 3 | the **AMI** (`ImdsSupport: v2.0`) | affects only tokens and the hop limit; it implies tokens `required` and hop limit 2 |

If the account has no preference for the hop limit, it comes out as 2 for an AMI with `ImdsSupport: v2.0` and 1 otherwise. Amazon Linux 2023 AMIs are registered that way and have IMDSv1 off by default.

On top of the defaults, **enforcement** (`HttpTokensEnforced`) is a second switch, checked after the order above. When it is on, a launch that would end up with `optional` fails, and nobody can turn IMDSv1 back on for an instance that has it off. Instances that already allow v1 are left alone. A declarative policy in AWS Organizations sets the same defaults and enforcement for many accounts and Regions at once, and locks them against local change (see the Accounts & Organizations section).

```
aws ec2 modify-instance-metadata-defaults --region eu-central-1 --http-tokens required --http-put-response-hop-limit 1
aws ec2 modify-instance-metadata-defaults --region eu-central-1 --http-tokens required --http-tokens-enforced enabled
aws ec2 get-instance-metadata-defaults --region eu-central-1
aws ec2 modify-instance-metadata-options --instance-id i-0abc123def456789a --http-tokens required --http-endpoint enabled
aws ec2 modify-image-attribute --image-id ami-0abcdef1234567890 --imds-support Value=v2.0
```

`modify-instance-metadata-options` changes a running instance at once, with no restart. Setting `ImdsSupport` on an AMI cannot be undone, so use it only on images whose software already speaks IMDSv2. When you pass `--http-tokens` or the hop limit you must also pass `--http-endpoint enabled`. To list the instances that still accept IMDSv1:

```
aws ec2 describe-instances --filters Name=metadata-options.http-tokens,Values=optional Name=instance-state-name,Values=running --query "Reservations[].Instances[].[InstanceId,Tags[?Key=='Name']|[0].Value]" --output text
```

## Moving a fleet to IMDSv2 only

Switching `required` on blindly breaks any program that still uses v1: old SDK versions, agents, scripts with a bare `curl`. The safe order:

| Step | Do | Measure with |
|---|---|---|
| 1. Find | list instances with tokens `optional` and see who calls v1 | metric `ImdsV1Enabled` (config, 1 means v1 allowed), `MetadataNoToken` (calls made with v1) |
| 2. Fix | update the AWS CLI, SDKs and agents; replace bare `curl` calls | `MetadataNoToken` falls to zero |
| 3. Require on instances | `modify-instance-metadata-options`, new launches in templates | `MetadataNoTokenRejected` shows what you broke (v1 calls refused) |
| 4. Default | account default `required` per Region, or a declarative policy | `get-instance-metadata-defaults` |
| 5. Enforce | turn on enforcement | launches that ask for `optional` now fail |

The minimum SDK versions that support IMDSv2 are old (for example AWS CLI v1 1.16.289), so a current runtime already works; the stragglers are agents and home-made scripts. A bare `curl http://169.254.169.254/latest/meta-data/instance-id` that works today returns `401` once tokens are required.

## Guardrails in IAM

Three condition keys let a policy (or a service control policy) control the options: `ec2:MetadataHttpTokens`, `ec2:MetadataHttpPutResponseHopLimit` and `ec2:MetadataHttpEndpoint`. A fourth, `ec2:RoleDelivery`, says which version delivered the role credentials that signed a request.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "LaunchOnlyWithImdsV2",
      "Effect": "Deny",
      "Action": "ec2:RunInstances",
      "Resource": "arn:aws:ec2:*:*:instance/*",
      "Condition": { "StringNotEquals": { "ec2:MetadataHttpTokens": "required" } }
    },
    {
      "Sid": "NoReturnToImdsV1",
      "Effect": "Deny",
      "Action": "ec2:ModifyInstanceMetadataOptions",
      "Resource": "arn:aws:ec2:*:*:instance/*",
      "Condition": {
        "StringNotEquals": { "ec2:Attribute/HttpTokens": "required" },
        "Null": { "ec2:Attribute/HttpTokens": "false" }
      }
    },
    {
      "Sid": "HopLimitAtMostTwo",
      "Effect": "Deny",
      "Action": "ec2:RunInstances",
      "Resource": "arn:aws:ec2:*:*:instance/*",
      "Condition": { "NumericGreaterThan": { "ec2:MetadataHttpPutResponseHopLimit": "2" } }
    }
  ]
}
```

Attach it as an SCP and no account in the OU can start an instance that allows v1 or open the hop limit wide. The `RoleDelivery` condition is the belt for the braces: a policy that denies every action when `ec2:RoleDelivery` is below `2.0` makes credentials fetched through IMDSv1 useless, even on an instance you forgot to fix.

> **Note:** Auto Scaling groups that still use launch configurations are checked only when the group is created or updated, and `$Latest` or `$Default` launch template versions are not re-checked per launch. Use launch templates with an explicit version, and put the metadata options in them.

> **Key idea:** require IMDSv2 everywhere (token required, hop limit 1 unless containers truly need 2), roll it out by watching `MetadataNoToken` fall to zero, and then lock it in with account defaults, enforcement and an SCP so nobody can launch around it.
