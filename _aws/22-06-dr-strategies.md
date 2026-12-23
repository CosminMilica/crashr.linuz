---
title: "DR strategies"
order: 6
level: well-architected
summary: "The four disaster recovery strategies on AWS, from backup and restore to multi-site active/active, what runs in the recovery Region in each, how traffic moves and how to pick one."
topics: ["backup and restore", "pilot light", "warm standby", "active/active"]
takeaways:
  - "The four strategies are backup and restore, pilot light, warm standby and active/active, in rising cost and falling RTO and RPO."
  - "Pilot light cannot take requests until you switch parts on; warm standby already serves traffic at reduced capacity."
  - "Replication copies deletes and corruption too, so every strategy also needs point-in-time backups."
  - "Fail over with data plane tools (health checks, routing controls) and automate each step, even when a person pushes the button."
  - "Keep the recovery Region in code and in the same quota and configuration state, or drift will break the first real failover."
---

## Pick a strategy by objective

When a disaster reaches a whole Region, the workload has to run somewhere else. AWS describes four ways, in rising cost and complexity and falling RTO and RPO:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 768 240" role="img" aria-label="Four boxes rising like stairs from left to right: backup and restore with RPO of hours and RTO up to 24 hours, pilot light with RPO of minutes and RTO of tens of minutes, warm standby with RPO of seconds and RTO of minutes, and active/active with RPO and RTO close to zero. A bar below says cost and complexity rise to the right while recovery time and data loss fall.">
    <defs><marker id="a2206-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="100" width="170" height="76" rx="8" /><text x="85" y="119">Backup, restore</text><text x="85" y="141">RPO hours</text><text x="85" y="163">RTO up to 24 h</text></g>
    <g class="node node--proc"><rect x="198" y="66" width="170" height="76" rx="8" /><text x="283" y="85">Pilot light</text><text x="283" y="107">RPO minutes</text><text x="283" y="129">RTO tens of min</text></g>
    <g class="node node--call"><rect x="396" y="32" width="170" height="76" rx="8" /><text x="481" y="51">Warm standby</text><text x="481" y="73">RPO seconds</text><text x="481" y="95">RTO minutes</text></g>
    <g class="node node--ok"><rect x="594" y="0" width="170" height="76" rx="8" /><text x="679" y="19">Active/active</text><text x="679" y="41">RPO near 0</text><text x="679" y="63">RTO near 0</text></g>
    <path class="edge" d="M170 138L196 104" marker-end="url(#a2206-arrow)" />
    <path class="edge" d="M368 104L394 70" marker-end="url(#a2206-arrow)" />
    <path class="edge" d="M566 70L592 36" marker-end="url(#a2206-arrow)" />
    <path class="edge" d="M0 216H760" marker-end="url(#a2206-arrow)" />
    <text class="edge-label" x="380" y="204">cost and complexity rise, recovery time and data loss fall</text>
  </svg>
  <figcaption>Each step up keeps more of the workload running in the recovery Region</figcaption>
</figure>

| | Backup and restore | Pilot light | Warm standby | Active/active |
|---|---|---|---|---|
| **Data** | backups copied to the recovery Region | replicated live, plus backups | replicated live, plus backups | synchronized across Regions |
| **Core infrastructure** | not deployed; recreated from code | deployed (database, storage) | deployed and running | deployed and running |
| **App tier** | not deployed | defined but switched off | running, scaled down | running, serving traffic |
| **Can serve users now?** | no | no: switch on and scale out first | yes, at reduced capacity | yes, already does |
| **Failover action** | restore data, deploy, point traffic | promote data, switch on, scale, point traffic | scale up, point traffic | route away from the failed Region |
| **Standing cost** | storage for copies | data layer plus small core | a scaled-down copy of everything | a full copy |
| **Best for** | non-critical tiers, data corruption | important systems with RTO in tens of minutes | critical systems | when near-zero downtime justifies the cost |

Do not jump straight to the top. The framework notes that a well-built multi-AZ workload may need only backup and restore for site loss, and you should go further only if your definition of disaster includes a whole Region or a rule demands it.

## Backup and restore

The cheapest strategy, and the base of all the others. You copy data and enough configuration to rebuild.

- **Data**: copy backups to the other Region and to another account. AWS Backup copies across Regions and accounts ([Backup plans]({{ site.baseurl }}{% link _aws/14-07-backup-plans.md %}), [Vaults & restores]({{ site.baseurl }}{% link _aws/14-08-vaults-and-restores.md %})); RDS snapshots can be copied cross-Region ([Backups]({{ site.baseurl }}{% link _aws/15-04-backups.md %})); S3 replicates objects ([Replication]({{ site.baseurl }}{% link _aws/13-08-replication.md %})).
- **Everything else**: infrastructure as code, images (AMIs) and container images, pipeline and configuration, so a clean Region can be rebuilt without anyone remembering clicks. The [Terraform & Terragrunt]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}) course is the natural tool; the Deploying to AWS section covers CloudFormation.
- **Restore is a control plane action**, so schedule restores (for example weekly) into the recovery Region. Then you have a working copy even on a day when restore calls are slow, and you have timed the process.

S3 replication does not copy delete markers by default, so a malicious delete in production leaves the replica intact. Combine replication with versioning and a point-in-time restore for databases to cover "undo" as well as "continue".

## Pilot light

