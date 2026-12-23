---
title: "Capacity & network"
order: 4
level: containers
summary: "Where ECS tasks run and how they connect: Fargate, Managed Instances and EC2 capacity providers, base and weight strategies with Spot, task sizes, awsvpc networking and the endpoints a private task needs."
topics: ["Fargate", "capacity provider", "awsvpc", "VPC endpoints"]
takeaways:
  - "A capacity provider strategy splits tasks by `base` (a fixed minimum on one provider) and `weight` (the ratio for the rest)."
  - "Fargate Spot is cheaper but can stop a task with a two-minute warning; ECS does not replace it with on-demand capacity."
  - "Fargate gives each task its own kernel and network interface; EC2 and Managed Instances share the host between tasks."
  - "In `awsvpc` mode every task has an ENI and security groups; load balancer target groups must use target type `ip`."
  - "A task in a private subnet needs NAT or endpoints for ECR (`ecr.api`, `ecr.dkr`, S3 gateway), logs and secrets."
---

## Three kinds of capacity

A task needs a machine to run on. ECS separates the scheduler from the **capacity**, and you pick the capacity per service.

| Capacity | Who runs the hosts | Isolation | Pick it when |
|---|---|---|---|
| **Fargate** | AWS, you never see a host | every task gets its own kernel, CPU, memory and network interface | default choice: no servers to patch or size |
| **Managed Instances** | AWS runs EC2 instances for you (patching, scaling, replacement) | tasks share a host, so containers are not a hard boundary | you need GPUs, a specific instance family, big memory, or lower cost than Fargate at steady load |
| **EC2 with an Auto Scaling group** | you: AMI, patching, scaling | tasks share a host | you need full control of the host or a custom AMI |

Managed Instances is the newer middle path, and the ECS documentation now names it the recommended default for most new workloads. It runs a locked-down Bottlerocket OS with no SSH, packs several tasks on one instance, and drains and replaces every instance after 14 days. ECS Anywhere (your own servers as capacity) exists too; it is out of scope here.

For the self-run option, the Auto Scaling group is the one from the Auto Scaling section, wrapped as an ECS capacity provider with **managed scaling**: ECS raises and lowers the group's size to fit the tasks that are waiting. You then own the patching of those instances, and the EC2 and Auto Scaling sections apply in full.

A task definition says which capacity it is allowed on with `requiresCompatibilities`. A definition that lists both `FARGATE` and `MANAGED_INSTANCES` can move between them later.

### Fargate task sizes

Fargate bills for the CPU and memory of the task, not of the containers, and only fixed pairs are allowed. Container-level values must fit inside the task total.

| CPU (units) | Memory |
|---|---|
| 256 (0.25 vCPU) | 512 MiB, 1 GB, 2 GB |
| 512 (0.5 vCPU) | 1 GB to 4 GB |
| 1024 (1 vCPU) | 2 GB to 8 GB |
| 2048 (2 vCPU) | 4 GB to 16 GB |
| 4096 (4 vCPU) | 8 GB to 30 GB |
| 8192 and 16384 | 16 GB to 120 GB, in steps (Linux, platform 1.4.0 or later) |

Size from measurements, not guesses: set the task to the observed peak of memory plus headroom, because a container that exceeds its memory limit is killed. A container's `cpu` is a share, not a hard cap, while `memory` is a hard limit. Fargate tasks also get ephemeral storage for scratch files; it disappears with the task.

## Capacity provider strategy

Providers are attached to the cluster; a service (or `run-task`) then names a **strategy**. `FARGATE` and `FARGATE_SPOT` already exist in every cluster. Each strategy item has two numbers:

| Field | Meaning |
|---|---|
| `base` | the minimum number of tasks to put on this provider first; only one provider in a strategy may have a base |
| `weight` | the share of the remaining tasks; weights are relative, and a weight of 0 means "never use for the rest" |

