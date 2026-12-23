---
title: "Shop review"
order: 8
level: well-architected
summary: "A closing Well-Architected review of the course's shop: one table of questions per pillar, the answer the shop gives, the module that taught it, a ranked list of gaps and the recovery plan."
topics: ["review", "six pillars", "recovery plan", "shop"]
takeaways:
  - "A review is a table per pillar: the question, the shop's answer, and the control that proves it."
  - "The first findings are usually untested recoveries, single-zone leftovers, missing alarms and untagged spend."
  - "Rank findings by risk and cost to fix: tested restores and a written RTO and RPO come before a second Region."
  - "The shop's recovery plan is multi-AZ for zone loss, point-in-time backups for mistakes, and a pilot light for data for a Region loss."
  - "Reviews repeat: schedule the next one at a milestone and compare it with this one."
---

## The shop on one page

Throughout the course the shop grew from a VPC into a small production system. Here it is as built, with the protection each part gets:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 768 246" role="img" aria-label="The shop request path and its protection. Users reach CloudFront and Route 53, then an application load balancer in three zones, then the API tasks in three zones. The API tasks use four stores: an S3 image bucket replicated to a bucket in another Region, an ElastiCache replica in two zones, an RDS Multi-AZ database whose backups are copied to a vault in another account, and an SQS queue with a dead-letter queue that order workers in three zones consume.">
    <defs><marker id="a2208-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="160" height="56" rx="8" /><text x="80" y="28">users</text></g>
    <g class="node node--call"><rect x="200" y="0" width="160" height="56" rx="8" /><text x="280" y="19">CloudFront</text><text x="280" y="41">Route 53</text></g>
    <g class="node node--proc"><rect x="400" y="0" width="160" height="56" rx="8" /><text x="480" y="19">ALB</text><text x="480" y="41">3 zones</text></g>
    <g class="node node--proc"><rect x="600" y="0" width="160" height="56" rx="8" /><text x="680" y="19">API tasks</text><text x="680" y="41">3 zones</text></g>
    <path class="edge" d="M160 28H198" marker-end="url(#a2208-arrow)" />
    <path class="edge" d="M360 28H398" marker-end="url(#a2208-arrow)" />
    <path class="edge" d="M560 28H598" marker-end="url(#a2208-arrow)" />
    <path class="edge" d="M680 56V76H80" />
    <path class="edge" d="M80 76V90" marker-end="url(#a2208-arrow)" />
    <path class="edge" d="M280 76V90" marker-end="url(#a2208-arrow)" />
    <path class="edge" d="M480 76V90" marker-end="url(#a2208-arrow)" />
    <path class="edge" d="M680 76V90" marker-end="url(#a2208-arrow)" />
    <g class="node node--proc"><rect x="0" y="92" width="160" height="56" rx="8" /><text x="80" y="111">S3 images</text><text x="80" y="133">versioned</text></g>
    <g class="node node--proc"><rect x="200" y="92" width="160" height="56" rx="8" /><text x="280" y="111">ElastiCache</text><text x="280" y="133">2 zones</text></g>
    <g class="node node--proc"><rect x="400" y="92" width="160" height="56" rx="8" /><text x="480" y="111">RDS</text><text x="480" y="133">Multi-AZ, PITR</text></g>
    <g class="node node--proc"><rect x="600" y="92" width="160" height="56" rx="8" /><text x="680" y="111">SQS + DLQ</text><text x="680" y="133">order jobs</text></g>
    <path class="edge" d="M80 148V184" marker-end="url(#a2208-arrow)" />
    <text class="edge-label" x="132" y="172">replicates</text>
    <path class="edge" d="M480 148V184" marker-end="url(#a2208-arrow)" />
    <text class="edge-label" x="526" y="172">copies</text>
    <path class="edge" d="M680 184V148" marker-end="url(#a2208-arrow)" />
    <text class="edge-label" x="726" y="172">polls</text>
    <g class="node node--ok"><rect x="0" y="186" width="160" height="56" rx="8" /><text x="80" y="205">bucket</text><text x="80" y="227">other Region</text></g>
    <g class="node node--ok"><rect x="400" y="186" width="160" height="56" rx="8" /><text x="480" y="205">backup vault</text><text x="480" y="227">other account</text></g>
    <g class="node node--proc"><rect x="600" y="186" width="160" height="56" rx="8" /><text x="680" y="205">workers</text><text x="680" y="227">3 zones</text></g>
  </svg>
  <figcaption>Blue boxes run production, teal boxes are the recovery copies and amber is the edge</figcaption>
