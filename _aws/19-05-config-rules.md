---
title: "Config rules"
order: 5
level: audit-and-cost
summary: "AWS Config rules that judge resources as compliant or not, the rules worth enabling first, remediation with Systems Manager Automation, and conformance packs and organization rules for many accounts."
topics: ["Config rules", "remediation", "conformance pack", "REQUIRED_TAGS"]
takeaways:
  - "A Config rule reports after the fact and never blocks a change; prevention is an SCP, a policy or a pipeline check."
  - "Managed rules are named by an identifier such as `REQUIRED_TAGS`; scope them to resource types to limit evaluations and bills."
  - "Remediation runs a Systems Manager Automation document, manually or automatically, with a role you provide and a cap on retries."
  - "Auto remediation can fire on a resource that is already fixed, because it works from the last compliance snapshot."
  - "Conformance packs bundle rules and remediations in one YAML; organization packs deploy to all accounts by API or CLI."
---

## Rules judge, they do not stop

A **Config rule** is a compliance check on the configuration of a recorded resource. Config evaluates the resource and stores one of four results.

| Result | Meaning |
|---|---|
| `COMPLIANT` | the resource passes |
| `NON_COMPLIANT` | the resource fails |
| `NOT_APPLICABLE` | the rule does not concern this resource (an ALB-only rule seeing a Network Load Balancer) |
| `ERROR` | a rule parameter is invalid or malformed |

The evaluation happens after the change exists. So Config belongs to the **detect** half of your controls, and you still need the **prevent** half.

| Control | Acts | Effect |
|---|---|---|
| IAM policy, SCP, tag policy enforcement | at the API call | denies the request (the Accounts & Organizations section) |
| CI check on the template (for example CloudFormation Guard or Hooks) | before deploy | fails the pipeline |
| Config rule in **proactive** mode | before deploy, when a pipeline asks | answers compliant or not, enforces nothing |
| Config rule in **detective** mode | after the change | flags it, and can start a remediation |

Proactive mode lets a pipeline send the properties it is about to deploy and receive a verdict. It covers only a short list of resource types and managed rules, and it neither blocks nor remediates; check the list of managed rules by evaluation mode before you plan around it.

## Rule types and triggers

| Type | Written by | Good for |
|---|---|---|
| **Managed rule** | AWS, chosen by an identifier such as `S3_BUCKET_PUBLIC_READ_PROHIBITED` | most checks: start here |
| **Custom policy rule** | you, in **Guard**, a policy-as-code language | a check with no managed rule, no code to host |
| **Custom Lambda rule** | you, as a Lambda function | logic that needs API calls or other data |
| **Service-linked rule** | another AWS service (Control Tower, Security Hub) | you cannot edit them or attach remediation to them |

A rule has a **trigger**, which decides when it runs:

| Trigger | Runs | Notes |
|---|---|---|
| Configuration change | when a resource in scope changes | scope by resource type, a type plus ID, or a tag key and value |
| Periodic | every 1, 3, 6, 12 or 24 hours | for account-level checks (a trail exists, root MFA) |
| Both | on change and on schedule | some managed rules |

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 168" role="img" aria-label="A resource changes and the recorder writes a configuration item. The rule evaluates it as compliant or noncompliant. A noncompliant result raises a compliance change notification on EventBridge and SNS, and optionally starts a remediation, which runs a Systems Manager Automation document, either after manual approval or automatically.">
    <defs><marker id="a1905-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="52" width="140" height="50" rx="6" /><text x="71" y="72">resource</text><text x="71" y="92">changes</text></g>
    <path class="edge" d="M141 77H181" marker-end="url(#a1905-head)" />
    <g class="node node--call"><rect x="181" y="52" width="140" height="50" rx="6" /><text x="251" y="72">config item</text><text x="251" y="92">recorded</text></g>
    <path class="edge" d="M321 77H361" marker-end="url(#a1905-head)" />
    <g class="node node--call"><rect x="361" y="52" width="140" height="50" rx="6" /><text x="431" y="72">rule</text><text x="431" y="92">evaluates</text></g>
    <path class="edge" d="M501 66L541 36" marker-end="url(#a1905-head)" />
    <path class="edge" d="M501 88L541 124" marker-end="url(#a1905-head)" />
    <g class="node node--ok"><rect x="541" y="1" width="218" height="50" rx="6" /><text x="650" y="21">NON_COMPLIANT</text><text x="650" y="41">notify: EventBridge, SNS</text></g>
    <g class="node node--proc"><rect x="541" y="103" width="218" height="60" rx="6" /><text x="650" y="125">remediation</text><text x="650" y="147">SSM Automation</text></g>
    <text class="edge-label" x="470" y="40">fails</text>
    <text class="edge-label" x="452" y="130">optional</text>
  </svg>
  <figcaption>A rule turns a recorded change into a verdict, which can notify people and start an automation</figcaption>