At least one provider must have a weight above zero. A strategy can hold up to 20 providers but cannot mix provider types: Fargate with Fargate Spot is fine, Fargate with an EC2 group is not. A cluster may have a default strategy that applies when a service names no launch type or strategy.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 150" role="img" aria-label="Six desired tasks with a strategy of base 2 on FARGATE, then weight 1 for FARGATE and weight 3 for FARGATE_SPOT. The first two tasks go to FARGATE because of the base. The remaining four are split one to three: one more on FARGATE and three on FARGATE_SPOT.">
    <rect x="1" y="6" width="236" height="22" rx="6" fill="none" stroke="#7d8590" stroke-dasharray="4 3" />
    <text class="edge-label" x="119" y="18">base 2</text>
    <rect x="245" y="6" width="454" height="22" rx="6" fill="none" stroke="#7d8590" stroke-dasharray="4 3" />
    <text class="edge-label" x="472" y="18">remaining 4, weights 1 : 3</text>
    <g class="node node--ok"><rect x="1" y="40" width="110" height="44" rx="8" /><text x="56" y="62">FARGATE</text></g>
    <g class="node node--ok"><rect x="127" y="40" width="110" height="44" rx="8" /><text x="182" y="62">FARGATE</text></g>
    <g class="node node--ok"><rect x="245" y="40" width="110" height="44" rx="8" /><text x="300" y="62">FARGATE</text></g>
    <g class="node node--call"><rect x="371" y="40" width="102" height="44" rx="8" /><text x="422" y="62">SPOT</text></g>
    <g class="node node--call"><rect x="489" y="40" width="102" height="44" rx="8" /><text x="540" y="62">SPOT</text></g>
    <g class="node node--call"><rect x="607" y="40" width="92" height="44" rx="8" /><text x="653" y="62">SPOT</text></g>
    <text class="edge-label" x="350" y="112">3 on demand, 3 on Spot: a Spot reclaim never takes the whole service</text>
  </svg>
  <figcaption>Desired count 6 with <code>base=2</code> on FARGATE and weights 1 and 3: the base is placed first, then the rest is shared by weight</figcaption>
</figure>

```
aws ecs put-cluster-capacity-providers \
  --cluster shop-prod \
  --capacity-providers FARGATE FARGATE_SPOT \
  --default-capacity-provider-strategy capacityProvider=FARGATE,weight=1
```

A strategy for the order worker, which tolerates interruptions better than the API:

```
aws ecs update-service \
  --cluster shop-prod \
  --service worker \
  --capacity-provider-strategy \
    capacityProvider=FARGATE,base=1,weight=1 \
    capacityProvider=FARGATE_SPOT,weight=3 \
  --force-new-deployment
```

**Fargate Spot** runs on spare capacity at a discount. When AWS needs the capacity back it sends a two-minute warning: an EventBridge task state change event and `SIGTERM` to the task. Rules for using it:

- Run only work that can stop at any moment: queue workers whose messages become visible again, batch jobs that retry.
- Set `stopTimeout` (up to 120 seconds) and handle `SIGTERM`, or the container gets `SIGKILL` and may lose data.
- Keep a `base` on regular Fargate so that a Spot shortage does not take the service to zero. If Spot capacity is short, ECS keeps retrying; it never falls back to on-demand by itself.

Changing a service from one provider type to another, or from a launch type to a strategy, is supported through `update-service` with a new deployment. Changing directly from the EC2 launch type to the Fargate launch type is not.

## Task networking: awsvpc

On Fargate the only network mode is `awsvpc`. On EC2 and Managed Instances you should use it too. Each task gets its own **elastic network interface** (ENI) in a subnet of your VPC, with a private IP address, its own security groups, and visibility in VPC Flow Logs. Containers of one task share that interface and talk to each other over `localhost`. Fargate manages the ENI and you cannot touch it.

You choose the placement when you create the service:

```
--network-configuration "awsvpcConfiguration={subnets=[subnet-0abc123def456789a,subnet-0abc123def456789b],securityGroups=[sg-0abc123def456789a],assignPublicIp=DISABLED}"
```

| Setting | Rule |
|---|---|
| `subnets` | up to 16; use at least two in different AZs for a service |
| `securityGroups` | up to 5; use one for tasks and allow the load balancer's group on the task port, as in the security groups module of the Securing & connecting VPCs section |
| `assignPublicIp` | only meaningful in a public subnet; tasks in private subnets stay private |
| Load balancer | ALB and NLB only, and the target group type must be `ip`, because the target is the task's interface, not an instance |