</figure>

## Pillar by pillar

Read each table as a short review. A row is healthy when the answer is yes **and** a control proves it. Where the answer is "no" or "not tested", it goes on the findings list below.

### Operational excellence

| Question | The shop's answer | Taught in |
|---|---|---|
| Is every change made through code and a pipeline? | infrastructure in code, releases from a pipeline that assumes a role, no stored keys | [OIDC for CI]({{ site.baseurl }}{% link _aws/04-05-oidc-for-ci.md %}), Deploying to AWS section |
| Are releases small and reversible? | rolling ECS deployments with the circuit breaker and automatic rollback, images pinned by digest | [Deployments]({{ site.baseurl }}{% link _aws/11-06-deployments.md %}) |
| Can you see and be told when it is unhealthy? | alarms on user-facing symptoms and on queue age, database metrics watched | [Monitoring]({{ site.baseurl }}{% link _aws/15-07-monitoring.md %}), CloudWatch section |
| Can you run hosts without SSH? | Session Manager, Run Command and baseline patching | [Session Manager]({{ site.baseurl }}{% link _aws/10-06-session-manager.md %}), [Patching]({{ site.baseurl }}{% link _aws/10-09-patching.md %}) |
| Do you learn from events? | blameless review after incidents and drills, with corrective actions | [Recovery tests]({{ site.baseurl }}{% link _aws/22-07-recovery-tests.md %}) |

### Security

| Question | The shop's answer | Taught in |
|---|---|---|
| Are workloads and blast radii separated? | one account per environment, guardrail SCPs on the OUs | [Why many accounts]({{ site.baseurl }}{% link _aws/05-01-why-many-accounts.md %}), [Service control policies]({{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %}) |
| Are there long-lived keys anywhere? | no: roles for tasks and CI, Identity Center for people, MFA on root | [Workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}), [Identity Center]({{ site.baseurl }}{% link _aws/04-06-identity-center.md %}) |
| Is access least-privilege and reviewed? | narrow policies, last-accessed review, Access Analyzer | [Least privilege]({{ site.baseurl }}{% link _aws/03-07-least-privilege.md %}), [Access Analyzer]({{ site.baseurl }}{% link _aws/04-08-least-privilege.md %}) |
| Is the network layered? | public, app and data subnets, security groups that name other groups | [Shop network]({{ site.baseurl }}{% link _aws/06-08-shop-network.md %}), [Security groups]({{ site.baseurl }}{% link _aws/07-01-security-groups.md %}) |
| Is data encrypted and TLS required? | encryption on by default, TLS enforced on the database, ACM certificates on the load balancer | [Encryption]({{ site.baseurl }}{% link _aws/13-06-encryption.md %}), [Access & secrets]({{ site.baseurl }}{% link _aws/15-08-access.md %}), [TLS & ACM]({{ site.baseurl }}{% link _aws/08-08-tls-and-acm.md %}) |
| Can you detect and trace? | an organization trail, Config rules, GuardDuty and Security Hub | [Trails]({{ site.baseurl }}{% link _aws/19-02-trails.md %}), [Config rules]({{ site.baseurl }}{% link _aws/19-05-config-rules.md %}), Keys, secrets & threats section |

### Reliability

