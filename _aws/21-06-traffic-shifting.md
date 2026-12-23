---
title: "Traffic shifting"
order: 6
level: deploying
summary: "CodeDeploy for ECS and Lambda: two target groups with a production and a test listener, AppSpec hooks that validate before users arrive, canary and linear shifts, alarms that roll back, and how it compares with ECS built-in blue/green."
topics: ["CodeDeploy ECS", "canary", "linear", "lifecycle hooks"]
takeaways:
  - "CodeDeploy for ECS needs a service with the `CODE_DEPLOY` controller, a load balancer, two target groups and a production listener; a test listener is optional."
  - "The hook order is BeforeInstall, AfterInstall, AfterAllowTestTraffic, BeforeAllowTraffic, AfterAllowTraffic; a failed hook rolls back."
  - "Predefined shifts are canary (10 percent, then the rest after 5 or 15 minutes for ECS) and linear (10 percent every 1 or 3 minutes)."
  - "A hook function must report `Succeeded` or `Failed` to CodeDeploy within one hour, or the deployment fails."
  - "AWS now recommends ECS built-in blue/green for new services; keep CodeDeploy where you already use it or need its Lambda shifting."
---

## When to use it

The [Deployments]({{ site.baseurl }}{% link _aws/11-06-deployments.md %}) module of the ECS section ends with the built-in blue/green, linear and canary strategies of ECS itself. Those are what AWS recommends for ECS services today. The older way is to hand the service to CodeDeploy, and many services still run that way. For **Lambda**, CodeDeploy is the way to get automatic canaries with alarms. This module covers both, so you can read an existing setup and choose.

| | ECS built-in blue/green | CodeDeploy blue/green (ECS) |
|---|---|---|
| Service setting | deployment controller `ECS`, strategy in the service | deployment controller `CODE_DEPLOY`, set when the service is created |
| What the deployment object is | a service revision | a task set |
| Where hooks are defined | in the service configuration | in the AppSpec file, so they can change per deployment |
| How a hook reports | by its return value, and it may say "in progress" | by calling CodeDeploy, once, within one hour |
| Start a deployment with | `update-service` | `create-deployment` |

## ECS with CodeDeploy

The service sits behind an Application Load Balancer (or Network Load Balancer, which supports only all-at-once). CodeDeploy needs a **production listener**, an optional **test listener**, and **two target groups**. It starts the new tasks as a **replacement task set** behind the idle target group, lets you test them through the test listener, and then moves the production listener.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 746 194" role="img" aria-label="Users reach the load balancer on the production listener, which first points at target group A holding the blue tasks of revision 7. A smoke test hook reaches the test listener, which points at target group B holding the green tasks of revision 8. After the tests pass, CodeDeploy moves the production listener to target group B, at once, or in canary or linear steps. The blue tasks are terminated after a wait time.">
    <defs><marker id="a2106-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="22" width="120" height="44" rx="8" /><text x="61" y="44">users</text></g>
    <g class="node node--proc"><rect x="1" y="136" width="150" height="44" rx="8" /><text x="76" y="158">smoke test</text></g>
    <g class="node node--call"><rect x="200" y="14" width="180" height="60" rx="8" /><text x="290" y="44">prod listener</text></g>
    <g class="node node--call"><rect x="200" y="128" width="180" height="60" rx="8" /><text x="290" y="158">test listener</text></g>
    <path class="edge" d="M121 44H200" marker-end="url(#a2106-head)" />
    <path class="edge" d="M151 158H200" marker-end="url(#a2106-head)" />
    <g class="node node--proc"><rect x="540" y="16" width="202" height="56" rx="8" /><text x="641" y="38">blue: api:7 tasks</text><text x="641" y="58">target group A</text></g>
    <g class="node node--ok"><rect x="540" y="130" width="202" height="56" rx="8" /><text x="641" y="152">green: api:8 tasks</text><text x="641" y="172">target group B</text></g>
    <path class="edge" d="M380 44H540" marker-end="url(#a2106-head)" />
    <text class="edge-label" x="460" y="36">prod, at first</text>
    <path class="edge" d="M360 74V101H641V130" marker-end="url(#a2106-head)" />
    <text class="edge-label" x="500" y="94">prod, after the shift</text>
    <path class="edge" d="M380 158H540" marker-end="url(#a2106-head)" />
    <text class="edge-label" x="460" y="150">test traffic</text>
  </svg>
  <figcaption>Green runs beside blue and is tested through its own listener; production moves only when the hooks pass</figcaption>
