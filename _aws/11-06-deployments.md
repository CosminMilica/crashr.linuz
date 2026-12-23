---
title: "Deployments"
order: 6
level: containers
summary: "How an ECS service replaces tasks: the minimum and maximum percent, health signals, the circuit breaker and alarms for automatic rollback, and the built-in blue/green, linear and canary strategies."
topics: ["rolling update", "circuit breaker", "blue/green", "force new deployment"]
takeaways:
  - "Rolling updates are paced by `minimumHealthyPercent` (default 100) and `maximumPercent` (default 200) of `desiredCount`."
  - "Turn on the deployment circuit breaker with rollback: a deployment whose tasks keep failing is rolled back automatically."
  - "`healthCheckGracePeriodSeconds` stops slow-starting tasks from being killed by their first failed load balancer check."
  - "Blue/green, linear and canary run the new revision beside the old one, test it, and shift traffic through load balancer listener rules."
  - "ECS pins a tag to a digest when a deployment starts; re-pushing the tag does not change running tasks."
---

## What a deployment is

You change a service by giving it a different task definition revision (or other settings that need new tasks). ECS creates a **service revision** and a **deployment** that moves the service from the old revision to the new one. The deployment is `IN_PROGRESS` until the new tasks are healthy and the old ones are gone. Then it is `COMPLETED`. If it fails and a rollback is configured, ECS starts a deployment back to the last completed one.

Choose the **strategy** per service. `ROLLING` is the default; `BLUE_GREEN`, `LINEAR` and `CANARY` are the newer built-in strategies that use a load balancer or Service Connect to shift traffic. The older CodeDeploy-driven blue/green and a pipeline that deploys from Jenkins are the subject of the Deploying to AWS section.

A typical deployment from a pipeline is three steps:

```
aws ecs register-task-definition --cli-input-json file://taskdef.json

aws ecs update-service \
  --cluster shop-prod \
  --service api \
  --task-definition shop-api:8

aws ecs wait services-stable --cluster shop-prod --services api
```

`wait services-stable` polls every 15 seconds and gives up after 40 tries (10 minutes), then exits with an error, so a stuck deployment turns the pipeline red. After it, read the deployment status to see whether the service is stable on the new revision or was rolled back:

```
aws ecs describe-services \
  --cluster shop-prod \
  --services api \
  --query 'services[0].deployments[].[status,rolloutState,taskDefinition]' \
  --output text
```

## Rolling update

In a rolling update, ECS starts new tasks, waits until they are healthy, then stops old ones, in rounds. Two percentages of `desiredCount` set the pace:

| Setting | Default | Meaning |
|---|---|---|
| `minimumHealthyPercent` | 100 | the floor of running, healthy tasks during the deployment (rounded up) |
| `maximumPercent` | 200 | the ceiling of tasks in `RUNNING` or `PENDING` (rounded down) |

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="A bar chart on an axis from 0 to 8 tasks for a service with desired count 4. With minimum 100 and maximum 200 percent the number of tasks ranges from 4 to 8. With minimum 100 and maximum 125 percent it ranges from 4 to 5. With minimum 50 and maximum 100 percent it ranges from 2 to 4.">
    <text class="edge-label" x="60" y="22">min / max</text>
    <path class="edge" d="M150 36H750" />
    <path class="edge" d="M150 30V42M225 30V42M300 30V42M375 30V42M450 30V42M525 30V42M600 30V42M675 30V42M750 30V42" />
    <text class="edge-label" x="150" y="18">0</text>
    <text class="edge-label" x="300" y="18">2</text>
    <text class="edge-label" x="450" y="18">4 (desired)</text>
    <text class="edge-label" x="600" y="18">6</text>
    <text class="edge-label" x="750" y="18">8</text>
    <g class="node node--muted"><rect x="1" y="58" width="130" height="36" rx="8" /><text x="66" y="76">100% / 200%</text></g>
    <g class="node node--ok"><rect x="450" y="58" width="300" height="36" rx="8" /><text x="600" y="76">4 to 8 tasks: fast</text></g>
    <g class="node node--muted"><rect x="1" y="108" width="130" height="36" rx="8" /><text x="66" y="126">100% / 125%</text></g>
    <g class="node node--ok"><rect x="450" y="108" width="75" height="36" rx="8" /><text x="487" y="126">4-5</text></g>
    <text class="edge-label" x="650" y="130">one task at a time</text>
    <g class="node node--muted"><rect x="1" y="158" width="130" height="36" rx="8" /><text x="66" y="176">50% / 100%</text></g>
    <g class="node node--call"><rect x="300" y="158" width="150" height="36" rx="8" /><text x="375" y="176">2 to 4</text></g>
    <text class="edge-label" x="600" y="180">no spare capacity needed</text>
  </svg>
  <figcaption>For four desired tasks: the bar shows how many tasks may exist during the deployment. Left of the desired line means fewer healthy tasks than wanted</figcaption>
</figure>

