---
title: "Service map"
order: 5
level: aws-basics
summary: "How to find your way through hundreds of AWS services: the families that matter for operations, how names map to CLI commands and ARNs, and where the course covers each."
topics: ["service families", "compute choice", "naming", "course map"]
takeaways:
  - "AWS has hundreds of services in about two dozen categories; a DevOps engineer meets a core of about twenty-five daily."
  - "The fast way to choose compute: EC2 for servers you manage, ECS or EKS for containers, Lambda for event-driven code."
  - "A service has three names: the marketing name, the CLI/API name (`elbv2`, `ssm`) and the ARN namespace."
  - "Your own data stores ladder up from files (S3, EBS, EFS) to databases (RDS, DynamoDB) to caches (ElastiCache)."
  - "Managed Grafana, Amazon MQ and ElastiCache are the AWS versions of tools you may already run yourself."
---

## Too many services, a small core

The AWS overview groups its services into over twenty categories: analytics, application integration, compute, containers, databases, developer tools, machine learning, management and governance, networking, security, storage and more. Nobody uses them all. For running a workload like the shop you meet a core every week, and the rest you look up when a need appears.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 760 436" role="img" aria-label="The core AWS services grouped into the five parts of this course. Foundations: IAM, Identity Center, Organizations, Control Tower. Networking: VPC, security groups, Route 53, load balancers, CloudFront. Compute: EC2, Auto Scaling, Systems Manager, ECS, EKS, Lambda. Storage and data: S3, EBS and EFS, RDS and Aurora, ElastiCache, DynamoDB, SQS and SNS. Operations, security and delivery: CloudWatch, CloudTrail and Config, KMS and Secrets Manager, GuardDuty, CloudFormation and CodeDeploy.">
    <rect class="band" x="0" y="0" width="756" height="76" rx="10" />
    <text class="band-label" x="16" y="16">I Foundations</text>
    <g class="node node--proc"><rect x="16" y="30" width="80" height="34" rx="6" /><text x="56" y="47">IAM</text></g>
    <g class="node node--proc"><rect x="106" y="30" width="150" height="34" rx="6" /><text x="181" y="47">Identity Center</text></g>
    <g class="node node--proc"><rect x="266" y="30" width="130" height="34" rx="6" /><text x="331" y="47">Organizations</text></g>
    <g class="node node--proc"><rect x="406" y="30" width="130" height="34" rx="6" /><text x="471" y="47">Control Tower</text></g>
    <rect class="band" x="0" y="88" width="756" height="76" rx="10" />
    <text class="band-label" x="16" y="104">II Networking</text>
    <g class="node node--proc"><rect x="16" y="118" width="80" height="34" rx="6" /><text x="56" y="135">VPC</text></g>
    <g class="node node--proc"><rect x="106" y="118" width="110" height="34" rx="6" /><text x="161" y="135">SG &amp; NACL</text></g>
    <g class="node node--proc"><rect x="226" y="118" width="100" height="34" rx="6" /><text x="276" y="135">Route 53</text></g>
    <g class="node node--proc"><rect x="336" y="118" width="70" height="34" rx="6" /><text x="371" y="135">ELB</text></g>
    <g class="node node--proc"><rect x="416" y="118" width="110" height="34" rx="6" /><text x="471" y="135">CloudFront</text></g>
    <rect class="band" x="0" y="176" width="756" height="76" rx="10" />
    <text class="band-label" x="16" y="192">III Compute</text>
    <g class="node node--proc"><rect x="16" y="206" width="70" height="34" rx="6" /><text x="51" y="223">EC2</text></g>
    <g class="node node--proc"><rect x="96" y="206" width="120" height="34" rx="6" /><text x="156" y="223">Auto Scaling</text></g>
    <g class="node node--proc"><rect x="226" y="206" width="150" height="34" rx="6" /><text x="301" y="223">Systems Manager</text></g>
    <g class="node node--proc"><rect x="386" y="206" width="100" height="34" rx="6" /><text x="436" y="223">ECS, ECR</text></g>
    <g class="node node--proc"><rect x="496" y="206" width="70" height="34" rx="6" /><text x="531" y="223">EKS</text></g>
    <g class="node node--proc"><rect x="576" y="206" width="90" height="34" rx="6" /><text x="621" y="223">Lambda</text></g>
    <rect class="band" x="0" y="264" width="756" height="76" rx="10" />
    <text class="band-label" x="16" y="280">IV Storage &amp; data</text>
    <g class="node node--proc"><rect x="16" y="294" width="70" height="34" rx="6" /><text x="51" y="311">S3</text></g>
    <g class="node node--proc"><rect x="96" y="294" width="100" height="34" rx="6" /><text x="146" y="311">EBS, EFS</text></g>
    <g class="node node--proc"><rect x="206" y="294" width="70" height="34" rx="6" /><text x="241" y="311">RDS</text></g>
    <g class="node node--proc"><rect x="286" y="294" width="120" height="34" rx="6" /><text x="346" y="311">ElastiCache</text></g>
    <g class="node node--proc"><rect x="416" y="294" width="100" height="34" rx="6" /><text x="466" y="311">DynamoDB</text></g>
    <g class="node node--proc"><rect x="526" y="294" width="100" height="34" rx="6" /><text x="576" y="311">SQS, SNS</text></g>
    <rect class="band" x="0" y="352" width="756" height="76" rx="10" />
    <text class="band-label" x="16" y="368">V Operations, security &amp; delivery</text>
    <g class="node node--proc"><rect x="16" y="382" width="110" height="34" rx="6" /><text x="71" y="399">CloudWatch</text></g>
    <g class="node node--proc"><rect x="136" y="382" width="110" height="34" rx="6" /><text x="191" y="399">CloudTrail</text></g>
    <g class="node node--proc"><rect x="256" y="382" width="70" height="34" rx="6" /><text x="291" y="399">KMS</text></g>
    <g class="node node--proc"><rect x="336" y="382" width="100" height="34" rx="6" /><text x="386" y="399">GuardDuty</text></g>
    <g class="node node--proc"><rect x="446" y="382" width="150" height="34" rx="6" /><text x="521" y="399">CloudFormation</text></g>
    <g class="node node--proc"><rect x="606" y="382" width="110" height="34" rx="6" /><text x="661" y="399">CodeDeploy</text></g>
  </svg>
  <figcaption>The core services, grouped as the parts of this course</figcaption>