</figure>

Building blocks, in the order you create them:

1. The load balancer, the two target groups (target type `ip` for Fargate) and the listeners.
2. The ECS service, created with `--deployment-controller type=CODE_DEPLOY`, attached to the first target group.
3. A CodeDeploy application with compute platform `ECS`, and a deployment group that names the cluster, the service, the listeners, the two target groups, a service role (the managed policy for ECS) and the rollback and alarm settings.

```json
{
  "applicationName": "shop-api-ecs",
  "deploymentGroupName": "prod",
  "serviceRoleArn": "arn:aws:iam::123456789012:role/shop-codedeploy-ecs",
  "deploymentConfigName": "CodeDeployDefault.ECSCanary10Percent5Minutes",
  "deploymentStyle": {
    "deploymentType": "BLUE_GREEN",
    "deploymentOption": "WITH_TRAFFIC_CONTROL"
  },
  "ecsServices": [{ "clusterName": "shop-prod", "serviceName": "api" }],
  "loadBalancerInfo": {
    "targetGroupPairInfoList": [{
      "targetGroups": [{ "name": "shop-api-a" }, { "name": "shop-api-b" }],
      "prodTrafficRoute": {
        "listenerArns": ["arn:aws:elasticloadbalancing:eu-central-1:123456789012:listener/app/shop/0123456789abcdef/0123456789abcdef"]
      },
      "testTrafficRoute": {
        "listenerArns": ["arn:aws:elasticloadbalancing:eu-central-1:123456789012:listener/app/shop/0123456789abcdef/fedcba9876543210"]
      }
    }]
  },
  "blueGreenDeploymentConfiguration": {
    "deploymentReadyOption": { "actionOnTimeout": "CONTINUE_DEPLOYMENT", "waitTimeInMinutes": 0 },
    "terminateBlueInstancesOnDeploymentSuccess": { "action": "TERMINATE", "terminationWaitTimeInMinutes": 10 }
  },
  "autoRollbackConfiguration": { "enabled": true, "events": ["DEPLOYMENT_FAILURE", "DEPLOYMENT_STOP_ON_ALARM"] },
  "alarmConfiguration": { "enabled": true, "alarms": [{ "name": "shop-api-5xx" }] }
}
```

```
aws deploy create-deployment-group --cli-input-json file://deployment-group.json
```

`terminationWaitTimeInMinutes` is the **bake time**: the blue tasks stay up that long after the shift, so a rollback is a quick listener flip. With `actionOnTimeout: STOP_DEPLOYMENT` and a wait time, the deployment pauses before the shift until someone calls `aws deploy continue-deployment --deployment-wait-type READY_WAIT`, which gives you a manual approval gate.

### The AppSpec file and the hooks

The revision is only an AppSpec file. It names the new task definition revision and the container and port that receive traffic, and it lists hook functions:

```yaml
version: 0.0
Resources:
  - TargetService:
      Type: AWS::ECS::Service
      Properties:
        TaskDefinition: "arn:aws:ecs:eu-central-1:123456789012:task-definition/shop-api:8"
        LoadBalancerInfo:
          ContainerName: "api"
          ContainerPort: 8080
Hooks:
  - AfterAllowTestTraffic: "CodeDeployHook_shopSmokeTest"
```

| Lifecycle event | What happens | Hook can fail the deployment |
|---|---|---|
| `BeforeInstall` | before the replacement task set exists | no rollback is possible yet |
| `Install` | the replacement task set starts behind the second target group | |
| `AfterInstall` | tasks are up, test listener not yet attached | yes |
| `AllowTestTraffic` | the test listener now sends traffic to the new tasks | |
| `AfterAllowTestTraffic` | the place for smoke tests through the test listener | yes |
| `BeforeAllowTraffic` | last check before production moves | yes |
| `AllowTraffic` | the production listener moves, all at once or in steps | |
| `AfterAllowTraffic` | the new version now serves everyone | yes |

