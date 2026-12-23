---
title: "Backup kinds"
order: 1
level: backup-restore
summary: "Logical dumps, physical copies and the change log that turns a copy into point-in-time recovery: what each can restore, how fast, and how to choose for PostgreSQL and MySQL."
topics: ["logical backup", "physical backup", "RPO and RTO", "change log"]
takeaways:
  - "A replica is not a backup: a `DROP TABLE` or a bad `UPDATE` reaches the replica within a second."
  - "A logical backup is portable and good for one table; a physical one restores fast but is tied to the major version."
  - "A copy alone restores one moment; the WAL archive or the binary log is what lets you stop at any second after it."
  - "RPO is how much data you may lose and sets the log shipping rate; RTO is how long you may be down and decides logical or physical."
  - "A backup you have never restored is a hope, not a backup."
---

## What you are protecting against

Replication and high availability keep the service up when a machine dies. They do not protect you from the failures people cause, because every change is copied faithfully, including the mistake.

| Failure | Replica or HA helps? | Backup helps? |
|---|---|---|
| a server or disk dies | yes | yes, slowly |
| `DROP TABLE` or `DELETE` without `WHERE` by a human | no, it is replicated at once | yes, with point-in-time recovery |
| a bad deploy corrupts data over several hours | no | yes |
| ransomware or an attacker with database access | no | yes, if the copy is out of reach |
| the whole region is lost | only with a replica elsewhere | yes, if copies are off-site |

The Replication and High availability sections cover the first row. This section covers the rest.

## Two numbers that decide everything

Before you pick a tool, agree on two numbers with the people who own the data:

| Term | Question | It drives |
|---|---|---|
| **RPO** (recovery point objective) | how much recent data may we lose? | how often the change log is shipped away |
| **RTO** (recovery time objective) | how long may we be down while restoring? | logical or physical, and how many copies you keep ready |

An RPO of 24 hours is satisfied by a nightly dump. An RPO of one minute needs the change log shipped continuously. An RTO of five minutes on a 2 TB database rules out loading a dump, which rebuilds every index.

## Three kinds of backup

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 262" role="img" aria-label="A database on the left feeds three kinds of backup. A logical dump written by pg_dump or mysqldump restores tables and rows into any version. A physical copy written by pg_basebackup or clone restores the whole instance quickly. The change log, the WAL archive or the binary log, is shipped continuously and lets a restored copy roll forward to any second.">
    <defs><marker id="a1401-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="95" width="130" height="60" rx="8" /><text x="65" y="130">database</text></g>
    <g class="node node--proc"><rect x="230" y="0" width="210" height="60" rx="8" /><text x="335" y="25">logical dump</text><text x="335" y="45">SQL or rows</text></g>
    <g class="node node--ok"><rect x="230" y="95" width="210" height="60" rx="8" /><text x="335" y="120">physical copy</text><text x="335" y="140">the files</text></g>
    <g class="node node--call"><rect x="230" y="190" width="210" height="60" rx="8" /><text x="335" y="215">change log</text><text x="335" y="235">WAL or binlog</text></g>
    <g class="node node--muted"><rect x="540" y="0" width="220" height="60" rx="8" /><text x="650" y="25">one table, any</text><text x="650" y="45">version, slow load</text></g>
    <g class="node node--muted"><rect x="540" y="95" width="220" height="60" rx="8" /><text x="650" y="120">whole instance,</text><text x="650" y="140">same major, fast</text></g>
    <g class="node node--muted"><rect x="540" y="190" width="220" height="60" rx="8" /><text x="650" y="215">roll forward to</text><text x="650" y="235">any chosen second</text></g>
    <path class="edge" d="M130 115L230 40" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M130 125H230" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M130 135L230 210" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M440 30H540" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M440 125H540" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M440 220H540" marker-end="url(#a1401-arrow)" />
    <text class="edge-label" x="490" y="22">restores</text>
    <text class="edge-label" x="490" y="117">restores</text>
    <text class="edge-label" x="490" y="212">adds</text>
  </svg>
  <figcaption>The log never replaces a copy: it is applied on top of one</figcaption>
</figure>

| | Logical | Physical | Change log |
|---|---|---|---|
| **What it holds** | `CREATE` and `INSERT` statements, or rows in a private archive | the data files of the whole instance | every change since a point, in commit order |
| **PostgreSQL tools** | `pg_dump`, `pg_dumpall`, `pg_restore` | `pg_basebackup`, `pg_combinebackup` | WAL archive (`archive_command`) |
| **MySQL tools** | `mysqldump`, MySQL Shell `dumpInstance` | clone plugin, MySQL Enterprise Backup | binary log, `mysqlbinlog` |
| **Restore speed** | slow: every row inserted again, every index rebuilt | as fast as copying the files | replays changes: minutes to hours |
| **Restore one table** | yes | no, you restore a whole instance and copy the table out | no, same as physical |
| **Across major versions or CPU types** | yes | no, same major version and architecture | no |
| **Size** | smaller (no indexes, no bloat) | the size of the data directory | grows with write volume |
| **Point-in-time** | no, one moment | no, one moment | yes, combined with a copy |

Two details you will rely on later:

- A logical dump is **consistent**: it reads from one snapshot, so the tables agree with each other, while the database keeps running. A dump does not hold up writers. It does hold back cleanup of old row versions while it runs (the [long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %}) lesson explains why that matters).
- A plain **file copy** of a running server is not a backup. PostgreSQL's documentation says a copy of the data directory is only usable if the server is stopped, or if the copy comes from one atomic snapshot of the whole volume (the server then treats it as a crash and replays the log). InnoDB files copied from a running server fail in the same way. Volume snapshots (LVM, ZFS, EBS) are fine for the single-volume case; the [RDS backups]({{ site.baseurl }}{% link _aws/15-04-backups.md %}) lesson in the AWS course shows the managed version.

