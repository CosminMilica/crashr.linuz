---
title: "ECS model"
order: 3
level: containers
summary: "The four ECS objects and how they fit: task definition revisions, clusters, tasks and their lifecycle, services that keep tasks running, with a first Fargate task definition for the shop API."
topics: ["task definition", "cluster", "service", "task lifecycle"]
takeaways:
  - "A task definition is an immutable, numbered blueprint (`family:revision`); a change registers a new revision."
  - "A service keeps `desiredCount` tasks alive and replaces failed ones; a standalone task runs once and stops."
  - "If an essential container stops, the whole task stops; give each task one job and one essential container."
  - "A stopping task gets SIGTERM, then SIGKILL after `stopTimeout` (30 seconds by default)."
  - "On Fargate the task-level `cpu` and `memory` are required and must be one of the allowed pairs."
---

## Four objects

Amazon **ECS** (Elastic Container Service) is the AWS-built orchestrator for containers. It is simpler than Kubernetes and works only on AWS (plus your own servers with ECS Anywhere). Its whole vocabulary fits in four words.

| Object | What it is | Kubernetes cousin |
|---|---|---|
| **Task definition** | the blueprint: images, CPU and memory, ports, roles, logging, network mode | the pod template |
| **Task** | one running copy of a task definition: one or more containers started together | a pod |
| **Service** | keeps N tasks running, replaces failed ones, registers them with a load balancer, runs deployments | a Deployment plus its Service |
| **Cluster** | a Region-bound grouping of tasks and services, plus the capacity they run on | a cluster, but with no control plane for you to run |

The comparison stops at the name: there are no nodes to schedule onto when you use Fargate, and no YAML objects beyond these four. If Kubernetes is new to you, the [Kubernetes course]({{ site.baseurl }}{% link _k8s/01-01-why-kubernetes.md %}) covers it, and the EKS modules at the end of this section show how AWS runs it.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 188" role="img" aria-label="A task definition is the blueprint. A service created from it keeps three tasks running inside a cluster. A one-off run-task call creates a standalone task from the same blueprint. Capacity underneath the cluster is Fargate or EC2 instances.">
    <defs><marker id="a1103-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="180" height="56" rx="8" /><text x="91" y="50">task definition</text><text x="91" y="70">shop-api:7</text></g>
    <path class="edge" d="M181 58H280" marker-end="url(#a1103-head)" />
    <text class="edge-label" x="230" y="46">creates</text>
    <g class="node node--call"><rect x="280" y="30" width="170" height="56" rx="8" /><text x="365" y="50">service api</text><text x="365" y="70">desired 3</text></g>
    <path class="edge" d="M450 58H530" marker-end="url(#a1103-head)" />
    <text class="edge-label" x="490" y="46">keeps</text>
    <g class="node node--ok"><rect x="530" y="12" width="140" height="36" rx="8" /><text x="600" y="30">task</text></g>
    <g class="node node--ok"><rect x="530" y="68" width="140" height="36" rx="8" /><text x="600" y="86">task x3</text></g>
    <path class="edge" d="M91 86V146H530" marker-end="url(#a1103-head)" />
    <text class="edge-label" x="300" y="138">run-task: one-off job</text>
    <g class="node node--muted"><rect x="530" y="128" width="210" height="36" rx="8" /><text x="635" y="146">standalone task</text></g>
  </svg>
  <figcaption>The same task definition feeds long-running services and one-off tasks; tasks of both kinds live in a cluster</figcaption>
</figure>

## The task definition

A task definition is JSON that you **register**. It belongs to a **family** (a name like `shop-api`) and every registration creates a new, numbered **revision**: `shop-api:1`, `shop-api:2`. A revision never changes. To change anything, register a new one, point the service at it, and old revisions stay available for rollback.

The shop API on Fargate:

```json
{
  "family": "shop-api",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "512",
  "memory": "1024",
  "runtimePlatform": {
    "operatingSystemFamily": "LINUX",
    "cpuArchitecture": "ARM64"
  },
  "executionRoleArn": "arn:aws:iam::123456789012:role/shop-api-execution",
  "taskRoleArn": "arn:aws:iam::123456789012:role/shop-api-task",
  "containerDefinitions": [
    {
      "name": "api",
      "image": "123456789012.dkr.ecr.eu-central-1.amazonaws.com/shop/api:1.4.2",
      "essential": true,
      "portMappings": [
        { "containerPort": 8080, "protocol": "tcp" }
      ],
      "healthCheck": {
        "command": ["CMD-SHELL", "curl -f http://localhost:8080/healthz || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3,
        "startPeriod": 20
      },
      "stopTimeout": 30
    }
  ]
}
```

```
aws ecs register-task-definition --cli-input-json file://taskdef.json
```

| Field | What to know |
|---|---|
| `family` | the name; the revision number is assigned by ECS |
| `requiresCompatibilities` | which capacity the definition may run on: `FARGATE`, `EC2`, `MANAGED_INSTANCES`, `EXTERNAL` |
| `networkMode` | `awsvpc` gives each task its own network interface; it is the only mode on Fargate (next module) |
| `cpu`, `memory` | the size of the whole task; required on Fargate and allowed only in fixed pairs |
| `runtimePlatform` | `LINUX` or Windows, and `X86_64` or `ARM64`; the image must be built for the same architecture |
| `executionRoleArn` | the role ECS itself uses to pull the image, fetch secrets and write logs |
| `taskRoleArn` | the role your code gets; the difference between the two is in the Roles & federation section, and the Secrets & logs module shows what goes into each |
| `containerDefinitions` | one or more containers that share the task's network and lifetime |

