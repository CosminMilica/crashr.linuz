---
title: "Tool choice"
order: 4
level: deploying
summary: "CloudFormation next to Terraform, where the CDK and SAM fit, how StackSets roll one template out to many accounts and Regions, and a rule for who owns which resource."
topics: ["CloudFormation vs Terraform", "CDK", "StackSets", "ownership"]
takeaways:
  - "CloudFormation keeps its state inside AWS and rolls back a failed update; Terraform keeps a state file you store and has no automatic rollback."
  - "The CDK and SAM produce CloudFormation templates, so stacks, change sets and rollback still apply."
  - "Terraform wins when you manage non-AWS systems or want one workflow across providers; CloudFormation wins for AWS-only teams who want no state to run."
  - "StackSets deploy one template to many accounts and Regions, with failure tolerance and concurrency set per operation."
  - "Give each resource exactly one owner tool; two tools editing one resource create drift."
---

## Two paths to the same API

Every AWS tool ends up making the same service API calls. What differs is where the plan lives, where the record of what exists is kept and what happens when a call fails.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 228" role="img" aria-label="Two paths to the AWS service APIs. Path one: you write a template by hand, or write CDK or SAM code that produces one. CloudFormation, a service inside AWS, keeps the stack state and makes the API calls. Path two: you write HCL files. The Terraform or OpenTofu program, run from your laptop or a pipeline, keeps a state file in a bucket you own and makes the API calls through the AWS provider. Both paths end at the same service APIs.">
    <defs><marker id="a2104-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="176" height="56" rx="8" /><text x="89" y="32">template, or</text><text x="89" y="52">CDK / SAM code</text></g>
    <path class="edge" d="M177 38H252" marker-end="url(#a2104-head)" />
    <text class="edge-label" x="214" y="28">synth</text>
    <g class="node node--call"><rect x="252" y="2" width="236" height="72" rx="8" /><text x="370" y="28">CloudFormation</text><text x="370" y="52">state kept by AWS</text></g>
    <g class="node node--ok"><rect x="570" y="12" width="172" height="204" rx="8" /><text x="656" y="102">AWS service</text><text x="656" y="126">APIs</text></g>
    <path class="edge" d="M488 38H570" marker-end="url(#a2104-head)" />
    <g class="node node--proc"><rect x="1" y="150" width="176" height="56" rx="8" /><text x="89" y="172">HCL files</text><text x="89" y="192">(.tf)</text></g>
    <path class="edge" d="M177 178H252" marker-end="url(#a2104-head)" />
    <g class="node node--call"><rect x="252" y="142" width="236" height="72" rx="8" /><text x="370" y="168">Terraform / OpenTofu</text><text x="370" y="192">state file you store</text></g>
    <path class="edge" d="M488 178H570" marker-end="url(#a2104-head)" />
    <text class="edge-label" x="529" y="168">provider</text>
  </svg>
  <figcaption>CloudFormation runs inside AWS and holds the state for you; Terraform runs where you run it and holds a state file you must store</figcaption>
</figure>

## CloudFormation or Terraform

Both are declarative, both preview changes and both are fine for an AWS-only shop. The Terraform side is taught in the [Terraform course]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}); its general comparison with cloud-native templates is in [Use cases and alternatives]({{ site.baseurl }}{% link _tf/01-05-use-cases-and-alternatives.md %}). This table is the AWS-specific view.

| Question | CloudFormation | Terraform or OpenTofu |
|---|---|---|
| Where is the record of what exists? | in the CloudFormation service, per stack, free | a state file you store, lock and protect, usually in S3 (see [S3 backend]({{ site.baseurl }}{% link _tf/10-05-s3-backend.md %}) in the Terraform course) |
| Who makes the API calls? | CloudFormation, using your session or a service role | the machine that runs `apply`, with its own credentials |
| Preview | change set | `plan`, which can be saved and applied later |
| A call fails halfway | automatic rollback to the last good state (or stop and inspect) | stops where it failed; you fix forward and apply again |
| Out-of-band edits | drift detection, on demand, for properties the template sets | every `plan` compares with the real object |
| Other providers (GitHub, Cloudflare, Kubernetes, Datadog) | no, apart from custom resources and registry extensions | yes, thousands of providers |
| Language | YAML or JSON with intrinsic functions and conditions | HCL with `for_each`, expressions and modules |
| Many accounts and Regions | StackSets | provider aliases and a wrapper such as Terragrunt (see the Terraform course) |
| Bring existing resources under control | resource import through a change set of type `IMPORT`, and the IaC generator | `import` blocks and generated configuration |

