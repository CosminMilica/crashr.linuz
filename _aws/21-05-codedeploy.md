---
title: "CodeDeploy"
order: 5
level: deploying
summary: "CodeDeploy's model and its EC2 side: applications, deployment groups and configurations, the AppSpec file and its lifecycle hooks, in-place and blue/green deployments, Auto Scaling groups and rollback."
topics: ["CodeDeploy", "AppSpec", "deployment group", "in-place"]
takeaways:
  - "An application holds deployment groups; a deployment group names the targets, a deployment configuration sets the pace, and a revision carries the AppSpec file."
  - "On EC2 the CodeDeploy agent polls for work, and each lifecycle event in `appspec.yml` runs your scripts in a fixed order."
  - "In-place updates the instances you have, one batch at a time; blue/green builds a replacement set and moves the load balancer."
  - "The default configuration is `CodeDeployDefault.OneAtATime`; the others are `HalfAtATime` and `AllAtOnce`."
  - "A rollback is a new deployment of the last good revision, started automatically on failure or on a CloudWatch alarm."
---

## What CodeDeploy does

CodeDeploy runs a deployment: it takes a new **revision** of an application and puts it on the **targets**, at a pace you set, checking health, and undoing it when something goes wrong. It does not build anything and it does not create infrastructure. Image-based fleets are usually better served by a new AMI and an instance refresh (see the Auto Scaling section); CodeDeploy fits when you must update software on instances that stay, or when you want CodeDeploy's traffic shifting and hooks for ECS or Lambda (the next module).

| Piece | What it is |
|---|---|
| **Application** | a name plus a **compute platform**: `Server` (EC2 and on-premises), `Lambda` or `ECS`; the container for everything below |
| **Deployment group** | the targets and the settings for them: instance tags or Auto Scaling groups, a load balancer, alarms, rollback rules |
| **Deployment configuration** | the pace and the success rule: how many instances at once, or how traffic shifts |
| **Revision** | what is deployed: a zip with an `appspec.yml` (EC2), or only an AppSpec file (Lambda and ECS) |
| **Deployment** | one run of one revision against one deployment group, with an ID like `d-ABCDEFGH1` |
| **Service role** | the IAM role CodeDeploy assumes to read tags, drive Auto Scaling and load balancers and read alarms |
| **Instance profile** | the role of an EC2 instance, which lets the agent download the revision from S3 |

## The EC2 flow

On EC2 a **CodeDeploy agent** runs on every instance (a service you install, for example with Systems Manager). It polls CodeDeploy for work, downloads the revision from S3, unpacks it and follows the `appspec.yml` inside.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 190" role="img" aria-label="The pipeline bundles the build output with an appspec.yml and uploads the zip to an S3 bucket. It then calls CodeDeploy to create a deployment for a deployment group. The CodeDeploy agent on each instance in the group polls the service, downloads the zip from S3 and runs the lifecycle scripts. CodeDeploy collects the status of every instance.">
    <defs><marker id="a2105-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="56" rx="8" /><text x="81" y="32">pipeline</text><text x="81" y="52">zip + appspec.yml</text></g>
    <path class="edge" d="M161 38H280" marker-end="url(#a2105-head)" />
    <text class="edge-label" x="220" y="28">upload</text>
    <g class="node node--muted"><rect x="280" y="10" width="160" height="56" rx="8" /><text x="360" y="32">S3 bucket</text><text x="360" y="52">revision zip</text></g>
    <path class="edge" d="M81 66V120H280" marker-end="url(#a2105-head)" />
    <text class="edge-label" x="180" y="112">create-deployment</text>
    <g class="node node--call"><rect x="280" y="94" width="160" height="56" rx="8" /><text x="360" y="116">CodeDeploy</text><text x="360" y="136">group + config</text></g>
    <path class="edge" d="M440 122H580" marker-end="url(#a2105-head)" />
    <text class="edge-label" x="510" y="112">agent polls</text>
    <g class="node node--ok"><rect x="580" y="94" width="162" height="56" rx="8" /><text x="661" y="116">instances</text><text x="661" y="136">agent runs hooks</text></g>
    <path class="edge" d="M580 52H440" marker-end="url(#a2105-head)" />
    <text class="edge-label" x="510" y="44">download</text>
    <path class="edge" d="M661 94V52H580" />
  </svg>
  <figcaption>The pipeline only creates the deployment; the agent on each instance pulls the revision and does the work</figcaption>
</figure>

