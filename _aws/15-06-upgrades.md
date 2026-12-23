---
title: "Upgrades"
order: 6
level: rds
summary: "Minor and major engine upgrades on RDS, automatic minor upgrades, Extended Support after a version's end of life, and blue/green deployments for upgrades with a switchover of about a minute."
topics: ["minor upgrade", "major upgrade", "Extended Support", "blue/green"]
takeaways:
  - "A minor upgrade is compatible and can run automatically in the maintenance window; a major upgrade is always started by you."
  - "An engine upgrade takes a Multi-AZ instance down as a whole: both nodes upgrade together and the database is unavailable."
  - "Past a major version's end of standard support, RDS enrolls the database in paid Extended Support unless you upgrade first."
  - "A blue/green deployment builds a synced copy, you test it, and the switchover (typically under a minute) swaps names so apps keep the same endpoint."
  - "Blue/green does not work with a Secrets Manager managed master password or with cross-Region replicas; rehearse on a restored copy first."
---

## Two kinds of upgrade

| | Minor | Major |
|---|---|---|
| Example | PostgreSQL 17.10 to 17.12 | PostgreSQL 17 to 18 |
| Compatibility | backward compatible: fixes, security patches | may break queries, extensions, data types |
| Who starts it | you, or RDS in the window if you allow it | only you (RDS forces one only after end of support) |
| Parameter group | same family | new family: a group of the new family is required |
| Downtime | a restart | a longer outage, growing with the number of objects and the size |

Facts for both:

- While an upgrade runs the status is `upgrading` and you cannot modify the instance.
- On a Multi-AZ **instance**, RDS upgrades the primary and the standby at the same time, so the database is unavailable until it finishes. OS patches use a rolling failover; engine upgrades do not. The way around this downtime is a blue/green deployment, below.
- The unit of upgrade is the instance. In-Region replicas of PostgreSQL are upgraded together with the primary; you cannot upgrade them separately. (Promote a replica first if you want it left behind.)

## Minor versions

Each engine has minor releases every few weeks or months. Two settings control them:

| Setting | Meaning |
|---|---|
| `--auto-minor-version-upgrade` | lets RDS move the instance to the version it designates as the target, in the maintenance window |
| `--engine-version` (modify) | upgrade to a specific minor version by hand |

RDS does not simply pick the newest minor. For some engines and Regions it designates one tested version as the automatic target. Even with the flag off, RDS can upgrade a minor version that has security problems or has reached its end of support.

```
aws rds describe-db-engine-versions --engine postgres --engine-version 17.10 --query "DBEngineVersions[].ValidUpgradeTarget[].[EngineVersion,IsMajorVersionUpgrade,AutoUpgrade]" --output text
```

This lists the versions you can move to from a given one, whether each is a major jump and which one is the automatic target.

What teams do in practice:

- Production: automatic minor upgrades **on**, maintenance window at a quiet hour, staging one night earlier so that a bad minor version is seen first. Or off, with a monthly manual upgrade through the pipeline, if change control demands it.
- Always keep the application tolerant of a short restart or failover.
- With AWS Organizations, an upgrade rollout policy orders the automatic upgrades: resources marked first (development) go first, then second, then last (production), with a wait between each step.

## Major versions

A major upgrade changes the on-disk format and can remove features, so treat it as a project:

