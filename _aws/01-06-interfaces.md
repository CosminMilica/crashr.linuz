---
title: "Interfaces"
order: 6
level: aws-basics
summary: "The four ways to drive AWS (console, CLI, SDKs, infrastructure as code), how they all reach the same API, and which one to use for which job."
topics: ["console", "AWS CLI", "SDK", "infrastructure as code"]
takeaways:
  - "Console, CLI, SDKs and infrastructure as code are four front ends to one signed HTTPS API."
  - "Use the console to look and learn, the CLI for one-off and shell work, an SDK inside programs."
  - "Anything that must exist twice or survive review belongs in code: CloudFormation, CDK or Terraform."
  - "A CLI command is `aws <service> <operation> [options]`, and `aws <service> wait ...` blocks until a state is reached."
  - "Changes made by hand in the console are invisible to your templates, so they become drift."
---

## One API, four front ends

Every AWS service is controlled through an API. The four tools below do not talk to different systems: they build the same kind of signed HTTPS request and send it to a Region's endpoint for the service.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 760 214" role="img" aria-label="Four tools, the console, the CLI, an SDK such as boto3, and infrastructure as code such as CloudFormation or Terraform, all send signed requests to the AWS API of a Region, which acts on the service.">
    <defs><marker id="a0106-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="4" width="210" height="34" rx="6" /><text x="105" y="21">console (browser)</text></g>
    <g class="node node--proc"><rect x="0" y="58" width="210" height="34" rx="6" /><text x="105" y="75">CLI: aws ...</text></g>
    <g class="node node--proc"><rect x="0" y="112" width="210" height="34" rx="6" /><text x="105" y="129">SDK: boto3, ...</text></g>
    <g class="node node--ok"><rect x="0" y="166" width="210" height="34" rx="6" /><text x="105" y="183">IaC: CFN, Terraform</text></g>
    <g class="node node--call"><rect x="300" y="85" width="190" height="34" rx="6" /><text x="395" y="102">AWS API (signed)</text></g>
    <g class="node node--proc"><rect x="580" y="85" width="176" height="34" rx="6" /><text x="668" y="102">service in Region</text></g>
    <path class="edge" d="M210 21L300 94" marker-end="url(#a0106-arrow)" />
    <path class="edge" d="M210 75L300 98" marker-end="url(#a0106-arrow)" />
    <path class="edge" d="M210 129L300 106" marker-end="url(#a0106-arrow)" />
    <path class="edge" d="M210 183L300 110" marker-end="url(#a0106-arrow)" />
    <path class="edge" d="M490 102H580" marker-end="url(#a0106-arrow)" />
    <text class="edge-label" x="535" y="86">HTTPS</text>
  </svg>
  <figcaption>The four front ends differ in convenience and repeatability, not in what they can do</figcaption>
</figure>

| Front end | You give it | Best for | Weak at |
|---|---|---|---|
| **Console** | clicks in a browser | exploring a service, reading a graph, a first look at a setting | repeating anything; reviewing a change; a Git history |
| **CLI** | a command line | one-off actions, inspection, shell scripts, pipelines | long, branching logic |
| **SDK** | calls in your language (Python, Go, Java, JavaScript and more) | applications and tools that use AWS; richer scripts | reading what the whole environment should be |
| **Infrastructure as code** | a template or program that describes the wanted state | environments, anything that must exist more than once | quick poking at a running system |

Because they share an API, a field you see in a console form is almost always a parameter you can set from the CLI or an SDK too.

## Console and CloudShell

The **console** is the web interface. It is the best way to learn what a service offers and to look at a running system. Its limits are the reason to leave it: a person has to click, nothing is recorded in your repository, and two people configure the same thing two ways.

**CloudShell** is a browser-based shell you open from the console. It is already authenticated with your console sign-in, so you can run `aws` commands and small scripts without installing the CLI or setting up credentials, which is useful on an unfamiliar machine or in an account where you have no profile yet.

## The CLI

The **AWS CLI** is one program that controls many services. Its commands have a fixed shape:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>aws</code><small>program</small></span>
    <span class="part part--1"><code>ec2</code><small>service</small></span>
    <span class="part part--2"><code>describe-instances</code><small>operation</small></span>
    <span class="part part--3"><code>--region eu-central-1</code><small>options</small></span>
  </div>
  <figcaption>Every CLI command has this order: program, service, operation, then options</figcaption>
</figure>

The service is usually the service namespace (`ec2`, `sqs`, `iam`), the operation is the API operation in kebab case (`describe-instances`, `send-message`), and options are the API's parameters plus a few global ones such as `--region`, `--query` and `--output`. For the shop's image bucket:

```
aws s3api create-bucket --bucket shop-images-123456789012 --region eu-central-1 --create-bucket-configuration LocationConstraint=eu-central-1
```

Some commands wait instead of acting. `wait` subcommands poll until a resource reaches a state, and exit non-zero if it never does, which makes them useful in scripts and pipelines:

```
aws ec2 wait instance-running --instance-ids i-0abc123def456789a
```

Installing the CLI, profiles, sign-in with IAM Identity Center, output formats and `--query` are the subject of the CLI & SDKs section.

## SDKs

A **software development kit** gives you the API in your own language, with the plumbing done for you: signing requests, retrying failed calls, handling errors and paging through long lists. Python's SDK is **boto3**, which the job market asks for and the CLI & SDKs section teaches. The same bucket call looks like this:

```python
import boto3

s3 = boto3.client("s3", region_name="eu-central-1")
s3.create_bucket(
    Bucket="shop-images-123456789012",
    CreateBucketConfiguration={"LocationConstraint": "eu-central-1"},
)
```

The parameter names match the API: the CLI's `--create-bucket-configuration` is `CreateBucketConfiguration` in Python. Knowing one makes the other easy to read.

## Infrastructure as code

**Infrastructure as code (IaC)** describes the resources you want, in files, and a tool makes the account match. It is the right default for anything beyond an experiment, for the reasons the [Terraform course]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}) explains: review, history, repeatability, and a plan that shows what changes before it happens.

AWS has its own tool, **CloudFormation**: a template (YAML or JSON) describes resources, and CloudFormation creates, updates and deletes them as one unit called a stack. The **AWS CDK** lets you write the same thing in a programming language that produces templates. **Terraform** (and OpenTofu) does it across many providers, with state you manage. The same bucket in each:

```yaml
AWSTemplateFormatVersion: "2010-09-09"
Resources:
  ShopImages:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: shop-images-123456789012
```

```
resource "aws_s3_bucket" "images" {
  bucket = "shop-images-123456789012"
}
```

The Deploying to AWS section compares CloudFormation and Terraform and shows how a pipeline applies them.

> **Note:** If someone also changes a resource by hand in the console, your template no longer describes reality. That gap is called **drift**. Decide early who owns each resource, and treat the console as read-only for anything managed by code.

## Which one when

| Situation | Use |
|---|---|
| "What does this setting do?" or "what is wrong with this load balancer?" | console |
| "List the instances with tag `app=shop`" from a laptop | CLI with `--query` |
| A cleanup job that deletes old snapshots | SDK script, run by a scheduler |
| A new environment for a feature branch | IaC in a pipeline |
| A production fix in an emergency | CLI or console, then **write it into the code** the same day |

> **Key idea:** All four tools send signed requests to the same Regional API, so pick by repeatability: look in the console, script with the CLI or an SDK, and keep anything permanent in infrastructure as code.
