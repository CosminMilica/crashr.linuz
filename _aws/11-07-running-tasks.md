---
title: "Running tasks"
order: 7
level: containers
summary: "Operating a live ECS service: opening a shell in a task with ECS Exec, reading why a task stopped, and letting Application Auto Scaling change the task count."
topics: ["ECS Exec", "stopped tasks", "service events", "service auto scaling"]
takeaways:
  - "ECS Exec needs `--enable-execute-command`, `ssmmessages` permissions on the task role, and a task started after the flag was set."
  - "A stopped task keeps its reason: read `stoppedReason` and the container exit code before you guess."
  - "Service events and the stopped-task error say whether the cause is the image, the network, a secret or the app."
  - "Service auto scaling changes `desiredCount` between a minimum and a maximum; target tracking on CPU or memory is the simple start."
  - "Scale-in during a deployment is switched off, so a scaling policy and a rollout do not fight."
---

## A shell in a running task

A task has no SSH. **ECS Exec** gives you a shell (or one command) inside a running container, over AWS Systems Manager. No inbound port opens and no key is needed. Four conditions must hold:

| Condition | How |
|---|---|
| The service or task allows it | `--enable-execute-command` on `create-service`, `update-service` or `run-task` |
| The task role may open the channels | `ssmmessages:CreateControlChannel`, `CreateDataChannel`, `OpenControlChannel`, `OpenDataChannel` |
| The task can reach the service | internet or NAT, or an interface endpoint for `ssmmessages` (see Capacity & network) |
| The task started after the flag was set | existing tasks are not changed; start new ones |

The permissions go on the **task role**, not the execution role, because the agent runs inside the task. The policy is short:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ssmmessages:CreateControlChannel",
        "ssmmessages:CreateDataChannel",
        "ssmmessages:OpenControlChannel",
        "ssmmessages:OpenDataChannel"
      ],
      "Resource": "*"
    }
  ]
}
```

Turn it on for an existing service and replace its tasks, then check that the agent is up before you connect:

```
aws ecs update-service \
  --cluster shop-prod \
  --service api \
  --enable-execute-command \
  --force-new-deployment

aws ecs describe-tasks \
  --cluster shop-prod \
  --tasks 0123456789abcdef0123456789abcdef \
  --query 'tasks[0].[enableExecuteCommand,containers[0].managedAgents[0].lastStatus]'
```

The second value should be `RUNNING` for the managed agent `ExecuteCommandAgent`. Then connect. This needs the Session Manager plugin installed on your machine next to the AWS CLI:

```
aws ecs execute-command \
  --cluster shop-prod \
  --task 0123456789abcdef0123456789abcdef \
  --container api \
  --interactive \
  --command "/bin/sh"
```

Rules to know before you use it on production:

- The command runs as root unless the image changes that, and a task cannot use a read-only root file system with Exec, because the agent writes files.
- Every call is recorded in CloudTrail as `ExecuteCommand`, so access is auditable. For the content of the session, set `executeCommandConfiguration` on the cluster: `logging` of `NONE`, `DEFAULT` or `OVERRIDE`, a KMS key for the session data, and a CloudWatch log group or S3 bucket for the transcript.
- Limit who may call `ecs:ExecuteCommand` in IAM, for example by condition on a cluster or a tag, and deny `ssm:StartSession` on the task ARNs so the same door cannot be opened from the Systems Manager side.
- An idle session ends after 20 minutes.
- Set `initProcessEnabled` in the task definition's Linux parameters so finished Exec processes are reaped and do not pile up as zombies.
- Fargate needs platform version 1.4.0 or later.

An Exec shell is a debugging tool. Do not fix production by hand in it: the next deployment starts from the image again and the change is gone. That is by design.

## Why did the task stop

Most of the time the question is not "how do I get in" but "why is there nothing to get into". A task that failed is not gone: ECS keeps its record. The console lists stopped tasks for about an hour, and `describe-tasks` shows them as long as ECS still has them.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 220" role="img" aria-label="Decision flow for a stopped ECS task. Start with the task stopped reason. If it says CannotPullContainer, check image name, tag, ECR permissions on the execution role and the network path to ECR and S3. If it says ResourceInitializationError, check secrets, the awslogs group and endpoints. If a container has an exit code, read its logs: 137 is a kill and often memory, 1 is the app failing. If the task was fine and stopped by a deployment or scaling event, read service events.">
    <defs><marker id="a1107-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="70" width="150" height="70" rx="8" /><text x="76" y="94">stopped task</text><text x="76" y="114">stoppedReason</text></g>
    <path class="edge" d="M151 92L211 34" marker-end="url(#a1107-head)" />
    <path class="edge" d="M151 100L211 86" marker-end="url(#a1107-head)" />
    <path class="edge" d="M151 110L211 142" marker-end="url(#a1107-head)" />
    <path class="edge" d="M151 118L211 190" marker-end="url(#a1107-head)" />
    <g class="node node--proc"><rect x="211" y="10" width="220" height="48" rx="8" /><text x="321" y="30">CannotPullContainer</text><text x="321" y="46">image or path</text></g>
    <g class="node node--proc"><rect x="211" y="64" width="220" height="48" rx="8" /><text x="321" y="84">ResourceInit error</text><text x="321" y="100">secret, logs, ENI</text></g>
    <g class="node node--proc"><rect x="211" y="118" width="220" height="48" rx="8" /><text x="321" y="138">exit code</text><text x="321" y="154">app crashed or killed</text></g>
    <g class="node node--proc"><rect x="211" y="172" width="220" height="40" rx="8" /><text x="321" y="196">service events</text></g>
    <path class="edge" d="M431 34H481" marker-end="url(#a1107-head)" />
    <path class="edge" d="M431 88H481" marker-end="url(#a1107-head)" />
    <path class="edge" d="M431 142H481" marker-end="url(#a1107-head)" />
    <path class="edge" d="M431 192H481" marker-end="url(#a1107-head)" />
    <g class="node node--ok"><rect x="481" y="10" width="278" height="48" rx="8" /><text x="620" y="38">tag, ECR policy, network path</text></g>
    <g class="node node--ok"><rect x="481" y="64" width="278" height="48" rx="8" /><text x="620" y="92">exec role, endpoints, logs</text></g>
    <g class="node node--ok"><rect x="481" y="118" width="278" height="48" rx="8" /><text x="620" y="146">app logs, memory, health check</text></g>
    <g class="node node--ok"><rect x="481" y="172" width="278" height="40" rx="8" /><text x="620" y="196">deploy, scaling, health, Spot</text></g>
  </svg>
  <figcaption>The stop reason picks the branch: image and network, startup resources, the process itself, or a decision made by the service</figcaption>
</figure>

Read the record:

```
aws ecs describe-tasks \
  --cluster shop-prod \
  --tasks 0123456789abcdef0123456789abcdef \
  --query 'tasks[0].[stopCode,stoppedReason,containers[].[name,exitCode,reason]]'