A hook is a Lambda function. CodeDeploy invokes it with a deployment ID and a hook execution ID, and the function must send the result back with `PutLifecycleEventHookExecutionStatus`. It must do so within one hour; silence counts as a failure. The function below runs a smoke test against the test listener:

```python
import os
import urllib.request

import boto3

codedeploy = boto3.client("codedeploy")
TEST_URL = os.environ["TEST_URL"]


def lambda_handler(event, context):
    status = "Succeeded"
    try:
        with urllib.request.urlopen(TEST_URL + "/healthz", timeout=5) as resp:
            if resp.status != 200:
                status = "Failed"
    except OSError:
        status = "Failed"
    codedeploy.put_lifecycle_event_hook_execution_status(
        deploymentId=event["DeploymentId"],
        lifecycleEventHookExecutionId=event["LifecycleEventHookExecutionId"],
        status=status,
    )
    return status
```

The function needs `codedeploy:PutLifecycleEventHookExecutionStatus` in its own role, network access to the test listener (put it in the VPC if the load balancer is internal), and CodeDeploy must be allowed to invoke it. With the limited managed policy for ECS, only functions whose names start with `CodeDeployHook_` may be invoked.

### Pace and rollback

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 176" role="img" aria-label="Two bar charts of the share of production requests on the new version, one bar per minute for ten minutes. Canary 10 percent for 5 minutes: bars at 10 percent for minutes 0 to 4, then 100 percent from minute 5. Linear 10 percent every minute: bars rise 10, 20, up to 100 percent.">
    <text class="edge-label" x="170" y="12">canary 10% for 5 minutes</text>
    <text class="edge-label" x="550" y="12">linear 10% every minute</text>
    <g class="node node--ok"><rect x="20" y="127" width="26" height="9" rx="3" /></g>
    <g class="node node--ok"><rect x="50" y="127" width="26" height="9" rx="3" /></g>
    <g class="node node--ok"><rect x="80" y="127" width="26" height="9" rx="3" /></g>
    <g class="node node--ok"><rect x="110" y="127" width="26" height="9" rx="3" /></g>
    <g class="node node--ok"><rect x="140" y="127" width="26" height="9" rx="3" /></g>
    <g class="node node--ok"><rect x="170" y="46" width="26" height="90" rx="3" /></g>
    <g class="node node--ok"><rect x="200" y="46" width="26" height="90" rx="3" /></g>
    <g class="node node--ok"><rect x="230" y="46" width="26" height="90" rx="3" /></g>
    <g class="node node--ok"><rect x="260" y="46" width="26" height="90" rx="3" /></g>
    <g class="node node--ok"><rect x="290" y="46" width="26" height="90" rx="3" /></g>
    <g class="node node--ok"><rect x="400" y="127" width="26" height="9" rx="3" /></g>
    <g class="node node--ok"><rect x="430" y="118" width="26" height="18" rx="3" /></g>
    <g class="node node--ok"><rect x="460" y="109" width="26" height="27" rx="3" /></g>
    <g class="node node--ok"><rect x="490" y="100" width="26" height="36" rx="3" /></g>
    <g class="node node--ok"><rect x="520" y="91" width="26" height="45" rx="3" /></g>
    <g class="node node--ok"><rect x="550" y="82" width="26" height="54" rx="3" /></g>
    <g class="node node--ok"><rect x="580" y="73" width="26" height="63" rx="3" /></g>
    <g class="node node--ok"><rect x="610" y="64" width="26" height="72" rx="3" /></g>
    <g class="node node--ok"><rect x="640" y="55" width="26" height="81" rx="3" /></g>
    <g class="node node--ok"><rect x="670" y="46" width="26" height="90" rx="3" /></g>
    <path class="edge" d="M14 138H326" />
    <path class="edge" d="M394 138H706" />
    <text class="edge-label" x="33" y="158">0</text>
    <text class="edge-label" x="183" y="158">5</text>
    <text class="edge-label" x="313" y="158">min</text>
    <text class="edge-label" x="413" y="158">0</text>
    <text class="edge-label" x="563" y="158">5</text>
    <text class="edge-label" x="693" y="158">min</text>
  </svg>
  <figcaption>Bar height is the share of production requests that reach the new version in each minute</figcaption>
</figure>