Two limits to remember on EC2 capacity: an instance can attach only as many ENIs as its type allows, which caps the number of `awsvpc` tasks per instance (the `awsvpcTrunking` account setting raises it for supported instance types). Fargate has no such cap. A task's IP address is gone when the task is gone, so use the service's load balancer or Service Connect, never a fixed task IP.

### How a private task reaches AWS

When a task starts, it must **pull the image**, fetch secrets and open its log stream before your code runs. A task in a private subnet needs a path for each of these. There are two ways to give it one.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 232" role="img" aria-label="A task with its own network interface in a private subnet. Traffic from the application load balancer reaches it on the container port. For starting up it reaches ECR API and ECR Docker interface endpoints, an S3 gateway endpoint for image layers, a CloudWatch Logs endpoint and optionally Secrets Manager. Without endpoints the same calls leave through a NAT gateway.">
    <defs><marker id="a1104-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="86" width="120" height="56" rx="8" /><text x="61" y="106">ALB</text><text x="61" y="126">public</text></g>
    <path class="edge" d="M121 114H221" marker-end="url(#a1104-head)" />
    <text class="edge-label" x="171" y="102">:8080</text>
    <g class="node node--proc"><rect x="221" y="76" width="170" height="76" rx="8" /><text x="306" y="98">task ENI</text><text x="306" y="118">private subnet</text><text x="306" y="138">sg-task</text></g>
    <path class="edge" d="M391 100L451 24" marker-end="url(#a1104-head)" />
    <path class="edge" d="M391 108L451 76" marker-end="url(#a1104-head)" />
    <path class="edge" d="M391 120L451 128" marker-end="url(#a1104-head)" />
    <path class="edge" d="M391 132L451 180" marker-end="url(#a1104-head)" />
    <g class="node node--ok"><rect x="451" y="6" width="288" height="36" rx="8" /><text x="595" y="24">ecr.api + ecr.dkr (interface)</text></g>
    <g class="node node--ok"><rect x="451" y="58" width="288" height="36" rx="8" /><text x="595" y="76">s3 (gateway): image layers</text></g>
    <g class="node node--ok"><rect x="451" y="110" width="288" height="36" rx="8" /><text x="595" y="128">logs (interface)</text></g>
    <g class="node node--call"><rect x="451" y="162" width="288" height="36" rx="8" /><text x="595" y="180">secrets + ssm (interface)</text></g>
    <text class="edge-label" x="370" y="222">or: default route 0.0.0.0/0 to a NAT gateway for all of it</text>
  </svg>
  <figcaption>The startup path of a private task: the ECR image comes from two ECR endpoints plus S3, because layers are stored in S3</figcaption>
</figure>

| Path | For | Cost shape |
|---|---|---|
| Public subnet with a public IP | quick tests | no NAT, but the task is on the internet |
| Private subnet with a **NAT gateway** | easiest; reaches everything | hourly plus per GB processed, and image pulls are large |
| Private subnet with **VPC endpoints** | locked-down production | hourly per endpoint per AZ plus per GB; the S3 gateway endpoint is free |

For image pulls from ECR you need `ecr.api` and `ecr.dkr` (interface endpoints) and the S3 gateway endpoint. Add the CloudWatch Logs endpoint for the `awslogs` driver and the Secrets Manager or Systems Manager endpoints if the task definition injects secrets from them. The endpoint's security group must accept HTTPS from the task's security group. ECS Exec needs the `ssmmessages` endpoint. Endpoint types and their policies are explained in the Securing & connecting VPCs section, and the NAT gateway in the VPC basics section.

> **Note:** a pull-through cache still needs a route to the internet for the very first pull of an image, even with ECR endpoints in place.

You can also restrict a Fargate task execution role to a given VPC or endpoint with the condition keys `aws:SourceVpc` and `aws:SourceVpce`, so a stolen role cannot pull images from elsewhere.

When a task fails during startup, the stopped reason names the step: `CannotPullContainerError` for the image, `ResourceInitializationError` for secrets, logs or other startup calls. The Running tasks module shows how to read it, and the usual cause of both in a private subnet is a missing path from the table above.

> **Key idea:** pick Fargate unless you need a host feature, split services between on-demand and Spot with `base` and `weight`, and treat every task as a VPC citizen with its own interface, security group and a startup path to ECR, logs and secrets.