| Setting pair | Behaviour | Use when |
|---|---|---|
| 100 / 200 (default) | starts a full second set, then removes the old one; no loss of capacity | you have headroom and want speed |
| 100 / 125 or less | replaces a few tasks at a time, never below the desired count | you pay for extra capacity per task, or Spot is scarce |
| 50 / 100 | stops half first, then starts new ones in the freed room | the cluster is full or tasks are idle; capacity dips |

The scheduler must be able to start or stop at least one task: with a desired count of 2 and settings 100 / 100, nothing can move and the deployment is stuck. On Fargate there is no cluster to fill, so the default is fine. On EC2 capacity the instances need room for the extra tasks or must scale out first.

### Health: what "healthy" means

A new task counts as healthy when it passes the checks you configured: the **load balancer target health check** (the target group of the service), the **container health check** in the task definition (default interval 30 seconds, timeout 5, three retries, optional `startPeriod`), or Cloud Map service checks. Without any, a task is healthy once its essential container runs, so a crashing app can slip through. Two tuning rules:

- Set `healthCheckGracePeriodSeconds` on a service with a load balancer. It tells the scheduler to ignore unhealthy results for that many seconds after a task starts. The default is 0, so an app that needs 40 seconds to warm up is replaced again and again until the deployment fails.
- Keep the health endpoint cheap and local, like the readiness probe advice in [Probe design]({{ site.baseurl }}{% link _k8s/06-05-probe-design.md %}): a check that calls the database turns a database blip into a full restart.

A service definition for the shop API with a load balancer, the grace period and the circuit breaker:

```json
{
  "cluster": "shop-prod",
  "serviceName": "api",
  "taskDefinition": "shop-api:7",
  "desiredCount": 3,
  "capacityProviderStrategy": [
    { "capacityProvider": "FARGATE", "weight": 1 }
  ],
  "networkConfiguration": {
    "awsvpcConfiguration": {
      "subnets": ["subnet-0abc123def456789a", "subnet-0abc123def456789b"],
      "securityGroups": ["sg-0abc123def456789a"],
      "assignPublicIp": "DISABLED"
    }
  },
  "loadBalancers": [
    {
      "targetGroupArn": "arn:aws:elasticloadbalancing:eu-central-1:123456789012:targetgroup/shop-api/0123456789abcdef",
      "containerName": "api",
      "containerPort": 8080
    }
  ],
  "healthCheckGracePeriodSeconds": 60,
  "deploymentConfiguration": {
    "minimumHealthyPercent": 100,
    "maximumPercent": 200,
    "deploymentCircuitBreaker": { "enable": true, "rollback": true }
  }
}
```

```
aws ecs create-service --cli-input-json file://service.json
```

## Failing safely

A rolling deployment of a broken revision does not undo itself by default: it keeps trying and the old tasks keep serving. Two detectors fail the deployment and optionally roll back to the last `COMPLETED` revision. You can use one or both, and either can trigger.

| Detector | Fails the deployment when | Best for |
|---|---|---|
| **Circuit breaker** | too many new tasks fail to start or fail their health checks | tasks that cannot start: bad image, missing secret, crash on boot |
| **CloudWatch alarms** | an alarm you named goes into ALARM during the deployment and bake time | application symptoms: error rate, latency |

The circuit breaker counts failures in two stages: first, tasks that never reach `RUNNING`; once one is running, tasks replaced because of failed load balancer, Cloud Map or container health checks. By default it counts consecutive failures, resetting when a task becomes healthy (`resetOnHealthyTask: true`), and the threshold is 50% of the desired count, but never less than 3 or more than 200. You can change it to a fixed `COUNT` or a bounded or unbounded percentage:

```
"deploymentCircuitBreaker": {
  "enable": true,
  "rollback": true,
  "thresholdConfiguration": { "type": "COUNT", "value": 5 }
}
```

Rollback needs an earlier deployment in the `COMPLETED` state. If there is none (the first deployment of a service), the failed deployment just stalls, and a second failure right after a rollback has nothing to go back to until the rollback completes. Watch the event `SERVICE_DEPLOYMENT_FAILED` in EventBridge to be paged when it happens.

**Early success criteria** let ECS call a rolling deployment complete once a chosen percentage of new tasks is healthy, with old-task cleanup either blocking or deferred. After completion neither the circuit breaker nor alarms roll back. It helps services with long-lived connections or slow-starting GPUs.

## Blue/green, linear and canary