| Question | The shop's answer | Taught in |
|---|---|---|
| Does any layer run in one zone? | no: three zones for tasks and load balancer, Multi-AZ database, cache replica | [Static stability]({{ site.baseurl }}{% link _aws/22-03-static-stability.md %}), [Multi-AZ]({{ site.baseurl }}{% link _aws/15-02-multi-az.md %}) |
| Are failures detected and healed? | ELB health checks, replacement, database failover | [Health & replacement]({{ site.baseurl }}{% link _aws/10-03-health-checks.md %}), [Target groups]({{ site.baseurl }}{% link _aws/08-07-target-groups.md %}) |
| Do clients behave under failure? | timeouts, capped retries with jitter, idempotent order ids, a DLQ with an alarm | [Failing gracefully]({{ site.baseurl }}{% link _aws/22-04-failing-gracefully.md %}), [Dead letters]({{ site.baseurl }}{% link _aws/17-03-dead-letters.md %}) |
| Is there quota room to fail over? | alarms on usage, headroom for a lost zone, limits raised in the recovery Region | [ARNs & quotas]({{ site.baseurl }}{% link _aws/01-08-arns-and-quotas.md %}) |
| Are objectives written and met? | RPO and RTO per part of the shop | [RTO & RPO]({{ site.baseurl }}{% link _aws/22-05-rto-and-rpo.md %}) |
| Have you restored and failed over for real? | restore tests with queries, a failover drill, a game day | [Recovery tests]({{ site.baseurl }}{% link _aws/22-07-recovery-tests.md %}), [Vaults & restores]({{ site.baseurl }}{% link _aws/14-08-vaults-and-restores.md %}) |

### Performance efficiency

| Question | The shop's answer | Taught in |
|---|---|---|
| Is the compute the right kind and size? | Fargate or Graviton instances sized from metrics, not guesses | [Instance types]({{ site.baseurl }}{% link _aws/09-01-instance-types.md %}), [Capacity & network]({{ site.baseurl }}{% link _aws/11-04-capacity-and-network.md %}) |
| Does it scale with demand? | target tracking on a metric that falls when capacity is added | [Scaling policies]({{ site.baseurl }}{% link _aws/10-04-scaling.md %}) |
| Is each data store the right one? | PostgreSQL for orders, a cache for hot reads, S3 for images, a queue for jobs | [Managed database]({{ site.baseurl }}{% link _aws/15-01-managed-database.md %}), [Using the cache]({{ site.baseurl }}{% link _aws/16-06-using-the-cache.md %}), [Queue types]({{ site.baseurl }}{% link _aws/17-01-queue-types.md %}) |
| Are content and network paths short? | CloudFront for static content, gateway endpoints for S3, a Region near users | [CloudFront]({{ site.baseurl }}{% link _aws/08-09-cloudfront.md %}), [Gateway endpoints]({{ site.baseurl }}{% link _aws/07-03-gateway-endpoints.md %}), [Regions & zones]({{ site.baseurl }}{% link _aws/01-02-regions-and-zones.md %}) |
| Do you measure and review? | database load and latency reviewed on a schedule | [Monitoring]({{ site.baseurl }}{% link _aws/15-07-monitoring.md %}) |

### Cost optimization

| Question | The shop's answer | Taught in |
|---|---|---|
| Can you say who spends what? | mandatory tags activated for cost allocation, accounts per environment | [Cost tags]({{ site.baseurl }}{% link _aws/19-06-cost-tags.md %}), [Billing & tags]({{ site.baseurl }}{% link _aws/05-08-billing-and-tags.md %}) |
| Will a surprise reach a person? | budgets with forecast alerts and an anomaly monitor | [Budgets & alerts]({{ site.baseurl }}{% link _aws/19-08-budgets-and-alerts.md %}) |
| Is the pricing model fitted to usage? | Savings Plan on the steady floor, Spot for interruptible workers | [Buying options]({{ site.baseurl }}{% link _aws/09-08-buying-options.md %}), [Spot]({{ site.baseurl }}{% link _aws/09-09-spot.md %}) |
| Is idle spend swept? | weekly check for orphans, log retention set | [Cost traps]({{ site.baseurl }}{% link _aws/19-09-cost-traps.md %}), [Guardrails]({{ site.baseurl }}{% link _aws/14-04-guardrails.md %}) |
| Is data transfer designed? | endpoints for S3 traffic, NAT usage watched, cross-AZ chatter known | [NAT gateway]({{ site.baseurl }}{% link _aws/06-05-nat-gateway.md %}) |
| Does data age out? | lifecycle rules move and expire objects | [Lifecycle rules]({{ site.baseurl }}{% link _aws/13-04-lifecycle.md %}) |

