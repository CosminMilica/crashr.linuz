---
title: "Stacks"
order: 1
level: deploying
summary: "CloudFormation from zero: a template describes resources, a stack is the live copy of it, parameters and outputs make it reusable, and deploy, wait and delete are the daily commands."
topics: ["CloudFormation", "template", "stack", "parameters"]
takeaways:
  - "A template is text; a stack is the set of real resources CloudFormation built from it and manages as one unit."
  - "Only `Resources` is required; `Parameters`, `Conditions` and `Outputs` make the same template work in dev and prod."
  - "The logical ID in the template never changes; the physical name is generated unless you set it, and a fixed name blocks replacement."
  - "`aws cloudformation deploy` creates a change set and runs it, so one command covers both create and update."
  - "A failed create rolls back and leaves the stack in `ROLLBACK_COMPLETE`: read the events, then delete it and retry."
---

## Template and stack

**CloudFormation** is the AWS service that builds resources from a text file. You write a **template** (YAML or JSON) that lists what you want. You hand it to CloudFormation, which creates a **stack**: the real resources plus a record of which template line made each one. From then on you change the template, not the resources, and CloudFormation works out the calls to make. Deleting the stack deletes the resources.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 190" role="img" aria-label="A template file and its parameter values go into the CloudFormation service. CloudFormation validates the template, orders the resources by their references, and calls the APIs of the other services in that order, running independent resources in parallel. The result is a stack holding an orders queue, a dead-letter queue and an images bucket, with events and outputs that you can read back.">
    <defs><marker id="a2101-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="50" width="190" height="76" rx="8" /><text x="96" y="78">shop-data.yaml</text><text x="96" y="102">+ parameter values</text></g>
    <path class="edge" d="M191 88H272" marker-end="url(#a2101-head)" />
    <g class="node node--call"><rect x="272" y="20" width="220" height="136" rx="8" /><text x="382" y="50">CloudFormation</text><text x="382" y="78">1 validate</text><text x="382" y="100">2 order by references</text><text x="382" y="122">3 call service APIs</text></g>
    <path class="edge" d="M492 88H552" marker-end="url(#a2101-head)" />
    <g class="node node--ok"><rect x="552" y="2" width="190" height="52" rx="8" /><text x="647" y="22">OrdersQueue</text><text x="647" y="42">OrdersDeadLetters</text></g>
    <g class="node node--ok"><rect x="552" y="68" width="190" height="40" rx="8" /><text x="647" y="88">ImagesBucket</text></g>
    <g class="node node--muted"><rect x="552" y="122" width="190" height="52" rx="8" /><text x="647" y="142">events + outputs</text><text x="647" y="162">read back</text></g>
    <text class="edge-label" x="232" y="76">deploy</text>
  </svg>
  <figcaption>The stack is the unit: one create, one update, one delete for everything the template names</figcaption>
</figure>

| Word | Meaning |
|---|---|
| **Template** | the file; it can sit anywhere, in Git, on disk or in S3 |
| **Stack** | one deployment of a template, in one account and one Region, with a name |
| **Logical ID** | the name of a resource inside the template, such as `OrdersQueue` (letters and digits only) |
| **Physical ID** | the real name or ID the service gave the object, such as the queue URL |
| **Change set** | a preview of what an update would do; the next module covers it |

Two stacks from the same template are independent. That is how one file gives you `shop-data` in dev and in prod: same template, different stack, different parameter values.

## A first template

The shop needs an orders queue with a dead-letter queue, and a bucket for product images. Here is that as a template. The long form `Ref` and `Fn::GetAtt` is used throughout; the short forms `!Ref` and `!GetAtt` are the same thing and are common in YAML files.

