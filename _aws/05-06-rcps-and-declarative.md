---
title: "RCPs & declarative"
order: 6
level: organizations
summary: "Resource control policies guard what can be done to your resources, declarative policies fix a service's own settings; how they differ from SCPs and when to use each."
topics: ["RCP", "declarative policy", "data perimeter", "IMDSv2"]
takeaways:
  - "SCPs cap your principals; RCPs cap who may act on your resources, including identities from other organizations."
  - "An RCP statement must be a `Deny` with `\"Principal\": \"*\"` and an `Action` that names a service."
  - "RCPs apply to a list of services (S3, SQS, KMS, Secrets Manager, STS and more) and not to the management account."
  - "A declarative policy sets a service's configuration in its control plane, so new APIs cannot bypass it."
  - "A wide org-only RCP also denies anonymous and outside-vendor access, so test it on one account first."
---

## Three kinds of organization guardrails

An SCP looks at **who is calling**. That is not enough on its own: your bucket can still be opened to a foreign account by a bucket policy, and an SCP never sees that caller. So Organizations has more policy types.

| | SCP | RCP | Declarative policy |
|---|---|---|---|
| **Controls** | what your principals can do | what can be done to your resources, by anyone | the configuration of a service |
| **Looks at** | the caller's account | the resource owner's account | the service itself |
| **How** | caps API permissions of IAM users and roles | caps API permissions on resources | sets the wanted state in the service's control plane, without API actions |
| **Applies to outsiders?** | no, only your own principals | yes, any principal that touches your resources | n/a |
| **Applies to service-linked roles?** | no | no | yes |
| **Management account** | exempt | exempt (its resources) | covered when attached to the root |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 156" role="img" aria-label="A request path. A role in shop-dev sends a request through an SCP check on the caller's account to an AWS service API, then through an RCP check on the resource's account to a bucket in shop-prod. Below the service, a declarative policy sets the service's own configuration in its control plane and feeds up into the service.">
    <defs><marker id="a0506-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="190" height="70" rx="8" /><text x="96" y="24">caller</text><text x="96" y="50">role in shop-dev</text></g>
    <g class="node node--muted"><rect x="287" y="1" width="190" height="70" rx="8" /><text x="382" y="24">request</text><text x="382" y="50">S3, SQS, KMS...</text></g>
    <g class="node node--ok"><rect x="541" y="1" width="220" height="70" rx="8" /><text x="651" y="24">resource</text><text x="651" y="50">bucket in shop-prod</text></g>
    <path class="edge" d="M191 36H287" marker-end="url(#a0506-head)" />
    <path class="edge" d="M477 36H541" marker-end="url(#a0506-head)" />
    <text class="edge-label" x="239" y="26">SCP</text>
    <text class="edge-label" x="509" y="26">RCP</text>
    <path class="edge" d="M382 108V73" marker-end="url(#a0506-head)" />
    <text class="edge-label" x="470" y="94">service setting</text>
    <g class="node node--call"><rect x="111" y="108" width="540" height="40" rx="8" /><text x="381" y="128">declarative policy: the service's own configuration</text></g>
  </svg>
  <figcaption>SCPs act on the caller, RCPs on the resource, and declarative policies on the service's setup</figcaption>
</figure>

## Resource control policies

An RCP is the resource-side counterpart of an SCP. It sets the **maximum permissions available on resources** in member accounts. Like an SCP, it never grants access: identity and resource policies must still allow the call.

| Rule | Detail |
|---|---|
| **Availability** | organizations with all features enabled |
| **Default** | `RCPFullAWSAccess` is attached to the root, every OU and every account when you turn RCPs on, and cannot be detached; it allows everything, so nothing changes until you add a deny |
| **Your statements** | `Effect` must be `Deny` |
| **`Principal`** | required, and the only value allowed is `"*"`; narrow it with conditions |
| **`Action`** | must name a service (`s3:*`, `sqs:Send*`); a bare `"*"` is not allowed |
| **Unsupported** | `NotPrincipal` and `NotAction` |
| **Size and count** | 5,120 characters per RCP, at most 5 attached to a target (the managed policy counts as one), 2,000 per organization |
| **Not covered** | resources in the management account, service-linked roles, AWS managed KMS keys, and the `kms:RetireGrant` permission |

RCPs work for a fixed list of services. It includes S3, SQS, SNS, KMS, Secrets Manager, STS, ECR, DynamoDB, CloudWatch Logs, EFS, EBS, CloudTrail data, Backup, Cognito and OpenSearch Serverless, and it grows over time. For a service that is not in the list, an RCP simply has no effect.

