---
title: "ARNs & quotas"
order: 8
level: aws-basics
summary: "The Amazon Resource Name that identifies every resource, how to read and write one, and the service quotas that cap what an account can create and how to raise them."
topics: ["ARN", "wildcards", "Service Quotas", "quota increase"]
takeaways:
  - "An ARN is `arn:partition:service:region:account:resource`; some services leave region or account empty."
  - "Wildcards work in the resource part of an ARN, never in the partition, the service or the resource type."
  - "An ARN is an identifier, not a secret, and it is what policies, tags and API calls use to name one resource."
  - "Quotas are per account and usually per Region; `VPCs per Region` starts at 5 and can be raised."
  - "Small quota increases are often approved at once, larger ones go to Support, so ask before the launch."
---

## Amazon Resource Names

An **ARN** names one resource unambiguously across all of AWS. You need one whenever the name alone is not enough: in IAM policies, in tags, in cross-account sharing, in some API calls and in every log that says who did what to which resource. The general form is:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>arn</code><small>literal</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--1"><code>aws</code><small>partition</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--2"><code>sqs</code><small>service</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--3"><code>eu-central-1</code><small>Region</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--4"><code>123456789012</code><small>account ID</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--plain"><code>order-jobs</code><small>resource</small></span>
  </div>
  <figcaption>The ARN of the shop's order queue: six fields separated by colons</figcaption>
</figure>

| Field | Meaning | Values |
|---|---|---|
| partition | the group of Regions the resource is in | `aws`, `aws-cn` (China), `aws-us-gov` (GovCloud) |
| service | the service namespace | `s3`, `sqs`, `iam`, `ec2`, `ecr`, `rds` ... |
| Region | the Region code | empty for global resources (IAM) and for S3 |
| account ID | the owner's 12-digit account | empty for S3 buckets and objects |
| resource | the type and name or ID, in one of three forms | `name`, `type/name` or `type:name` |

The resource part varies by service: a plain name for a queue, `role/shop-api` for a role, `db:shop-db` for a database. When you need the format for one resource type, look it up in the Service Authorization Reference: it lists every service's resource types and their ARN patterns, beside the actions and condition keys for policies.

The shop's resources:

| Resource | ARN |
|---|---|
| order queue | `arn:aws:sqs:eu-central-1:123456789012:order-jobs` |
| a product image object | `arn:aws:s3:::shop-images-123456789012/products/1.jpg` |
| the images bucket | `arn:aws:s3:::shop-images-123456789012` |
| the API's IAM role | `arn:aws:iam::123456789012:role/shop-api` |
| the API image repository | `arn:aws:ecr:eu-central-1:123456789012:repository/shop-api` |
| the database | `arn:aws:rds:eu-central-1:123456789012:db:shop-db` |

Notice that S3 bucket and object ARNs have no Region and no account field, and that IAM ARNs have no Region because IAM is global.

### Paths and wildcards

Some resource names contain `/` and behave like paths (S3 object keys, IAM role paths). In places that accept wildcards, mostly the `Resource` of a policy, you can use `*` for any run of characters and `?` for one character:

| Pattern | Matches |
|---|---|
| `arn:aws:s3:::shop-images-123456789012/*` | every object in the bucket |
| `arn:aws:s3:::shop-images-123456789012/products/*` | objects under the `products/` prefix |
| `arn:aws:iam::123456789012:role/shop-*` | every role whose name starts with `shop-` |
| `arn:aws:ec2:*:123456789012:vpc/*` | every VPC in the account, in every Region |

Limits to remember: no wildcard in the partition, none in the part that gives the resource type (so `function` in a Lambda ARN cannot be `functi*`), and wildcards are not allowed in a policy's `Principal` element. And an incomplete ARN in an identity-based policy is padded with wildcards for the missing fields, so `arn:aws:sqs` means every queue in every Region and account. Write full ARNs.

An ARN is **an identifier, not a credential**. You can paste it into a ticket. It still deserves care, since it reveals your account ID and naming, but knowing it grants nothing.

To read a queue's ARN from the CLI:

```
aws sqs get-queue-attributes --queue-url https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs --attribute-names QueueArn
```