### Sustainability

| Question | The shop's answer | Taught in |
|---|---|---|
| Do resources run busy? | scaling follows demand, instances sized to use | [Scaling policies]({{ site.baseurl }}{% link _aws/10-04-scaling.md %}) |
| Is efficient hardware used? | Graviton where the software runs on arm64 | [Instance types]({{ site.baseurl }}{% link _aws/09-01-instance-types.md %}) |
| Is idle or temporary capacity removed? | test environments created and destroyed on demand, orphans swept | [Cost traps]({{ site.baseurl }}{% link _aws/19-09-cost-traps.md %}) |
| Is data kept only while it has a purpose? | lifecycle expiry, log retention, old snapshots removed | [Lifecycle rules]({{ site.baseurl }}{% link _aws/13-04-lifecycle.md %}) |

Sustainability and cost overlap: the same sweep of idle resources, the same right-sizing and the same lifecycle rules serve both. Add one more question only sustainability asks: which Region meets the goals, besides price and latency.

## Findings to expect

A first review of a system like this usually produces the following list. Rank by the risk of leaving it, then by the cost of fixing it:

| Priority | Finding | Fix | Pillar |
|---|---|---|---|
| high | no restore has ever been timed against the RTO | schedule restore tests, run one now | reliability |
| high | recovery copies share an account or credentials with production | cross-account copy, locked vault | reliability, security |
| high | objectives never agreed with the business | write RPO and RTO per part; get sign-off | reliability |
| medium | one NAT gateway or one subnet for all zones | one per zone | reliability |
| medium | recovery Region quotas still at defaults | raise before they are needed | reliability |
| medium | no alarm on queue age or DLQ depth | add both | operations |
| medium | spend not attributable to a service or team | enforce tags, report the untagged share | cost |
| low | log groups without retention, old snapshots | set retention, sweep weekly | cost, sustainability |

## The shop's recovery plan

The previous modules used the same decisions. Together they form a short plan you can hand to a new colleague:

| Event | Plan | Objective |
|---|---|---|
| a task or instance dies | health checks replace it | seconds to minutes, no action |
| a zone is lost | spare capacity in the other zones takes the load; the database fails over | no launches, no action |
| a bad delete or release | point-in-time restore of the database to a new instance; roll back the service | RPO minutes, RTO hours |
| an account is compromised | restore from the locked vault in the other account | RTO hours, a rehearsed runbook |
| a Region is lost | promote the cross-Region replica, deploy the stack from code, switch traffic by hand | RPO 15 minutes, RTO 4 hours |

Test each row per tier on a schedule, record the measured times beside the objective, and repeat the review at every milestone.

## Where to go next

You have used the map of AWS services, and the neighbouring courses go deeper on the pieces you will operate every day: [Terraform & Terragrunt]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}) for infrastructure as code, [Observability]({{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %}) for the metrics and alerts behind every table above, [Kubernetes]({{ site.baseurl }}{% link _k8s/01-01-why-kubernetes.md %}) for the EKS path, and the SQL & Databases course for the engines inside RDS. The [Secure & Reliable Systems]({{ site.baseurl }}{% link _srs/16-01-what-is-a-disaster.md %}) course carries the recovery thinking beyond AWS.

> **Key idea:** Review the shop pillar by pillar with a question, an answer and the control that proves it, rank the gaps by risk, and keep its recovery plan alive by testing every row and repeating the review at each milestone.
