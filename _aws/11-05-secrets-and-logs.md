---
title: "Secrets & logs"
order: 5
level: containers
summary: "Finish the task definition: what the execution role needs, injecting secrets from Secrets Manager and Parameter Store, and shipping container logs to CloudWatch with the awslogs driver."
topics: ["execution role", "secrets", "awslogs", "non-blocking logs"]
takeaways:
  - "The execution role serves ECS (pull image, fetch secrets, write logs); the task role serves your code."
  - "`secrets` with `valueFrom` injects a value as an environment variable at start; a rotated secret needs a new task."
  - "Without `awslogs-stream-prefix` the log stream is named after a container ID you cannot trace; use the service name."
  - "Since June 25, 2025 `awslogs` defaults to non-blocking mode: the app never stalls on logging, but a full buffer drops lines."
  - "Log groups keep data forever unless you set a retention period."
---

## Two roles, two jobs

The credential-level difference between the **task role** and the **execution role** is in [Workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}). The short version for a task definition: ECS and Fargate act before and around your container with the execution role, and your code acts with the task role. Both trust the service principal `ecs-tasks.amazonaws.com`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 196" role="img" aria-label="The execution role is used by the ECS or Fargate agent to pull the image from ECR, read secrets from Secrets Manager or Parameter Store and write container logs to CloudWatch Logs. The task role is used by the application code in the container to call services such as S3 and SQS.">
    <defs><marker id="a1105-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="14" width="200" height="64" rx="8" /><text x="101" y="36">ECS / Fargate agent</text><text x="101" y="58">execution role</text></g>
    <path class="edge" d="M201 32L300 20" marker-end="url(#a1105-head)" />
    <path class="edge" d="M201 46L300 74" marker-end="url(#a1105-head)" />
    <path class="edge" d="M201 60L300 128" marker-end="url(#a1105-head)" />
    <g class="node node--muted"><rect x="300" y="2" width="240" height="36" rx="8" /><text x="420" y="20">pull the image: ECR</text></g>
    <g class="node node--muted"><rect x="300" y="56" width="240" height="36" rx="8" /><text x="420" y="74">secrets: SM and SSM</text></g>
    <g class="node node--muted"><rect x="300" y="110" width="240" height="36" rx="8" /><text x="420" y="128">logs: CloudWatch Logs</text></g>
    <g class="node node--proc"><rect x="1" y="120" width="200" height="64" rx="8" /><text x="101" y="142">your code</text><text x="101" y="164">task role</text></g>
    <path class="edge" d="M201 152H580" marker-end="url(#a1105-head)" />
    <g class="node node--ok"><rect x="580" y="134" width="160" height="36" rx="8" /><text x="660" y="152">S3, SQS ...</text></g>
  </svg>
  <figcaption>The agent uses the execution role to prepare the task; the container never sees it. Your code gets only the task role</figcaption>
</figure>

### The execution role

Create it once and share it between services; it holds no application data access. Trust policy, with the confused-deputy conditions AWS recommends:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "ecs-tasks.amazonaws.com" },
      "Action": "sts:AssumeRole",
      "Condition": {
        "ArnLike": { "aws:SourceArn": "arn:aws:ecs:eu-central-1:123456789012:*" },
        "StringEquals": { "aws:SourceAccount": "123456789012" }
      }
    }
  ]
}
```

Attach the AWS managed policy `AmazonECSTaskExecutionRolePolicy`: it covers the ECR pull and the log stream writes. Add an inline policy for what that does not include, scoped to the shop's own secrets:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadShopSecrets",
      "Effect": "Allow",
      "Action": "secretsmanager:GetSecretValue",
      "Resource": "arn:aws:secretsmanager:eu-central-1:123456789012:secret:shop/*"
    },
    {
      "Sid": "ReadShopParameters",
      "Effect": "Allow",
      "Action": "ssm:GetParameters",
      "Resource": "arn:aws:ssm:eu-central-1:123456789012:parameter/shop/*"
    }
  ]
}
```

If a secret is encrypted with your own KMS key (not the default key), add `kms:Decrypt` on that key. The wildcard on the secret name is deliberate: Secrets Manager appends a random six-character suffix to the ARN. A secret in a different account also needs a resource policy that allows the role.

The **task role** is a normal IAM role with the narrowest policy your code needs (read the images bucket, send to the order queue). It follows the least-privilege rules of the IAM section, and one role per service is the rule.

## Passing secrets

Never put a password in `environment`: it sits in plain text in the task definition, visible to everyone who may read task definitions. Use `secrets` and reference the secret instead.