```yaml
AWSTemplateFormatVersion: "2010-09-09"
Description: Shop data layer, the orders queue and the images bucket

Parameters:
  Environment:
    Type: String
    AllowedValues: [dev, prod]
    Default: dev
  MaxReceives:
    Type: Number
    Default: 5
    MinValue: 1
    MaxValue: 100

Conditions:
  IsProd:
    Fn::Equals:
      - Ref: Environment
      - prod

Resources:
  OrdersDeadLetters:
    Type: AWS::SQS::Queue
    Properties:
      MessageRetentionPeriod: 1209600

  OrdersQueue:
    Type: AWS::SQS::Queue
    Properties:
      VisibilityTimeout: 60
      MessageRetentionPeriod:
        Fn::If: [IsProd, 1209600, 345600]
      RedrivePolicy:
        deadLetterTargetArn:
          Fn::GetAtt: [OrdersDeadLetters, Arn]
        maxReceiveCount:
          Ref: MaxReceives

  ImagesBucket:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain
    UpdateReplacePolicy: Retain
    Properties:
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true
      VersioningConfiguration:
        Status: Enabled

Outputs:
  OrdersQueueUrl:
    Description: URL the order workers poll
    Value:
      Ref: OrdersQueue
    Export:
      Name:
        Fn::Sub: "${AWS::StackName}-OrdersQueueUrl"
  ImagesBucketName:
    Value:
      Ref: ImagesBucket
```

### The sections

| Section | Required | What it is for |
|---|---|---|
| `Resources` | yes | every object to create: a logical ID, a `Type` such as `AWS::SQS::Queue`, and `Properties` |
| `Parameters` | no | values you supply at create or update time |
| `Conditions` | no | true or false tests on parameters; `Fn::If` and a resource-level `Condition` use them to switch a value or a whole resource on and off |
| `Mappings` | no | fixed lookup tables read with `Fn::FindInMap` (for example a value per Region) |
| `Outputs` | no | values to read after the deployment, and to share with other stacks |
| `Transform` | no | macros such as `AWS::Serverless`, which expand a short form into resources |
| `Metadata`, `Rules` | no | console layout hints, and extra checks on parameter combinations |

The type names and properties of every resource are in the **template reference**, one page per type. Each property says whether changing it needs no interruption, some interruption or replacement, which the next module uses. A template may hold up to 500 resources and 200 parameters, and its body may be 51,200 bytes in a direct request or 1 MB when it is read from S3. When you outgrow that, split by lifecycle and ownership (network, data, services) into several stacks.

References tell CloudFormation the order. `Fn::GetAtt: [OrdersDeadLetters, Arn]` means the dead-letter queue must exist first. Resources with no reference between them are built in parallel. `Ref` returns the main ID of a resource (the queue URL, the bucket name), and `Fn::GetAtt` returns other attributes such as the ARN; the template reference lists both for each type. A pseudo parameter such as `AWS::StackName`, `AWS::Region` or `AWS::AccountId` gives you facts about the deployment, and `Fn::Sub` splices them into a string.

## Parameters

A parameter has a `Type` and optional constraints. The constraint checks run before anything is created, so a bad value fails fast.

| Property | Use |
|---|---|
| `Type` | `String`, `Number`, `List<Number>`, `CommaDelimitedList`, or an AWS type such as `AWS::EC2::VPC::Id` that gives the console a drop-down of existing objects |
| `AllowedValues`, `AllowedPattern` | a closed list, or a regular expression the whole value must match |
| `MinLength`, `MaxLength`, `MinValue`, `MaxValue` | size and range for strings and numbers |
| `Default` | used when you pass nothing; a parameter without one is required |
| `NoEcho` | masks the value in describe calls and events |

> **Note:** `NoEcho` hides a value only from stack descriptions. It does not hide it in `Outputs` or `Metadata`, and the value still passes through CloudFormation. Do not pass passwords as parameters. Use a **dynamic reference** that reads the secret when the stack runs: `{% raw %}{{resolve:ssm:/shop/prod/api-image-tag}}{% endraw %}` for a Parameter Store value, or `{% raw %}{{resolve:secretsmanager:shop/db:SecretString:password}}{% endraw %}` for one field of a secret. A template may hold at most 60 dynamic references.

