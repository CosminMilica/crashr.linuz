---
title: "Parameter groups"
order: 5
level: rds
summary: "How RDS settings work: custom parameter groups, static and dynamic parameters and the reboot they need, option groups, apply-immediately, and the weekly maintenance window with pending actions."
topics: ["parameter group", "pending-reboot", "maintenance window", "option group"]
takeaways:
  - "Default parameter groups are read-only: create a custom group of the right family and attach it to the instance."
  - "A dynamic parameter applies at once; a static one waits in `pending-reboot` until you reboot, and the maintenance window does not do it for you."
  - "Associating a different parameter group also takes effect only after a reboot."
  - "Without `--apply-immediately`, a modify waits for the maintenance window; with it, it also pushes every queued change."
  - "Pending maintenance (OS and hardware updates) shows in `describe-pending-maintenance-actions`; choose the window for your quietest hour."
---

## Settings without a shell

On a normal server you edit `postgresql.conf` or `my.cnf`. On RDS you cannot reach the file, so the engine's settings are kept in a **DB parameter group**, an object you attach to one or more instances. Engine configuration itself (what each setting means, what values suit a workload) is in the SQL & Databases course; for example [the settings map]({{ site.baseurl }}{% link _db/06-01-settings-map.md %}) and [reload or restart]({{ site.baseurl }}{% link _db/06-03-reload-or-restart.md %}). This module is about how RDS delivers them.

| Object | Holds | Used by |
|---|---|---|
| DB parameter group | engine settings for one instance family | every RDS instance |
| DB cluster parameter group | settings shared by all members | Multi-AZ DB clusters and Aurora |
| Option group | optional engine features | MySQL, MariaDB, Oracle, SQL Server, Db2 (PostgreSQL uses extensions instead) |

Rules that follow from the design:

- Each engine and major version has a **default group**. It contains the engine defaults and RDS's own defaults for your class and storage. You cannot edit it.
- You make a **custom group** of the right **family** (engine plus major version, for example `postgres17`), change values in it and attach it.
- One group can serve many instances, and a change to the group changes all of them. Use one group per environment and role, for example `shop-pg17-prod` and `shop-pg17-staging`.
- A group belongs to a family. When you upgrade the major version you need a group of the new family, and you must attach it as part of the upgrade.
- Some values are formulas based on the host (for example, memory divided by a number), so resizing the instance can change the real value of a setting that you did not touch.
- Set character set and collation parameters before you create the databases that depend on them. Changing them later does not affect existing databases.

## Create, change, attach

```
aws rds describe-db-engine-versions --engine postgres --query "DBEngineVersions[].DBParameterGroupFamily" --output text

aws rds create-db-parameter-group --db-parameter-group-name shop-pg17-prod --db-parameter-group-family postgres17 --description "Shop production PostgreSQL"

aws rds modify-db-parameter-group --db-parameter-group-name shop-pg17-prod --parameters "ParameterName=log_min_duration_statement,ParameterValue=500,ApplyMethod=immediate" "ParameterName=shared_preload_libraries,ParameterValue=pg_stat_statements,ApplyMethod=pending-reboot"

aws rds modify-db-instance --db-instance-identifier shop-prod-db --db-parameter-group-name shop-pg17-prod --apply-immediately
```

The first command lists the family names, the second makes the group, the third sets two values, the fourth attaches the group. The two values show the two kinds below. Review what actually differs from the default with `describe-db-parameters --db-parameter-group-name shop-pg17-prod --source user`, which lists only the settings you changed.

Keep this as code: parameter groups are plain resources in Terraform (see [Terraform and Terragrunt]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %})) and belong in review like anything else.

## Static or dynamic

Every parameter is one of two kinds, and the kind decides when a change takes effect.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 176" role="img" aria-label="What happens after you edit a custom parameter group. A dynamic parameter applies at once. A static parameter, or attaching a different group, puts the instance in pending-reboot until you reboot it; only then does the new value apply.">
    <defs><marker id="a1505-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="62" width="180" height="48" rx="8" /><text x="90" y="86">edit the group</text></g>
    <path class="edge" d="M180 78L228 34" marker-end="url(#a1505-arrow)" />
    <path class="edge" d="M180 94L228 138" marker-end="url(#a1505-arrow)" />
    <g class="node node--proc"><rect x="230" y="10" width="200" height="48" rx="8" /><text x="330" y="34">dynamic value</text></g>
    <path class="edge" d="M430 34H512" marker-end="url(#a1505-arrow)" />
    <g class="node node--ok"><rect x="514" y="10" width="246" height="48" rx="8" /><text x="637" y="34">applies at once</text></g>
    <g class="node node--proc"><rect x="230" y="114" width="200" height="48" rx="8" /><text x="330" y="138">static or new group</text></g>
    <path class="edge" d="M430 138H462" marker-end="url(#a1505-arrow)" />
    <g class="node node--call"><rect x="464" y="114" width="150" height="48" rx="8" /><text x="539" y="138">pending-reboot</text></g>
    <path class="edge" d="M614 138H636" marker-end="url(#a1505-arrow)" />
    <g class="node node--ok"><rect x="638" y="114" width="122" height="48" rx="8" /><text x="699" y="138">reboot</text></g>
  </svg>
  <figcaption>Only a reboot moves a static change out of the waiting state</figcaption>