1. **Read the target's release notes** and the RDS page for your engine. Newer majors drop extensions and data types.
2. **Create the parameter group** of the new family and decide which values to carry over.
3. **Run the pre-checks** the docs list. For PostgreSQL the common blockers are open prepared transactions, logical replication slots (RDS refuses to upgrade with some of them), unsupported extensions, removed data types, and a class that the new version does not support.
4. **Dry run on a copy**: restore a snapshot or a point in time into a new instance and upgrade that. Time it, test the application, look for slower plans.
5. **Upgrade production** with `--allow-major-version-upgrade` and the new parameter group:

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --engine-version 18.7 --allow-major-version-upgrade --db-parameter-group-name shop-pg18-prod --apply-immediately
```

6. **After it finishes**, run `ANALYZE` on PostgreSQL: through version 17, optimizer statistics are not carried over and plans can be poor until you refresh them (version 18 and later transfer most of them). Update extensions with `ALTER EXTENSION ... UPDATE` and re-create replicas that failed with `incompatible-restore`.

If your backup retention is above 0, RDS takes a snapshot before and another after a major PostgreSQL upgrade, which gives you a known restore point. Rolling back means restoring a snapshot: an upgraded database cannot be downgraded.

## When a version ends

Each major version has an **end of standard support** date, published in the engine's release calendar. After that date:

- **Enrolled automatically**: RDS keeps running the old major version in **Extended Support** and adds an extra hourly charge that also covers Multi-AZ standbys and that has separate year 1 and year 3 pricing in the release calendar. Nothing changes in the engine, and there is no downtime.
- **Not enrolled** (`--engine-lifecycle-support open-source-rds-extended-support-disabled`): RDS schedules a forced major upgrade for you, with downtime. If a pre-check fails it rolls back and enrolls the database after all.

The charge stops when you move to a version still under standard support or delete the database. New databases on an expired version are enrolled at creation. Put the end-of-support dates for every major version you run in a calendar and plan the upgrade a few months ahead. An instance restored from an old snapshot is also pushed past the date.

## Blue/green deployments

A **blue/green deployment** lets you change a database away from production and cut over quickly. The *blue* environment is the current production. RDS builds a *green* copy, with the same topology (Multi-AZ, replicas, storage settings, monitoring), and keeps it in sync using replication. You change the green side, test, then switch.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 262" role="img" aria-label="Blue/green deployment in two steps. Step 1: the application uses the shop-prod-db endpoint, served by the blue instance, which replicates to a green copy named shop-prod-db-green with a new engine version and parameter group. Step 2, after switchover: the green instance has taken the name shop-prod-db and serves the same endpoint, and the old blue instance is renamed shop-prod-db-old1 and is read-only.">
    <defs><marker id="a1506-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="30" y="24">create</text>
    <g class="node node--proc"><rect x="70" y="0" width="120" height="48" rx="8" /><text x="130" y="24">app</text></g>
    <path class="edge" d="M190 24H258" marker-end="url(#a1506-arrow)" />
    <g class="node node--ok"><rect x="260" y="0" width="210" height="48" rx="8" /><text x="365" y="16">shop-prod-db</text><text x="365" y="36">blue: production</text></g>
    <path class="edge" d="M470 24H530" marker-end="url(#a1506-arrow)" />
    <text class="edge-label" x="500" y="12">sync</text>
    <g class="node node--call"><rect x="532" y="0" width="226" height="48" rx="8" /><text x="645" y="16">shop-prod-db-green</text><text x="645" y="36">new version, tested</text></g>
    <text class="edge-label" x="30" y="186">switch</text>
    <g class="node node--proc"><rect x="70" y="160" width="120" height="48" rx="8" /><text x="130" y="184">app</text></g>
    <path class="edge" d="M190 184H530" marker-end="url(#a1506-arrow)" />
    <text class="edge-label" x="360" y="172">same endpoint name</text>
    <g class="node node--ok"><rect x="532" y="160" width="226" height="48" rx="8" /><text x="645" y="176">shop-prod-db</text><text x="645" y="196">was green: production</text></g>
    <g class="node node--muted"><rect x="260" y="216" width="210" height="44" rx="8" /><text x="365" y="238">shop-prod-db-old1</text></g>
    <text class="edge-label" x="130" y="244">read-only, kept</text>
  </svg>
  <figcaption>After switchover the names are swapped, so the application's connection string does not change</figcaption>
</figure>

What you can change in the green environment: engine version (minor or major), parameter group, instance class, storage settings, and schema in replication-compatible ways. Supported for RDS for MySQL, MariaDB and PostgreSQL, and for Aurora.

```
aws rds create-blue-green-deployment \
  --blue-green-deployment-name shop-pg18 \
  --source arn:aws:rds:eu-central-1:123456789012:db:shop-prod-db \
  --target-engine-version 18.7 \
  --target-db-parameter-group-name shop-pg18-prod

aws rds describe-blue-green-deployments --query "BlueGreenDeployments[?BlueGreenDeploymentName=='shop-pg18'].[BlueGreenDeploymentIdentifier,Status]" --output text
```

When the status is `AVAILABLE`, test: green instances are read-only by default, and the application can read from them. Compare `ReplicaLag`, row counts and query plans. Wait for background loading of the volumes to finish.

```
aws rds switchover-blue-green-deployment --blue-green-deployment-identifier bgd-0abc123def456789a --switchover-timeout 300
```

The switchover:

1. runs **guardrails**: replication healthy, lag small enough for the timeout, no active writes on green, no long-running writes or DDL on blue;
2. stops writes on both, drops connections, waits for green to catch up;
3. renames green to the production name and blue to `...-old1`, moving the endpoints with the names;
4. opens green for writes.

It typically takes under a minute with no data loss. If anything fails or the timeout (30 to 3,600 seconds, default 300) passes, everything rolls back and blue stays production. RDS Proxy and the AWS "smart" drivers make this faster, since they follow the change without waiting for DNS.

After a successful switchover:

- The old blue instance is **kept, read-only** and still billed. Keep it for as long as your recovery window requires, because the new production instance has no point-in-time history before the green environment was created. Delete the `-old` instances yourself when the window has passed; deleting only the deployment object leaves them in place.
- Instances that CloudFormation or Terraform manage now show drift (new version, new class). Update the code to match.
- Never **promote** the green instance by hand: that breaks replication and leaves the deployment in an invalid state.

Limits to check before you plan one: no Multi-AZ DB clusters (Multi-AZ *instances* are fine), no cross-Region or cascading replicas, no Secrets Manager managed master password, no Capacity Reservations, and the event scheduler must be off on MySQL green. A PostgreSQL deployment that uses logical replication cannot carry DDL or large-object changes made on blue. Writing to green by mistake causes conflicts, so keep it read-only.

> **Key idea:** Minor upgrades are routine and can be automatic; major upgrades need a new parameter group, pre-checks and a dry run on a copy; use a blue/green deployment to make the cutover about a minute long, and upgrade before the end of standard support to avoid the Extended Support charge.