Setting up the targets:

- Install the agent and give the instances an **instance profile** that can read the revision bucket.
- Select targets by **tags** (with several tag groups the instance must match all groups) or by **Auto Scaling group** name.
- Create the **service role** with the AWS managed policy for CodeDeploy, trusted by the CodeDeploy service.

```
aws deploy create-application --application-name shop-api --compute-platform Server

aws deploy create-deployment-group \
  --application-name shop-api \
  --deployment-group-name prod \
  --service-role-arn arn:aws:iam::123456789012:role/shop-codedeploy \
  --auto-scaling-groups shop-api-prod \
  --deployment-config-name CodeDeployDefault.OneAtATime \
  --auto-rollback-configuration enabled=true,events=DEPLOYMENT_FAILURE,DEPLOYMENT_STOP_ON_ALARM \
  --alarm-configuration enabled=true,alarms=[{name=shop-api-5xx}]
```

## The AppSpec file and its hooks

The `appspec.yml` sits at the root of the zip. For EC2 it says where the files go and which scripts to run at each **lifecycle event**:

```yaml
version: 0.0
os: linux
files:
  - source: dist
    destination: /opt/shop-api
hooks:
  ApplicationStop:
    - location: scripts/stop.sh
      timeout: 60
  BeforeInstall:
    - location: scripts/prepare.sh
  AfterInstall:
    - location: scripts/migrate-config.sh
      runas: shop
  ApplicationStart:
    - location: scripts/start.sh
  ValidateService:
    - location: scripts/health-check.sh
      timeout: 120
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 150" role="img" aria-label="The lifecycle events of an in-place deployment in order. Row one: ApplicationStop, DownloadBundle, BeforeInstall, Install. Row two: AfterInstall, ApplicationStart, ValidateService. DownloadBundle and Install are done by the agent and cannot run scripts; the others can.">
    <defs><marker id="a2105b-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="2" width="170" height="40" rx="6" /><text x="86" y="22">ApplicationStop</text></g>
    <path class="edge" d="M171 22H191" marker-end="url(#a2105b-head)" />
    <g class="node node--muted"><rect x="191" y="2" width="170" height="40" rx="6" /><text x="276" y="22">DownloadBundle</text></g>
    <path class="edge" d="M361 22H381" marker-end="url(#a2105b-head)" />
    <g class="node node--proc"><rect x="381" y="2" width="170" height="40" rx="6" /><text x="466" y="22">BeforeInstall</text></g>
    <path class="edge" d="M551 22H571" marker-end="url(#a2105b-head)" />
    <g class="node node--muted"><rect x="571" y="2" width="170" height="40" rx="6" /><text x="656" y="22">Install</text></g>
    <path class="edge" d="M656 42V72H86V92" marker-end="url(#a2105b-head)" />
    <g class="node node--proc"><rect x="1" y="92" width="170" height="40" rx="6" /><text x="86" y="112">AfterInstall</text></g>
    <path class="edge" d="M171 112H191" marker-end="url(#a2105b-head)" />
    <g class="node node--proc"><rect x="191" y="92" width="170" height="40" rx="6" /><text x="276" y="112">ApplicationStart</text></g>
    <path class="edge" d="M361 112H381" marker-end="url(#a2105b-head)" />
    <g class="node node--ok"><rect x="381" y="92" width="170" height="40" rx="6" /><text x="466" y="112">ValidateService</text></g>
    <text class="edge-label" x="656" y="116">grey: agent only</text>
  </svg>
  <figcaption>Blue boxes run your scripts; with a load balancer in the group, block and allow traffic events wrap them</figcaption>
</figure>

| Event | Use it to |
|---|---|
| `ApplicationStop` | stop the old version gracefully; it runs from the previous successful revision, so it is skipped on the first deployment to an instance |
| `BeforeInstall` | back up, decrypt, free the target folder |
| `AfterInstall` | set permissions, write configuration |
| `ApplicationStart` | start or restart the service |
| `ValidateService` | prove the new version works; a non-zero exit fails the deployment on that instance |
| `BeforeBlockTraffic`, `AfterBlockTraffic`, `BeforeAllowTraffic`, `AfterAllowTraffic` | extra points around taking the instance out of, and back into, the load balancer |

A script succeeds when it exits with 0. Each hook has a `timeout` (default and maximum 3600 seconds per event). `runas` picks the Linux user. `files` copies from the revision to a full path; if a file already exists that the last successful deployment did not install, the deployment fails unless you choose `OVERWRITE` or `RETAIN` with `file_exists_behavior`. Hooks must be **idempotent**: a rollback and a redeploy run them again.

> **Note:** a rollback does not undo what your scripts did. CodeDeploy only removes the files it installed. If `AfterInstall` changed a database schema or a file it did not install, make the scripts clean up after themselves, or keep such changes backward compatible.

## In-place or blue/green

| | In-place | Blue/green (EC2) |
|---|---|---|
| What changes | the instances you already have, in batches | a replacement set is built, tested, then switched in |
| Load balancer | optional; if present, each instance is taken out and put back | required; the new instances are registered, the old ones deregistered |
| Capacity | drops by one batch while it runs | double for a while |
| Rollback | redeploy the last good revision onto the same instances | point the load balancer back at the original set (kept for a time you choose) |
| Pace set by | the deployment configuration | the traffic switch and the wait times you choose |

The pace comes from a **deployment configuration** based on the minimum number of healthy instances during the run:

| Configuration | Behaviour |
|---|---|
| `CodeDeployDefault.OneAtATime` (the default) | one instance at a time; succeeds only if all succeed, with a leniency for the last one |
| `CodeDeployDefault.HalfAtATime` | up to half at once; needs at least half to succeed |
| `CodeDeployDefault.AllAtOnce` | as many as possible; succeeds if at least one succeeds, so avoid it in production |
| custom | your own minimum healthy hosts, as a number or a percentage, optionally per Availability Zone |

In a blue/green deployment the minimum-healthy rule applies to the replacement set. The replacement set can be instances you already have or instances CodeDeploy provisions for the deployment. You also choose whether traffic switches at once or after a wait for manual approval, and whether and when the original instances are terminated.

## With Auto Scaling groups

When a deployment group names an Auto Scaling group, instances that the group launches later get the **latest successful revision** automatically, as a deployment of their own. Things to know:

- If a scale-out happens while a deployment runs, the new instance may start on the old revision; the deployment group's **outdated instances strategy** (`UPDATE` or `IGNORE`) controls whether CodeDeploy starts a follow-up deployment.
- CodeDeploy can install a **termination hook** into the group so that a scale-in runs the stop events (`BeforeBlockTraffic` and so on) before the instance goes away. A failure there does not stop the termination.
- Do not attach several deployment groups to one Auto Scaling group: a failure in one can leave the others waiting for up to an hour.
- Put the application into the AMI where you can, so a new instance is ready without a deployment, and use CodeDeploy for the changes that follow. The [instance refresh]({{ site.baseurl }}{% link _aws/10-05-rollouts.md %}) module shows the alternative of replacing instances with a new template.

## Running and watching a deployment

```
aws deploy push --application-name shop-api --s3-location s3://shop-artifacts/shop-api/1.4.2.zip --source dist