</figure>

## Adding rules

A rule is a JSON object. This one asks that EC2 instances and volumes carry the shop's cost tags ([Cost tags]({{ site.baseurl }}{% link _aws/19-06-cost-tags.md %}) explains why):

```json
{
  "ConfigRuleName": "shop-required-tags",
  "Description": "EC2 instances and volumes must carry CostCenter and Environment.",
  "Scope": { "ComplianceResourceTypes": ["AWS::EC2::Instance", "AWS::EC2::Volume"] },
  "Source": { "Owner": "AWS", "SourceIdentifier": "REQUIRED_TAGS" },
  "InputParameters": "{\"tag1Key\":\"CostCenter\",\"tag2Key\":\"Environment\"}"
}
```

```
aws configservice put-config-rule --config-rule file://shop-required-tags.json
aws configservice describe-compliance-by-config-rule --compliance-types NON_COMPLIANT
aws configservice get-compliance-details-by-config-rule --config-rule-name shop-required-tags --compliance-types NON_COMPLIANT
aws configservice get-compliance-summary-by-resource-type
```

The default parameter values you see in the console are filled in by the console only: from the CLI or an SDK, pass every parameter yourself. A rule can only judge **recorded** resource types, so a rule for `AWS::CloudTrail::Trail` does nothing if the recorder skips that type. Always give a custom Lambda rule a scope: without one it runs for every resource in the account.

Rules the shop turns on first:

| Rule | Identifier | Trigger | Flags |
|---|---|---|---|
| `s3-bucket-public-read-prohibited` | `S3_BUCKET_PUBLIC_READ_PROHIBITED` | change and periodic | a bucket that allows public read |
| `encrypted-volumes` | `ENCRYPTED_VOLUMES` | change | an unencrypted EBS volume |
| `restricted-ssh` | `INCOMING_SSH_DISABLED` | change and periodic | a security group open to SSH from anywhere |
| `rds-instance-public-access-check` | `RDS_INSTANCE_PUBLIC_ACCESS_CHECK` | change | a publicly reachable DB instance |
| `root-account-mfa-enabled` | `ROOT_ACCOUNT_MFA_ENABLED` | periodic | root user without MFA |
| `multi-region-cloudtrail-enabled` | `MULTI_REGION_CLOUD_TRAIL_ENABLED` | periodic | no multi-Region trail |
| `cloud-trail-log-file-validation-enabled` | `CLOUD_TRAIL_LOG_FILE_VALIDATION_ENABLED` | periodic | a trail with validation off |
| `required-tags` | `REQUIRED_TAGS` | change | missing tag keys or values (up to six tags per rule) |
| `ec2-volume-inuse-check` | `EC2_VOLUME_INUSE_CHECK` | change | a volume attached to nothing: money |
| `eip-attached` | `EIP_ATTACHED` | change | an Elastic IP in use by nothing: money |

The last two turn the cost traps of the last module into alarms. Results of `eip-attached` can take up to six hours to appear.

> **Note:** `required-tags` only judges tags that Config recorded. Some resource types do not return tags in their `Describe` call, so Config cannot see them. Test the rule on one resource of each type you care about, and remember that the rule detects missing tags but does not stop you from creating the resource.

## Remediation

A **remediation** attaches an action to a rule. The action is an **AWS Systems Manager Automation document**: a runbook that takes parameters and calls AWS APIs. Config ships with a list of managed automation documents, and you can write your own.

| Mode | How it runs | Use it for |
|---|---|---|
| **Manual** | a person (or a script) starts it for the noncompliant resources with `start-remediation-execution` | anything destructive, or fixes that need judgment |
| **Automatic** | Config starts it when a resource turns noncompliant, with `MaximumAutomaticAttempts` tries in `RetryAttemptSeconds` | safe, idempotent fixes: re-enable encryption, close a public setting |

```json
[
  {
    "ConfigRuleName": "shop-required-tags",
    "TargetType": "SSM_DOCUMENT",
    "TargetId": "ShopNotifyOwner",
    "Parameters": {
      "AutomationAssumeRole": { "StaticValue": { "Values": ["arn:aws:iam::123456789012:role/shop-config-remediation"] } },
      "ResourceId": { "ResourceValue": { "Value": "RESOURCE_ID" } }
    },
    "Automatic": false
  }
]
```