In `containerDefinitions`, `essential: true` means "if this container stops, stop the task". Every task needs at least one. Mark a sidecar (a log router, a proxy) non-essential only if the app should survive losing it. `healthCheck` runs a command inside the container; its status feeds deployments and replacement. `ARM64` runs on AWS Graviton: build a multi-architecture image or an `arm64` one, or the container cannot start.

Group containers that belong to one component in one task, and put different components in different task definitions so that they scale and deploy independently. The shop's API and its order worker are two task definitions.

### Stopping gracefully

When a task is told to stop, ECS sends the stop signal of the image (`SIGTERM` by default) to every container, waits `stopTimeout` (30 seconds by default), then sends `SIGKILL`. Your process must handle `SIGTERM`: finish the in-flight request, close connections, exit. This matters on every deploy and on Spot capacity, which gives a two-minute warning.

## Cluster

A cluster has no servers of its own. It is a boundary for naming, permissions and metrics, and it holds the **capacity providers** that supply compute (the next module). Create one per environment and Region as a rule:

```
aws ecs create-cluster --cluster-name shop-prod --region eu-central-1
```

Clusters are specific to a Region. You may mix Fargate, EC2 and external capacity in one cluster.

## Tasks and their lifecycle

A **standalone task** runs to completion: a migration, a report, an import. You start it with `run-task` (or on a schedule with EventBridge Scheduler, covered in the Lambda & events section) and ECS does not restart it. A task in a **service** is treated as disposable: if it stops, the service starts a new one.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 160" role="img" aria-label="Task lifecycle states in order: PROVISIONING, PENDING, ACTIVATING, RUNNING on the top row, then after a stop request DEACTIVATING, STOPPING, DEPROVISIONING and STOPPED on the bottom row.">
    <defs><marker id="a1103-st" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="6" width="160" height="40" rx="8" /><text x="81" y="26">PROVISIONING</text></g>
    <path class="edge" d="M161 26H201" marker-end="url(#a1103-st)" />
    <g class="node node--muted"><rect x="201" y="6" width="160" height="40" rx="8" /><text x="281" y="26">PENDING</text></g>
    <path class="edge" d="M361 26H401" marker-end="url(#a1103-st)" />
    <g class="node node--call"><rect x="401" y="6" width="160" height="40" rx="8" /><text x="481" y="26">ACTIVATING</text></g>
    <path class="edge" d="M561 26H581" marker-end="url(#a1103-st)" />
    <g class="node node--ok"><rect x="581" y="6" width="160" height="40" rx="8" /><text x="661" y="26">RUNNING</text></g>
    <path class="edge" d="M661 46V80H81V104" marker-end="url(#a1103-st)" />
    <text class="edge-label" x="370" y="72">stop requested, or the task exits</text>
    <g class="node node--call"><rect x="1" y="106" width="160" height="40" rx="8" /><text x="81" y="126">DEACTIVATING</text></g>
    <path class="edge" d="M161 126H201" marker-end="url(#a1103-st)" />
    <g class="node node--muted"><rect x="201" y="106" width="160" height="40" rx="8" /><text x="281" y="126">STOPPING</text></g>
    <path class="edge" d="M361 126H401" marker-end="url(#a1103-st)" />
    <g class="node node--muted"><rect x="401" y="106" width="160" height="40" rx="8" /><text x="481" y="126">DEPROVISIONING</text></g>
    <path class="edge" d="M561 126H581" marker-end="url(#a1103-st)" />
    <g class="node node--muted"><rect x="581" y="106" width="160" height="40" rx="8" /><text x="661" y="126">STOPPED</text></g>
  </svg>
  <figcaption>The task states you will see in <code>describe-tasks</code>; a task that never reaches RUNNING goes straight down the bottom row</figcaption>
</figure>

| State | What is going on |
|---|---|
| `PROVISIONING` | ECS prepares things first, for example the network interface of an `awsvpc` task |
| `PENDING` | waiting for the agent and for room on the capacity |
| `ACTIVATING` | pulling the image, creating the containers, registering with the load balancer target group |
| `RUNNING` | up |
| `DEACTIVATING` | being removed from the load balancer target group (this is where connections drain) |
| `STOPPING` | stop signal sent, waiting for the containers to exit, then `SIGKILL` |
| `DEPROVISIONING` | releasing what was provisioned, such as the network interface |
| `STOPPED` | finished; the stop reason is kept for a short time |

Every task has a `lastStatus` (where it is) and a `desiredStatus` (where ECS wants it). When they differ, something is in motion. A task stuck between `PENDING` and `ACTIVATING` is usually an image pull or network problem, and the Running tasks module reads the reason from a stopped task.

## Service

A **service** is a loop: compare the number of healthy tasks with `desiredCount`, start or stop tasks to match. It also:

- spreads tasks across the Availability Zones of the subnets you give it (best effort);
- replaces a task whose container health check or load balancer target health check fails: it starts the replacement first when the deployment limits allow it;
- registers tasks with an Application or Network Load Balancer target group;
- slows down its retries when tasks keep failing before they reach `RUNNING`, and writes a service event so that you can read why;
- runs deployments when you change the task definition (the Deployments module).

The scheduling strategy is `REPLICA` (a number of copies, the default) or `DAEMON` (one task on every EC2 instance of the cluster, not available on Fargate).

> **Key idea:** a task definition revision is the immutable blueprint, a service keeps N tasks of it alive, a standalone task runs it once, and everything you tune per deploy (image, size, roles) lives in a new revision.