## Service quotas

Every service sets **quotas**, the maximum number of resources or operations an account can have, such as roles per account or VPCs per Region. They protect you from a runaway script or an attacker creating thousands of instances, and they protect AWS capacity. You hit them in practice at the worst moments: a scale-out that stops halfway, or a new Region that fails on the first deploy.

| Term | Meaning |
|---|---|
| **default quota** | the value AWS sets at the start |
| **applied quota** | the value in effect for your account, after any increase |
| **adjustable** | AWS lets you request a higher value; some quotas are fixed |
| **account-level / resource-level** | the quota applies to the whole account, or to one resource, such as the instances in one OpenSearch domain |
| **Region-based** | most quotas count per Region, so a second Region starts from the defaults again |
| **global quota** | applies in all Regions; to request an increase for one in the standard partition, use `us-east-1` |
| **utilization** | the percentage of the quota in use |

Some quotas are linked. The VPC documentation notes that raising `VPCs per Region` raises the number of internet gateways per Region by the same amount.

Request rates have limits as well (throttling). Those are handled with retries and backoff, which the SDK does for you; the CLI & SDKs section covers it.

### Look and ask

The console has a **Service Quotas** page, and the CLI exposes the same data:

```
aws service-quotas list-services --query "Services[].ServiceCode"
aws service-quotas list-service-quotas --service-code vpc --query "Quotas[].[QuotaName,QuotaCode,Value,Adjustable]" --output table
aws service-quotas get-service-quota --service-code vpc --quota-code L-F678F1CE
```

The last one reads `VPCs per Region`, which starts at 5. To raise it:

```
aws service-quotas request-service-quota-increase --service-code vpc --quota-code L-F678F1CE --desired-value 10
aws service-quotas list-requested-service-quota-change-history --service-code vpc
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 760 130" role="img" aria-label="A quota increase request goes to Service Quotas. A small increase is often approved automatically and becomes the applied quota. A large increase becomes a Support case, which may approve, deny or partially approve it.">
    <defs><marker id="a0108-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="46" width="170" height="34" rx="6" /><text x="85" y="63">request increase</text></g>
    <g class="node node--call"><rect x="260" y="46" width="190" height="34" rx="6" /><text x="355" y="63">Service Quotas</text></g>
    <g class="node node--ok"><rect x="540" y="4" width="216" height="34" rx="6" /><text x="648" y="21">applied quota raised</text></g>
    <g class="node node--muted"><rect x="540" y="88" width="216" height="34" rx="6" /><text x="648" y="105">Support case, review</text></g>
    <path class="edge" d="M170 63H260" marker-end="url(#a0108-arrow)" />
    <path class="edge" d="M450 55L540 21" marker-end="url(#a0108-arrow)" />
    <path class="edge" d="M450 71L540 105" marker-end="url(#a0108-arrow)" />
    <text class="edge-label" x="470" y="26">small</text>
    <text class="edge-label" x="470" y="100">large</text>
  </svg>
  <figcaption>Small increases are usually approved at once; larger ones are reviewed and may be denied or only partly approved</figcaption>
</figure>

Two details of the CLI route. It needs permission for Service Quotas to open a support case for you: attach the managed policy `ServiceQuotasFullAccess`, or at least allow `iam:CreateServiceLinkedRole`. And a resource-level quota cannot be raised at account level through the CLI; it becomes a support case where you name the resource by ARN.

Requests get no priority. Ask **before** you need it, and put quota checks in the launch checklist of a new Region or a load test. If the request is urgent or denied, contact Support.

### Let AWS warn you

**Service Quotas Automatic Management** watches utilization and notifies you at **80%** and **95%** of a quota, in the AWS Health dashboard, by email, in the mobile app or in Slack, and through EventBridge events you can automate. In *Notify and Auto Adjust* mode it also files an increase for you when usage crosses a threshold; *Notify Only* just warns. You opt in from the console, CLI or API.

> **Note:** Some quotas are not adjustable. For those the answer is a different design, not a request.

> **Key idea:** An ARN is the one address format for every resource, so learn its six fields and write full ones; quotas cap every account per service and Region, so look them up, raise them early and turn on the 80% warning.