```
aws configservice put-remediation-configurations --remediation-configurations file://shop-remediation.json
aws configservice start-remediation-execution --config-rule-name shop-required-tags --resource-keys resourceType=AWS::EC2::Instance,resourceId=i-0abc123def456789a
aws configservice describe-remediation-execution-status --config-rule-name shop-required-tags
```

`ShopNotifyOwner` is a custom Automation document the shop writes. The role named in `AutomationAssumeRole` is the identity the fix runs as; give it only the actions the document needs, with the least-privilege habits from the IAM section. `RESOURCE_ID` in `ResourceValue` is replaced at run time with the ID of the noncompliant resource.

What to know before turning on automatic mode:

- Config works from the last **compliance snapshot**, so it can start a remediation for a resource that is already compliant again. The document must be safe to run twice.
- A fix that fails is retried, and every run of an Automation document is billed. The retry limits end the loop by marking the resource as a remediation exception.
- You can attach remediation only to rules you own, not to service-linked rules, organization rules or rules deployed by a conformance pack or Security Hub.
- Changing a document in a way that breaks its parameters means calling `put-remediation-configurations` again.
- A remediation that changes something Terraform or CloudFormation owns creates drift. Automate fixes for the settings that nobody should have set by hand, and fix the code for the rest.

## Many rules, many accounts

A **conformance pack** is a set of rules and remediations deployed as one unit, either an AWS managed pack or your own YAML template in the shape of a CloudFormation template:

```yaml
Resources:
  ShopRequiredTags:
    Type: AWS::Config::ConfigRule
    Properties:
      ConfigRuleName: shop-required-tags
      InputParameters:
        tag1Key: CostCenter
        tag2Key: Environment
      Scope:
        ComplianceResourceTypes:
          - AWS::EC2::Instance
          - AWS::EC2::Volume
      Source:
        Owner: AWS
        SourceIdentifier: REQUIRED_TAGS
  ShopEncryptedVolumes:
    Type: AWS::Config::ConfigRule
    Properties:
      ConfigRuleName: shop-encrypted-volumes
      Source:
        Owner: AWS
        SourceIdentifier: ENCRYPTED_VOLUMES
  ShopEipAttached:
    Type: AWS::Config::ConfigRule
    Properties:
      ConfigRuleName: shop-eip-attached
      Source:
        Owner: AWS
        SourceIdentifier: EIP_ATTACHED
```

```
aws configservice put-conformance-pack --conformance-pack-name shop-baseline --template-body file://shop-baseline.yaml --delivery-s3-bucket shop-config-archive
aws configservice put-organization-conformance-pack --organization-conformance-pack-name shop-baseline --template-body file://shop-baseline.yaml --delivery-s3-bucket shop-config-archive
aws configservice put-organization-config-rule --organization-config-rule-name shop-eip-attached --organization-managed-rule-metadata RuleIdentifier=EIP_ATTACHED --excluded-accounts 210987654399
aws configservice describe-conformance-pack-compliance --conformance-pack-name shop-baseline
```

| Tool | Scope | Notes |
|---|---|---|
| Rule | one account, one Region | simplest |
| Conformance pack | one account, one Region | a managed pack is picked with `--source SourceIdentifier=...`; a custom one with a template |
| Organization rule or pack | every account in the organization | API or CLI only, no console; deployed from the management account or a delegated administrator; new accounts receive it, leaving accounts lose it; you can list excluded accounts |

Calls are per Region, so deploy to each Region you use. Organization rules and packs need a recorder in the target account: if a new account has none within about seven hours, the deployment gives up on it. Avoid evaluating global IAM resources in every Region; deploy rules for them in one Region.

Compliance lands in the aggregator view of the [Config recorder]({{ site.baseurl }}{% link _aws/19-04-config-recorder.md %}) module, so one account sees every failing rule in the organization, and Config can send evaluations to Security Hub, which the Keys, secrets and threats section covers. Rule cost is per **evaluation**: a periodic rule evaluates every resource in scope each period, so keep scopes narrow and periods long where the check allows it.

> **Key idea:** Config rules turn "it should be like this" into a list of what is not, and remediation can fix the safe cases; since they only detect, pair them with SCPs and pipeline checks, and keep scope and frequency tight to keep the bill small.