## What makes point-in-time recovery

A copy only brings you back to the moment it was taken. Between two nightly copies you can lose a day. The fix is to keep the **change log** that the server already writes for crash recovery: the PostgreSQL WAL ([write-ahead log]({{ site.baseurl }}{% link _db/08-04-write-ahead-log.md %})) and the MySQL binary log. Ship it away as it is produced, and recovery becomes: restore the last copy, then replay the log up to the second before the mistake.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 150" role="img" aria-label="A timeline from left to right. A base copy is taken on Monday. The change log keeps growing to the right. On Tuesday afternoon someone drops a table. Recovery restores the Monday copy and replays the log up to a point just before the drop, so only the changes after the drop are lost.">
    <defs><marker id="a1401-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M20 70H730" marker-end="url(#a1401-arrow2)" />
    <g class="node node--ok"><rect x="20" y="20" width="150" height="34" rx="6" /><text x="95" y="38">Monday copy</text></g>
    <g class="node node--proc"><rect x="230" y="86" width="210" height="34" rx="6" /><text x="335" y="104">change log, shipped</text></g>
    <g class="node node--call"><rect x="480" y="20" width="110" height="34" rx="6" /><text x="535" y="38">DROP TABLE</text></g>
    <g class="node node--ok"><rect x="380" y="20" width="90" height="34" rx="6" /><text x="425" y="38">target</text></g>
    <text class="edge-label" x="95" y="140">restore</text>
    <text class="edge-label" x="425" y="140">stop here</text>
    <text class="edge-label" x="610" y="140">lost</text>
  </svg>
  <figcaption>Restore the copy, replay the log, stop just before the mistake</figcaption>
</figure>

The change log is also your RPO: you lose at most what had not been shipped yet.

## Which one for which job

| You need to... | Use | Why |
|---|---|---|
| undo `DROP TABLE` from 20 minutes ago | copy + change log, point-in-time | the only way to get the exact moment back |
| restore one table someone emptied last week | logical dump, restored into a scratch database, then copy the rows | no need to touch production |
| move to a new major version or another architecture | logical dump (or logical replication, see Upgrades) | physical files do not cross majors |
| rebuild a 2 TB server within the hour | physical copy | no row-by-row load, no index builds |
| keep a small database safe with the least effort | nightly dump, shipped off-site | simple, restorable anywhere |
| clone production into staging with real data | dump and load (or clone plugin), then scrub personal data | the staging server may be a different size |

Most real setups use two layers: a **physical copy plus the change log** for disasters and human errors, and a **logical dump** for portability and single-object restores. The next modules build each layer for both engines, then the policy and the restore tests that prove they work.

> **Key idea:** Pick the backup by what you must restore: a dump for one table or another version, a physical copy plus the change log for a whole server at any second. A replica is not a backup, and an untested backup is not either.