Choose by the team and by the scope, not by taste.

- **CloudFormation fits** a team that lives entirely in AWS, wants no state backend to secure and likes the service-side rollback, or a company that standardizes on AWS-native tools and AWS support. A SAM application is CloudFormation anyway.
- **Terraform fits** a team that also manages DNS, monitoring or Kubernetes with the same tool, wants the larger module ecosystem or works across several clouds.
- **Either way** the process around it is the same: a pull request, a preview, a human reading it, then the apply by a pipeline role with no stored keys. [The pipeline shape]({{ site.baseurl }}{% link _tf/16-01-pipeline-shape.md %}) in the Terraform course shows it for Terraform; for CloudFormation the preview is a change set.

> **Note:** do not manage one resource with two tools. If Terraform creates a bucket and a template also sets its policy, each tool overwrites the other's work and both report drift. One resource has exactly one owner. A common split is Terraform for the shared platform (accounts, networks, clusters) and CloudFormation or CDK for what a product team ships with its application, or the other way round, as long as the border is written down.

## The CDK and SAM

The **AWS CDK** lets you describe infrastructure in a programming language (TypeScript, Python, Java, .NET, Go) using high-level building blocks called constructs that carry good defaults. Running `cdk synth` turns the code into a CloudFormation template, and `cdk deploy` creates or updates the stack through CloudFormation. So everything in this section applies to a CDK app: stacks, change sets, rollback, drift. The trade is the same as in the Terraform course: loops and abstractions are easy, and so is writing something nobody can review. Review the synthesized template or the diff, not only the code.

The **Serverless Application Model (SAM)** is a shorter template syntax for Lambda functions, APIs and tables. A `Transform: AWS::Serverless-2016-10-31` line at the top tells CloudFormation to expand it into ordinary resources. The `sam` CLI builds and deploys it, and CodeDeploy can drive its Lambda alias shifts, as the traffic-shifting module shows.

## StackSets

A **StackSet** deploys one template as stacks in many accounts and Regions with one operation. You run it from an **administrator account**, and each stack in a **target account** is a *stack instance*. Typical content is a baseline that every account must have: an audit role, a Config recorder, a log bucket, an alarm topic.

| Permission model | How the roles come to exist | Use when |
|---|---|---|
| **Service-managed** | AWS Organizations trusted access; StackSets creates the roles; you target accounts or OUs and can turn on automatic deployment to accounts added later | the accounts are in an organization (the usual case; the Accounts and Organizations section covers OUs) |
| **Self-managed** | you create an administration role and an execution role in each account | accounts outside an organization, or special trust rules |

```
aws cloudformation create-stack-set \
  --stack-set-name shop-baseline \
  --template-body file://baseline.yaml \
  --permission-model SERVICE_MANAGED \
  --auto-deployment Enabled=true,RetainStacksOnAccountRemoval=false \
  --capabilities CAPABILITY_NAMED_IAM

aws cloudformation create-stack-instances \
  --stack-set-name shop-baseline \
  --deployment-targets OrganizationalUnitIds=ou-ab12-11111111 \
  --regions eu-central-1 eu-west-1 \
  --operation-preferences FailureToleranceCount=1,MaxConcurrentCount=2
```

Operation preferences are what make a fleet rollout safe: the **failure tolerance** (how many accounts or Regions may fail before the operation stops), the **concurrency**, and the **Region order**. Start with one test account, then widen. A template change reaches every stack instance; you cannot update only some of them with a new template, only vary the parameters per instance. The default execution role that service-managed StackSets creates in each account has administrator permissions, so use a custom execution role template when that is too much.

> **Key idea:** CloudFormation and Terraform both reach the same APIs; pick by who should hold the state, whether you need other providers, and whether you want service-side rollback, then give every resource one owner and run every change through a preview.