</figure>

| Kind | Applies | Examples (PostgreSQL) |
|---|---|---|
| dynamic | immediately, no restart (the console always does this; the API can defer it with `ApplyMethod=pending-reboot`) | `log_min_duration_statement`, `work_mem` |
| static | after the next reboot of every instance using the group | `shared_preload_libraries`, `max_connections` (check the live list: `describe-db-parameters` shows `IsModifiable` and `ApplyType`) |

When an instance is behind its group, the console shows `pending-reboot` for the group. Two traps:

- **RDS does not reboot it for you**, not even in the maintenance window. A static change that nobody applies can sit for months and surprise you at the next unplanned restart. Look for it with `describe-db-instances --query "DBInstances[].DBParameterGroups"` (field `ParameterApplyStatus`).
- Attaching a different group also needs a reboot before any of its values apply.

Reboot at a quiet time. A reboot of a Multi-AZ instance is brief but not instant; a reboot with failover moves the primary too (see the Multi-AZ module). Test a parameter change on a copy first: a bad value can stop the engine starting, and `copy-db-parameter-group` makes testing a risky change cheap.

## Options and extensions

An **option group** switches on extra engine features that need setup on the host, such as native backup and restore for SQL Server or transparent data encryption for Oracle. The rules mirror parameter groups: the default group is empty and read-only, you create your own, add options and attach it. Two extra points:

- Options use memory, so a small class can run out when you add one.
- A **persistent** option cannot be removed while instances use the group, and a **permanent** option never can (Oracle and SQL Server TDE are the usual ones). Restores must keep those options in the group.

PostgreSQL has no option groups. You add an extension with `CREATE EXTENSION`, and libraries that must load at start go in `shared_preload_libraries`, a static parameter, so enabling one means a reboot.

## Applying changes: now or in the window

Modifying the instance itself (class, storage, retention, group, version) follows a second rule, set by `--apply-immediately`:

| You run | Result |
|---|---|
| `modify-db-instance ...` (no flag) | the change joins the **pending modifications** queue and is applied in the next maintenance window |
| `modify-db-instance ... --apply-immediately` | the change is made now, **and so is every change already waiting in the queue** |

Some settings ignore the choice and apply at once whatever you pick (the docs list them per setting). Some need a short outage. See the queue before you press go:

```
aws rds describe-db-instances --db-instance-identifier shop-prod-db --query "DBInstances[0].PendingModifiedValues"
```

> **Note:** `--apply-immediately` flushes the whole queue. If an earlier modify, say a class change that nobody wanted yet, is waiting, your "quick tweak" applies it now and causes its downtime. Read `PendingModifiedValues` first, or undo the queued change by modifying it back.

## Maintenance window

Every instance has a weekly **maintenance window**, `ddd:hh:mm-ddd:hh:mm` in UTC, 30 minutes long by default. If you leave it empty RDS chooses a random half hour from an 8-hour block per Region, on a random day.

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --preferred-maintenance-window sun:03:00-sun:03:30
```

What happens there:

- Queued modifications and pending maintenance actions start. They may run past the end of the window; the window sets the start only.
- Maintenance covers hardware, the OS and the engine version. Required patching for security and reliability is rare, roughly once every few months, and usually fits the window.
- With Multi-AZ, RDS patches the standby, promotes it and then patches the old primary, so you see one short failover. A single-instance engine upgrade has no such help; the next module has the answer.
- The window cannot overlap the backup window, and while an instance is stopped the window is paused.
- Moving the window does not escape a mandatory update: after the mandatory date RDS applies it outside your window.

Pending actions have a type: `system-update` (OS), `hardware-maintenance`, `db-upgrade` (engine version) and `server-certificate-rotation`. Statuses are `required` (cannot be put off forever), `available` (only if you apply it), `next window` and `in progress`.

```
aws rds describe-pending-maintenance-actions --resource-identifier arn:aws:rds:eu-central-1:123456789012:db:shop-prod-db
aws rds apply-pending-maintenance-action --resource-identifier arn:aws:rds:eu-central-1:123456789012:db:shop-prod-db --apply-action system-update --opt-in-type next-maintenance
```

`--opt-in-type` takes `immediate`, `next-maintenance` or `undo-opt-in` (defer; impossible once started). Subscribe to the RDS event for new optional OS patches so a mail reaches you before the mandatory date. Stagger windows between environments: staging one night earlier than production gives you a rehearsal.

> **Key idea:** All engine settings live in custom parameter groups: dynamic values apply at once, static ones and a newly attached group wait for a reboot you must do yourself, and `--apply-immediately` pushes the whole pending queue, so read it and choose your maintenance window first.