A rolling update mixes old and new tasks behind the same target group, so users meet both versions and a rollback means another rolling update. The built-in **blue/green** strategy keeps two full copies: the **blue** revision serves production while ECS starts the **green** revision beside it.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 200" role="img" aria-label="Blue/green deployment with an application load balancer. Production traffic goes to the blue target group while ECS starts green tasks in the alternate target group. A test listener rule sends test requests to green. When green is healthy, the production listener rule shifts all traffic to green. During bake time both run, then blue is stopped, or traffic returns to blue on a rollback.">
    <defs><marker id="a1106-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="66" width="120" height="56" rx="8" /><text x="61" y="86">users</text><text x="61" y="106">+ testers</text></g>
    <path class="edge" d="M121 94H221" marker-end="url(#a1106-head)" />
    <g class="node node--call"><rect x="221" y="56" width="170" height="76" rx="8" /><text x="306" y="78">ALB</text><text x="306" y="98">prod rule</text><text x="306" y="118">test rule</text></g>
    <path class="edge" d="M391 78L481 36" marker-end="url(#a1106-head)" />
    <text class="edge-label" x="430" y="46">100%</text>
    <path class="edge" d="M391 112L481 154" marker-end="url(#a1106-head)" />
    <text class="edge-label" x="444" y="150">test, then 100%</text>
    <g class="node node--proc"><rect x="481" y="14" width="258" height="44" rx="8" /><text x="610" y="36">blue: shop-api:7</text></g>
    <g class="node node--ok"><rect x="481" y="134" width="258" height="44" rx="8" /><text x="610" y="156">green: shop-api:8</text></g>
    <text class="edge-label" x="610" y="94">bake time: both run, then blue stops</text>
  </svg>
  <figcaption>Production keeps going to blue until green is healthy and tested; the switch is a change of listener rule, and so is the way back</figcaption>
</figure>

What you configure: two target groups (target type `ip`), an Application or Network Load Balancer with a listener rule for production traffic and, optionally, a rule for test traffic (a header, a path or a separate port), and an IAM role that lets ECS edit those rules. Service Connect and VPC Lattice can shift traffic too. In the service definition:

```json
{
  "loadBalancers": [
    {
      "targetGroupArn": "arn:aws:elasticloadbalancing:eu-central-1:123456789012:targetgroup/shop-api-blue/0123456789abcdef",
      "containerName": "api",
      "containerPort": 8080,
      "advancedConfiguration": {
        "alternateTargetGroupArn": "arn:aws:elasticloadbalancing:eu-central-1:123456789012:targetgroup/shop-api-green/fedcba9876543210",
        "productionListenerRule": "arn:aws:elasticloadbalancing:eu-central-1:123456789012:listener-rule/app/shop/0123456789abcdef/0123456789abcdef/0123456789abcdef",
        "roleArn": "arn:aws:iam::123456789012:role/shop-ecs-elb"
      }
    }
  ],
  "deploymentConfiguration": {
    "strategy": "BLUE_GREEN",
    "bakeTimeInMinutes": 5,
    "maximumPercent": 200,
    "minimumHealthyPercent": 100
  }
}
```

| Strategy | Traffic shift | Extra settings |
|---|---|---|
| `BLUE_GREEN` | all at once, after the test phase | `bakeTimeInMinutes` |
| `LINEAR` | equal steps | `stepPercent` (3.0 to 100.0), `stepBakeTimeInMinutes` (0 to 1440) |
| `CANARY` | a small share first, then the rest | `canaryPercent`, `canaryBakeTimeInMinutes` |

The deployment moves through **lifecycle stages**: scale up the green tasks, shift test traffic, shift production traffic, bake, clean up. You may attach **lifecycle hooks** to the stages: a Lambda function that runs your tests and approves or fails the stage, or a pause that waits until a person calls `ContinueServiceDeployment`. Alarms and the circuit breaker watch the deployment and the bake time, and a rollback is a traffic shift back to blue, which is fast because blue is still running until the bake time ends.

The price is capacity: for a while you run both revisions, up to double the tasks. Both revisions must also work against the same database and queues, so schema changes follow the expand and contract pattern from the [deployments module of the CI/CD course]({{ site.baseurl }}{% link _cicd/12-05-deployments.md %}). For a service without a load balancer ("headless", like a queue worker), the strategy replaces tasks but does not manage traffic. Target tracking on `ALBRequestCountPerTarget` is not available with blue/green.

## Tags, digests and `force-new-deployment`

When a deployment starts, ECS resolves each image tag in the task definition to a **digest** using the first task it launches, and then starts all the other tasks (and all future ones from the same revision) from that digest. This is on by default and controlled per container by `versionConsistency`. Consequences:

- Running tasks are never updated by a push. A new push of the same tag changes nothing until a new deployment starts.
- To make a service pick up a re-pushed tag, run `aws ecs update-service --force-new-deployment`. That is a workaround for mutable tags; the clean pattern is **immutable tags and a new task definition revision for every release**, as the Registry module recommends.
- Resolution of digests for sidecars managed by ECS itself (Service Connect, the GuardDuty agent) is not captured.
- A service with desired count 0 has no digest until it has run once.

`--force-new-deployment` also restarts tasks to pick up a rotated secret, a refreshed AMI on EC2 capacity, or a changed capacity provider strategy.

## Rolling back by hand

Rollback with the circuit breaker is automatic. By hand, point the service at the previous revision. Because revisions are immutable and the image is in ECR (with a lifecycle policy that keeps enough releases), this is a normal deployment:

```
aws ecs update-service --cluster shop-prod --service api --task-definition shop-api:7
```

> **Key idea:** a deployment is paced by minimum and maximum percent, judged by health checks, and undone by the circuit breaker or alarms; when you want to test before users see a version, blue/green and canary keep the old revision alive until the bake time says it is safe.