```

`stopCode` names who stopped it (for example a failed startup, a service scheduler decision, or a user). `stoppedReason` is the text. Common patterns:

| Message starts with | Likely cause | Look at |
|---|---|---|
| `CannotPullContainerError` | wrong image or tag, no pull permission, no route to ECR or its S3 layers | execution role, repository policy, endpoints or NAT |
| `ResourceInitializationError` | cannot fetch a secret, cannot create the log stream, cannot set up the ENI | `secrets` ARNs and execution role, endpoints for Secrets Manager or logs |
| `OutOfMemoryError: Container killed due to memory usage` or exit code 137 | the container went over its memory limit | memory in the task definition, a leak, JVM or Node heap settings |
| `Essential container in task exited` with a code | the app stopped | the container logs |
| `Task failed ELB health checks` | the load balancer marked it unhealthy | health path, port, security groups, grace period |
| `Scaling activity initiated`, `Deployment` | a decision by the service | not a failure |

Two helpers when the task died too quickly to inspect: read the **service events** (the newest messages in `describe-services`, which say things like "unable to place a task" or "has reached a steady state"), and read the container logs in the log group by the stream name prefix, container and task id.

```
aws ecs describe-services \
  --cluster shop-prod \
  --services api \
  --query 'services[0].events[:5].message'
```

If the pattern is "unable to place a task because no container instance met requirements", the problem is capacity, not the app: EC2 capacity is full, or the subnets are out of IPs, or the constraints do not match. Fargate tasks that stay in `PENDING` for long usually have a pull or network problem.

## Changing the task count

A service has a `desiredCount`. **Service auto scaling** is Application Auto Scaling (the same service that scales DynamoDB and Lambda concurrency) changing that number for you. Two calls set it up: register the service as a scalable target with a range, then attach a policy.

```
aws application-autoscaling register-scalable-target \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/shop-prod/api \
  --min-capacity 3 \
  --max-capacity 12

aws application-autoscaling put-scaling-policy \
  --policy-name api-cpu-60 \
  --service-namespace ecs \
  --scalable-dimension ecs:service:DesiredCount \
  --resource-id service/shop-prod/api \
  --policy-type TargetTrackingScaling \
  --target-tracking-scaling-policy-configuration file://cpu.json
```

```json
{
  "TargetValue": 60.0,
  "PredefinedMetricSpecification": {
    "PredefinedMetricType": "ECSServiceAverageCPUUtilization"
  },
  "ScaleOutCooldown": 60,
  "ScaleInCooldown": 300
}
```

Target tracking keeps the metric near the target: it adds tasks when the average is above it, and removes them slowly when it is below. The predefined metrics:

| Metric | Use for |
|---|---|
| `ECSServiceAverageCPUUtilization` | CPU-bound services |
| `ECSServiceAverageMemoryUtilization` | memory-bound services |
| `ALBRequestCountPerTarget` | web services behind an ALB (not with the blue/green strategy) |

Notes that matter in practice:

- CPU and memory averages are a share of the **task size**, so set the task size first and the target second. A task sized much too large never reaches the target.
- A queue worker should scale on **backlog per task** (messages in the queue divided by running tasks), a custom metric built with metric math. The CPU of a worker that is waiting on I/O says little about the queue.
- Scale out fast, scale in slowly: a short out cooldown and a long in cooldown avoid flapping.
- While a deployment runs, scale-in is off, and scale-out can still happen. Do not set `desiredCount` in your infrastructure code after auto scaling is on, or every apply resets it; in Terraform, ignore changes to `desired_count` on the service.
- On EC2 capacity the tasks need instances to land on. Task scaling comes first, and the capacity provider with managed scaling adds instances after it. On Fargate, only the task count matters.

For scaling on a schedule (a sale at 09:00), use the same scalable target with scheduled actions instead of a policy. Section 10 covers the other Auto Scaling flavors.

> **Key idea:** a failed task leaves a stop reason and an exit code, so read them first; use ECS Exec for looking, not fixing, and let target tracking move `desiredCount` while you keep the task size and the scaling range honest.