The data layer is always on in the recovery Region: a database replica and a replicated bucket. The application tier is not running. As the framework puts it, the best way to keep something switched off is not to deploy it at all, and to keep the code that deploys it ready.

- Data: S3 replication, a cross-Region RDS read replica ([Read replicas]({{ site.baseurl }}{% link _aws/15-03-read-replicas.md %})), Aurora Global Database ([Aurora]({{ site.baseurl }}{% link _aws/15-09-aurora.md %})), DynamoDB global tables, an ElastiCache global datastore.
- Failover means **promoting** the replica to a standalone writer. For RDS (not Aurora) this takes a few minutes and includes a reboot; promotion cuts replication for good. An Aurora global database can be promoted in under a minute.
- Pilot light changes how you deploy: every release goes to both Regions (the primary full-size, the recovery Region scaled to nothing or small). IaC makes that routine. A separate account for the recovery Region gives the strongest isolation if credentials are part of the disaster.

AWS Elastic Disaster Recovery uses the pilot light idea for servers: it replicates disks continuously to a staging area in the recovery Region and builds the full environment from it at failover or drill. It accepts servers from on premises or other clouds, and on AWS only applications and databases that run on EC2, so it does not cover RDS.

## Warm standby

A scaled-down but complete copy runs all the time. It can take real requests at once, so it can also take **tests**, even continuous ones, which is its quiet advantage. You fail over by scaling up: raise the desired count or capacity, then move traffic.

| What to scale | How | Caveat |
|---|---|---|
| EC2 or ECS tasks | raise desired capacity or count, in code or API | a control plane action, and your recovery Region quotas must allow it |
| Database | a replica large enough for the real load, or resize | resizing and promoting are control plane actions |
| Caches | pre-warm or accept a cold start | a cold cache can overload the database ([Using the cache]({{ site.baseurl }}{% link _aws/16-06-using-the-cache.md %})) |

The more you scale up in advance, the less the recovery depends on the control plane. Fully scaled, it is **hot standby**: the recovery Region is statically stable and takes the whole load the moment traffic moves. Many teams compromise: run enough for the first wave of traffic and let Auto Scaling grow after.

## Active/active

Every Region serves traffic all the time, so there is no failover step, and a lost Region is just a route change plus load on the survivors. It is the most expensive and the most complex, and it moves the hard problem to **writes**:

| Pattern | How writes work | Fits |
|---|---|---|
| **Read local, write global** | reads from the nearest Region, all writes in one | Aurora Global Database, with a fast promotion of another Region |
| **Write local** | every Region accepts writes; conflicts are resolved | DynamoDB global tables (last writer wins) |
| **Write partitioned** | each record has a home Region, chosen by a key such as the user id | bidirectional S3 replication, with replica metadata sync on |

Even here you need backups. Corruption and deletion replicate, so recovery from them is slower than zero and the recovery point lies before the damage was noticed. Use the extra effort on preventing human error, because the architecture itself cannot fix it.

## Moving the traffic

| Tool | How it fails over | Plane | Notes |
|---|---|---|---|
| **Route 53 health checks** | answers stop including an unhealthy endpoint | data plane | recovery time includes the TTL ([DNS failover]({{ site.baseurl }}{% link _aws/08-04-dns-failover.md %})) |
| **Application Recovery Controller routing controls** | on and off switches that are Route 53 health checks you flip yourself | data plane | for manual failover that still works when the console does not |
| **Weighted records** | change weights so all traffic goes to one Region | control plane | simple, but an edit |
| **Global Accelerator** | static anycast addresses; health checks move traffic; traffic dials | traffic dial changes are control plane | no DNS cache delays, enters the AWS network early |
| **CloudFront origin failover** | per request, retry on the secondary origin | data plane | the primary still gets the next request |

**Automatic or manual?** Automatic failover based on health checks is the fastest and also the riskiest: a false alarm causes a failover you did not need, and failover always loses some time and some data. Many teams choose a **manual decision with automated steps**, so that the choice is a person's but the execution is a script that has been rehearsed, like pushing a button.

## Keep the recovery Region honest

A strategy that is correct on paper fails on drift:

- Same infrastructure code, with a variable that says "full" or "scaled down", deployed to both Regions in one pipeline.
- Images, AMIs and configuration copied to the recovery Region as part of every release.
- Quotas in the recovery Region raised to match what scale-up needs ([ARNs & quotas]({{ site.baseurl }}{% link _aws/01-08-arns-and-quotas.md %})).
- Config rules or drift detection that report differences ([Config rules]({{ site.baseurl }}{% link _aws/19-05-config-rules.md %})).
- Replication lag and backup age alarmed, because they are your real RPO.

## Choosing for the shop

| Part | Choice | Why |
|---|---|---|
| database and images | pilot light for data: cross-Region replica and S3 replication, plus cross-account backups | RPO 15 minutes needs live replication |
| API and workers | not running in the recovery Region; deployed from code and images already copied there | RTO of 4 hours leaves time to deploy |
| DNS and traffic | health-checked failover record to a status page; manual switch to the new stack | a false failover costs more than a short delay |
| reports and admin | backup and restore | a day is acceptable |

> **Key idea:** Choose the cheapest strategy that meets the RTO and RPO per part, back it with point-in-time copies in a separate account, fail over with rehearsed data-plane steps, and keep the recovery Region in code, in quota and in sync.