The best-known use is a **data perimeter**: only identities of your own organization may touch your resources, with exceptions for AWS services acting on your behalf.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlyMyOrganization",
      "Effect": "Deny",
      "Principal": "*",
      "Action": ["s3:*", "sqs:*", "secretsmanager:*", "kms:*"],
      "Resource": "*",
      "Condition": {
        "StringNotEqualsIfExists": {
          "aws:PrincipalOrgID": "o-a1b2c3d4e5"
        },
        "BoolIfExists": {
          "aws:PrincipalIsAWSService": "false"
        }
      }
    }
  ]
}
```

Both conditions must hold for the deny to fire: the caller is not in organization `o-a1b2c3d4e5` **and** is not an AWS service. A teammate in another organization, a stolen key from an outside account and a mistaken bucket policy for a foreign account all stop working at once, even though the resource policy says allow.

The side effects are the point, and the pitfall:

- **anonymous** requests have no organization ID, so a public bucket stops being public;
- **vendors** and partners that read your resources from their own accounts are denied unless you exempt their account IDs in the condition;
- OIDC federation for CI uses `sts:AssumeRoleWithWebIdentity` from a principal outside your organization, so an STS rule of this shape would break it; keep `sts` out of the action list or exempt it deliberately.

A second, simple RCP forces encrypted transport on your queues and buckets:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "RequireTls",
      "Effect": "Deny",
      "Principal": "*",
      "Action": ["s3:*", "sqs:*"],
      "Resource": "*",
      "Condition": {
        "BoolIfExists": {
          "aws:SecureTransport": "false"
        }
      }
    }
  ]
}
```

Roll RCPs out like SCPs but more carefully: they can cut off callers you do not control. Start on one test account, move up through OUs, read CloudTrail for `AccessDenied`, and use IAM Access Analyzer's external access findings to see who reaches your resources today. A denied call says "explicit deny in a resource control policy" and carries the policy ARN.

```
aws organizations enable-policy-type --root-id r-ab12 --policy-type RESOURCE_CONTROL_POLICY
aws organizations create-policy --name org-only --description "Only organization principals" --type RESOURCE_CONTROL_POLICY --content file://org-only.json
aws organizations attach-policy --policy-id p-examplepolicyid222 --target-id ou-ab12-33333333
```

## Declarative policies

Where SCPs and RCPs filter API calls, a **declarative policy** states the configuration you want and the service keeps it that way, even for APIs added later. The enforcement lives in the service's control plane, so it also covers service-linked roles, and a detached policy puts the setting back to what it was.

EC2 policies (which also cover VPC and EBS) are the practical ones. The supported attributes include:

| Attribute | What you can force |
|---|---|
| **Instance metadata defaults** | IMDSv2 required for new launches, the hop limit, whether the endpoint and instance tags are available |
| **Image block public access** | AMIs cannot be shared publicly |
| **Snapshot block public access** | EBS snapshots cannot be shared publicly |
| **Allowed images settings** | instances launch only from approved AMI providers, names and age |
| **Serial console access** | the EC2 serial console on or off |
| **VPC block public access** | no internet traffic through internet gateways, or only egress |
| **VPC encryption controls** | monitor or enforce encryption in transit inside and between VPCs |

Other declarative types handle backup plans, tags, chat applications, AI service opt-out, and the central setup of services such as GuardDuty, Inspector and Security Hub. An S3 policy type also exists. The syntax is shared: JSON with inheritance operators.

```json
{
  "ec2_attributes": {
    "instance_metadata_defaults": {
      "http_tokens": { "@@assign": "required" },
      "http_tokens_enforced": { "@@assign": "enabled" },
      "http_put_response_hop_limit": { "@@assign": "2" }
    },
    "snapshot_block_public_access": {
      "state": { "@@assign": "block_all_sharing" }
    }
  }
}
```

That policy makes IMDSv2 mandatory for new instances and blocks public sharing of snapshots. Before you set IMDSv2 to `required`, make sure nothing still calls IMDSv1, and keep the hop limit at 2 or more so containers can reach metadata.

| Operator | Meaning for inheritance |
|---|---|
| `@@assign` | replaces the inherited value (for lists, the whole list) |
| `@@append` | adds values to an inherited list |
| `@@remove` | removes values from an inherited list |
| `@@operators_allowed_for_child_policies` | in a parent, limits which operators children may use; `["@@none"]` locks the value in |

An account's **effective policy** is the merge of everything above it plus its own. You can read it, and, for EC2, generate an **account status report** that shows which accounts differ per attribute, which is the check to run before you attach the policy.

```
aws organizations create-policy --name ec2-baseline --description "IMDSv2 and no public snapshots" --type DECLARATIVE_POLICY_EC2 --content file://ec2-baseline.json
aws organizations describe-effective-policy --policy-type DECLARATIVE_POLICY_EC2 --target-id 123456789012
```

An EC2 policy can carry a custom `exception_message`, shown when a call fails because of it, which is a good place for a link to the internal wiki page that explains the rule.

> **Key idea:** Use SCPs for what your principals may do, RCPs for who may touch your resources (an org-only perimeter is the classic one), and declarative policies for settings such as IMDSv2 that must hold whatever API is used.