aws deploy create-deployment \
  --application-name shop-api \
  --deployment-group-name prod \
  --s3-location bucket=shop-artifacts,key=shop-api/1.4.2.zip,bundleType=zip \
  --query deploymentId --output text

aws deploy wait deployment-successful --deployment-id d-ABCDEFGH1

aws deploy get-deployment --deployment-id d-ABCDEFGH1 --query 'deploymentInfo.[status,errorInformation]'
```

`push` zips a folder and uploads it (the folder must contain `appspec.yml`); it prints the `create-deployment` call to use. The waiter polls every 15 seconds and gives up after 120 checks, which is 30 minutes. If a deployment fails, the error in `get-deployment` names the event, and on the instance the agent log `/var/log/aws/codedeploy-agent/codedeploy-agent.log` and the per-deployment `scripts.log` under `/opt/codedeploy-agent/deployment-root/` show what your scripts printed.

| Rollback | How it happens |
|---|---|
| automatic, on failure | `DEPLOYMENT_FAILURE` in the rollback configuration |
| automatic, on alarms | `DEPLOYMENT_STOP_ON_ALARM`; up to 10 alarms per deployment group stop the deployment when one fires |
| manual | create a new deployment with an earlier revision |

CodeDeploy rolls back by **redeploying** the last known good revision as a new deployment with its own ID. It first removes the files the failed run installed, using a cleanup record on the instance.

> **Key idea:** CodeDeploy is applications, deployment groups and configurations around an `appspec.yml`; on EC2 an agent runs your scripts in a fixed event order, and every rollback is a new deployment, so make the scripts safe to run twice.