```json
{
  "name": "api",
  "image": "123456789012.dkr.ecr.eu-central-1.amazonaws.com/shop/api:1.4.2",
  "essential": true,
  "environment": [
    { "name": "ORDER_QUEUE_URL", "value": "https://sqs.eu-central-1.amazonaws.com/123456789012/order-jobs" }
  ],
  "secrets": [
    {
      "name": "DATABASE_URL",
      "valueFrom": "arn:aws:secretsmanager:eu-central-1:123456789012:secret:shop/db-AbCdEf:url::"
    },
    {
      "name": "FEATURE_FLAGS",
      "valueFrom": "arn:aws:ssm:eu-central-1:123456789012:parameter/shop/flags"
    }
  ]
}
```

At task start, the agent reads each value with the execution role and sets it as an environment variable of the container. The `valueFrom` of a Secrets Manager secret has the shape `secret-arn:json-key:version-stage:version-id`; leave the last two empty (the two trailing colons above) to get the `AWSCURRENT` version, and give a JSON key to pick one field out of a JSON secret. Within the same Region you may use the secret's name instead of the full ARN; across Regions you must use the full ARN.

| Source | Pick it for |
|---|---|
| Secrets Manager | passwords and keys that rotate, generated secrets, secrets shared across accounts |
| Parameter Store `SecureString` | configuration and simple secrets, no rotation needed |

Both encrypt with KMS. The comparison and the rotation setup are in the Keys, secrets & threats section.

What to remember:

- The value is read **once, when the task starts**. After a secret rotates, running tasks keep the old value. Start new tasks: `aws ecs update-service --cluster shop-prod --service api --force-new-deployment`. Design for this: rotate in two phases so that both values work for a while.
- Environment variables are visible to the process, to child processes, to crash dumps and to anyone who can run `ECS Exec` in the container. A secret that the application reads itself with the SDK and the task role, at the moment it needs it, can be refreshed without a restart and never lands in the environment. Choose that for rotating credentials, at the cost of a little code.
- A private-subnet task needs a network path to Secrets Manager or Systems Manager, as the previous module showed. A missing one ends in a `ResourceInitializationError` before your container starts.
- Non-secret configuration can come from `environment`, or from an environment file in S3 (`environmentFiles`).

Do not bake secrets into the image either: the layers are readable by everyone who can pull. The container-side view of this is in [App flaws & secrets]({{ site.baseurl }}{% link _ctr/04-04-app-flaws-and-secrets.md %}).

## Logs with awslogs

A container's standard output and standard error are its logs. The `awslogs` log driver sends them to a CloudWatch Logs group, using the execution role. There is nothing to install.

```
"logConfiguration": {
  "logDriver": "awslogs",
  "options": {
    "awslogs-group": "/ecs/shop-api",
    "awslogs-region": "eu-central-1",
    "awslogs-stream-prefix": "api"
  }
}
```

| Option | Meaning |
|---|---|
| `awslogs-group` | the log group; it must exist, unless you also set `awslogs-create-group` to `true` (then the execution role needs `logs:CreateLogGroup`) |
| `awslogs-region` | the Region of the group; it may differ from the task's, to collect all logs in one place |
| `awslogs-stream-prefix` | makes each stream `prefix/container-name/task-id`; without it the stream is named after a Docker container ID that you cannot map back to a service |
| `awslogs-multiline-pattern`, `awslogs-datetime-format` | join stack traces into one event (one of the two, never both; it costs some CPU) |
| `mode` | `non-blocking` or `blocking` |
| `max-buffer-size` | buffer size for `non-blocking` mode |

Create the group in your infrastructure code, with a retention period. A log group keeps events **forever** by default and you pay for storage every month, so set something like 30 or 90 days, and ship long-term copies somewhere cheaper if the audit rules demand them.

### Blocking or non-blocking

If the log pipeline is slow or broken, `blocking` mode makes the application's write to stdout block, so a logging outage can freeze the service. `non-blocking` keeps the application running and buffers lines in memory; when the buffer is full, lines are dropped. Since 25 June 2025 the default is `non-blocking`, and you can set a Region-wide default with the `defaultLogDriverMode` account setting. Pick `blocking` only when losing a line is worse than stalling, for example audit logs. In non-blocking mode, make sure the task memory leaves room for the buffer.

### Reading and moving logs

Use the CloudWatch Logs tools to look at them; the CLI has a live tail:

```
aws logs tail /ecs/shop-api --follow --since 10m
```

CloudWatch Logs, Logs Insights queries and metric filters are covered in the CloudWatch section. If your logs belong in Grafana Loki or an ELK stack instead, the `awsfirelens` driver routes them through a Fluent Bit sidecar to those destinations, and the shape of structured logs is in [Logs model]({{ site.baseurl }}{% link _obs/04-04-logs-model.md %}). Write one JSON object per line to stdout; it is the easiest format for any of these.

> **Key idea:** the execution role lets ECS prepare and log, secrets arrive as environment variables once at start through `valueFrom`, and `awslogs` with a stream prefix, a retention period and the default non-blocking mode gives you a log trail that cannot freeze the service.