| Predefined configuration | Shift |
|---|---|
| `CodeDeployDefault.ECSCanary10Percent5Minutes` | 10 percent, then the other 90 after 5 minutes |
| `CodeDeployDefault.ECSCanary10Percent15Minutes` | the same, after 15 minutes |
| `CodeDeployDefault.ECSLinear10PercentEvery1Minutes` | 10 percent more every minute |
| `CodeDeployDefault.ECSLinear10PercentEvery3Minutes` | 10 percent more every 3 minutes |
| `CodeDeployDefault.ECSAllAtOnce` | everything at once |

Your own values come from `aws deploy create-deployment-config`:

```
aws deploy create-deployment-config \
  --deployment-config-name shop-ecs-canary-5-10 \
  --compute-platform ECS \
  --traffic-routing-config 'type=TimeBasedCanary,timeBasedCanary={canaryPercentage=5,canaryInterval=10}'
```

During the shift CodeDeploy watches the deployment group's alarms (up to 10). If one fires, or a hook fails, the deployment stops and the production listener goes back to the original target group; with `DEPLOYMENT_STOP_ON_ALARM` in the rollback configuration that happens automatically. Pick alarms that tell you about the *new* version: a 5xx rate on the green target group, latency on it, a queue that stops draining.

Start a deployment by pointing at the AppSpec file you uploaded:

```
aws deploy create-deployment \
  --application-name shop-api-ecs \
  --deployment-group-name prod \
  --revision revisionType=S3,s3Location={bucket=shop-artifacts,key=shop-api/appspec-1.4.2.yaml,bundleType=YAML}

aws deploy wait deployment-successful --deployment-id d-ABCDEFGH1
```

## Lambda with CodeDeploy

A Lambda deployment moves a **live alias** from the current version to a new one in steps, using the weighted-alias mechanism from the [Releases]({{ site.baseurl }}{% link _aws/12-06-releases.md %}) module of the Lambda section. CodeDeploy adds the pacing, the hooks and the alarms. The revision names the function, the alias, the version traffic is on and the version it moves to:

```yaml
version: 0.0
Resources:
  - shopApi:
      Type: AWS::Lambda::Function
      Properties:
        Name: "shop-api"
        Alias: "live"
        CurrentVersion: "7"
        TargetVersion: "8"
Hooks:
  - BeforeAllowTraffic: "CodeDeployHook_preTraffic"
  - AfterAllowTraffic: "CodeDeployHook_postTraffic"
```

`BeforeAllowTraffic` can invoke the new version directly and fail the deployment before any user is affected. `AfterAllowTraffic` runs when the shift is complete. The predefined configurations:

| Family | Names |
|---|---|
| canary | `CodeDeployDefault.LambdaCanary10Percent5Minutes`, `...10Percent10Minutes`, `...10Percent15Minutes`, `...10Percent30Minutes` |
| linear | `CodeDeployDefault.LambdaLinear10PercentEvery1Minute`, `...Every2Minutes`, `...Every3Minutes`, `...Every10Minutes` |
| at once | `CodeDeployDefault.LambdaAllAtOnce` |

Create the application with `--compute-platform Lambda`, a deployment group with the same blue/green style, alarms and rollback settings as above (there are no instances, listeners or target groups), and deploy the AppSpec with `--deployment-config-name`. Alarms on the function's `Errors` and `Duration` metrics, filtered by the new version, are the natural trigger. In practice most teams do not hand-write this: with the **Serverless Application Model**, two properties on a function create the alias, the CodeDeploy application and the deployment group for you.

```yaml
Transform: AWS::Serverless-2016-10-31
Resources:
  ShopApi:
    Type: AWS::Serverless::Function
    Properties:
      Handler: app.lambda_handler
      Runtime: python3.14
      AutoPublishAlias: live
      DeploymentPreference:
        Type: Canary10Percent5Minutes
        Alarms:
          - Ref: ShopApiErrorsAlarm
```

Every deploy of that template publishes a new version and CodeDeploy shifts `live` to it in the chosen pattern.

> **Key idea:** for ECS and Lambda, CodeDeploy runs the new version beside the old, lets hooks test it, moves traffic in canary or linear steps while alarms watch, and moves it back if anything fails; for a new ECS service prefer the built-in blue/green with the same ideas.