</figure>

## Families and where they are covered

| Family | Services you will use | In the shop | Section |
|---|---|---|---|
| Identity and accounts | IAM, IAM Identity Center, STS, Organizations, Control Tower | who may do what, many accounts | IAM, Roles & federation, Accounts & Organizations |
| Networking | VPC, security groups, Route 53, Elastic Load Balancing, CloudFront, Transit Gateway, PrivateLink | the network, DNS, the load balancer | VPC basics, Securing & connecting VPCs, DNS & load balancing |
| Compute | EC2, Auto Scaling, Systems Manager | hosts, patching, shell access without SSH | EC2, Auto Scaling & Systems Manager |
| Containers and serverless | ECR, ECS, EKS, Fargate, Lambda, EventBridge | the API and worker containers, cron-like jobs | Containers, Lambda & events |
| Storage | S3, EBS, EFS, AWS Backup | images, disks, backups | S3, EBS, EFS & backups |
| Databases and caches | RDS, Aurora, ElastiCache, DynamoDB | PostgreSQL, cache | RDS & Aurora, ElastiCache & DynamoDB |
| Messaging | SQS, SNS, Amazon MQ | order jobs | Queues & messaging |
| Monitoring and audit | CloudWatch, CloudTrail, Config, Cost Explorer, Budgets | metrics, logs, change history, cost | CloudWatch, Audit & cost |
| Security | KMS, Secrets Manager, GuardDuty, Security Hub, Inspector, WAF | keys, passwords, threat detection | Keys, secrets & threats |
| Delivery | CloudFormation, CodeDeploy, ECR, ECS | the pipeline | Deploying to AWS |

Not covered here: analytics, machine learning, IoT, media and game services. If your job ads mention Elasticsearch, the managed OpenSearch Service lives in the analytics category.

## Naming the same service three ways

The same service has three names, and you need all three. Mixing them up is the cause of many "command not found" and "access denied" moments.

| Marketing name | CLI command and API namespace | ARN service and IAM prefix |
|---|---|---|
| Amazon EC2 | `ec2` | `ec2` |
| Amazon S3 | `s3` (high-level) and `s3api` | `s3` |
| Elastic Load Balancing (ALB, NLB) | `elbv2` | `elasticloadbalancing` |
| Amazon SQS | `sqs` | `sqs` |
| AWS Systems Manager | `ssm` | `ssm` |
| Amazon CloudWatch Logs | `logs` | `logs` |
| AWS Identity and Access Management | `iam` | `iam` |
| AWS Security Token Service | `sts` | `sts` |

The Service Authorization Reference lists, for every service, its IAM action prefix and its ARN formats; it is the place to look when you write a policy.

## Choosing compute

Compute is the first real decision in any design. This is the short version; the EC2, Containers and Lambda sections give the details.

| If your workload is... | Start with | Because |
|---|---|---|
| a server you want full control of, or software that is not containerized | **EC2** | you own the OS, patching, scaling |
| containers, and you want AWS to run the hosts | **ECS on Fargate** | no nodes to patch; you define tasks and services |
| containers and you need Kubernetes APIs and tooling | **EKS** | managed control plane, your usual `kubectl` and Helm |
| short event-driven code (file arrives, schedule fires, API call) | **Lambda** | pay per run, no servers |
| a simple web app and you want AWS to do nearly everything | Elastic Beanstalk or App Runner | a higher level of abstraction |

The shop's API and worker are containers, so the course follows the ECS path first, and the EKS modules link to the Kubernetes course.

## Choosing where data goes

| Need | Service | Think of it as |
|---|---|---|
| files, images, backups, static assets | S3 | an unlimited object store behind an HTTP API |
| a disk for one instance | EBS | a network block device, bound to one AZ |
| a shared POSIX filesystem | EFS | NFS that many hosts mount |
| relational data, transactions | RDS or Aurora | managed PostgreSQL, MySQL and others |
| key-value at any scale, little operation | DynamoDB | a managed table service |
| fast reads, sessions, rate limits | ElastiCache | managed Valkey or Redis OSS (and Memcached) |
| jobs between components | SQS | a queue; SNS adds publish-subscribe |

If you already run RabbitMQ, Redis or Grafana yourself, AWS has managed versions (Amazon MQ, ElastiCache, Amazon Managed Grafana). A managed version removes the machines and patching, but not the need to understand the tool.

> **Key idea:** Learn the core services by family and know each one's three names (marketing, CLI, ARN); choose compute and data stores by how much of the stack you want to run yourself.