## Create, read, delete

Check the syntax first, then deploy:

```
aws cloudformation validate-template --template-body file://shop-data.yaml

aws cloudformation deploy \
  --stack-name shop-data \
  --template-file shop-data.yaml \
  --parameter-overrides Environment=prod MaxReceives=5 \
  --tags Service=shop
```

`deploy` is a convenience of the CLI. It creates a change set (a new stack gets one too), executes it and waits until the stack is done, returning non-zero if the operation failed. It also uploads a large template to an S3 bucket you name with `--s3-bucket`. It is the same command for the first create and for every later update, which makes it the natural pipeline command. If the template creates IAM roles, add `--capabilities CAPABILITY_IAM` (or `CAPABILITY_NAMED_IAM` when the roles have fixed names); without it the call fails with `InsufficientCapabilities`, which is a deliberate speed bump.

Read the result and the history:

```
aws cloudformation describe-stacks --stack-name shop-data \
  --query 'Stacks[0].[StackStatus,Outputs]'

aws cloudformation list-stack-resources --stack-name shop-data

aws cloudformation describe-stack-events --stack-name shop-data \
  --query 'StackEvents[?ResourceStatus==`CREATE_FAILED`].[LogicalResourceId,ResourceStatusReason]' \
  --output text
```

The events are the first place to look when a create fails: the reason text comes straight from the service that refused the call (a name already taken, a missing permission, a quota). To drive the same work step by step, use `create-stack` and the waiter, then `delete-stack` and its waiter:

```
aws cloudformation create-stack --stack-name shop-data --template-body file://shop-data.yaml
aws cloudformation wait stack-create-complete --stack-name shop-data
aws cloudformation delete-stack --stack-name shop-data
aws cloudformation wait stack-delete-complete --stack-name shop-data
```

| Status | Meaning | What to do |
|---|---|---|
| `CREATE_IN_PROGRESS`, `UPDATE_IN_PROGRESS` | working | wait; outputs are not readable yet |
| `CREATE_COMPLETE`, `UPDATE_COMPLETE` | done | use it |
| `ROLLBACK_COMPLETE` | the create failed and CloudFormation removed what it had built | read the events, fix, delete the stack, create again; this stack can only be deleted |
| `UPDATE_ROLLBACK_COMPLETE` | an update failed and the stack is back on the old state | fix the template and update again |
| `UPDATE_ROLLBACK_FAILED`, `DELETE_FAILED` | the undo itself failed on a resource | the next but one module shows how to continue |

A delete removes every resource of the stack, unless its `DeletionPolicy` says `Retain` (as for the images bucket above) or `Snapshot` (for resources that support snapshots, such as volumes). A non-empty bucket also blocks a delete; empty it first, or retain it.

## Outputs and sharing

An output is a value you can read after the stack is done. A job that needs the queue URL reads it with `describe-stacks`, or looks a single value up with `--query`. An output with an `Export` name becomes visible to other stacks of the same account and Region, which read it with `Fn::ImportValue`; `aws cloudformation list-exports` shows them all.

| Way to share | Reach | Catch |
|---|---|---|
| `Export` and `Fn::ImportValue` | same account and Region | export names are unique per Region; while any stack imports a value you cannot change or delete it, or delete the exporting stack |
| `Fn::GetStackOutput` | other accounts and Regions | no export needed, so nothing blocks the owner from changing the output |
| a parameter, a Parameter Store value | anywhere | no link between the stacks, so nothing stops you from deleting the source |
| a nested stack (`AWS::CloudFormation::Stack`) | one parent and its children | one deploy covers the whole tree, but a change in a child touches the parent |

Do not build a runtime dependency on stack outputs: they are unreadable while a stack is mid-update. Put the value you need at runtime in Parameter Store or in the task definition, and keep outputs for people and pipelines.

> **Key idea:** a stack is a template made real; give resources stable logical IDs, let references set the order, pass differences as parameters, and use `deploy` so that create and update are the same safe command.
