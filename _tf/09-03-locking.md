---
title: "Locking"
order: 3
level: state
summary: "How state locking stops two runs from writing at once, what the lock error looks like, -lock-timeout, -lock=false and when force-unlock is safe."
topics: ["state lock", "-lock-timeout", "force-unlock"]
takeaways:
  - "Locking makes a second writer fail instead of silently overwriting the first one's state."
  - "`plan`, `apply`, `destroy`, `state mv` and `state rm` lock; read-only commands like `state list` do not."
  - "`-lock-timeout=5m` waits for a busy lock; `-lock=false` is only for a quick look, never for writes."
  - "The `Lock Info` block shows who holds the lock and when, and gives the ID that `force-unlock` needs."
  - "Use `force-unlock` only after confirming the run is dead, then plan again; never put it in a pipeline."
---

## Why a lock

Two people (or two pipelines) running `apply` against the same state is a race. Both read the same snapshot, both change the world, and the second write silently throws away the first one's record. Objects that exist then have no entry in the state, and the next plan wants to create them again.

If the backend supports it, Terraform takes a **lock** before any operation that could write state, and releases it afterwards. You see nothing when it works. Terraform prints a "still acquiring the lock" message only when taking the lock is slow.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="The life of a lock during an apply: acquire the lock, read the state, change the real objects, write the state and release the lock. A second run that starts while the lock is held stops at the acquire step with an error that shows the lock ID, the operation and who holds it.">
    <defs><marker id="lock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 30H191" marker-end="url(#lock-head)" />
    <path class="edge" d="M331 30H381" marker-end="url(#lock-head)" />
    <path class="edge" d="M521 30H571" marker-end="url(#lock-head)" />
    <path class="edge" d="M71 150V52" stroke-dasharray="6 5" marker-end="url(#lock-head)" />
        <text class="edge-label" x="180" y="104">error: lock held</text>
    <g class="node node--call"><rect x="1" y="10" width="140" height="40" rx="8" /><text x="71" y="30">lock</text></g>
    <g class="node node--proc"><rect x="191" y="10" width="140" height="40" rx="8" /><text x="261" y="30">read state</text></g>
    <g class="node node--proc"><rect x="381" y="10" width="140" height="40" rx="8" /><text x="451" y="30">change</text></g>
    <g class="node node--ok"><rect x="571" y="10" width="170" height="40" rx="8" /><text x="656" y="30">write, unlock</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="140" height="40" rx="8" /><text x="71" y="170">run B</text></g>
  </svg>
  <figcaption>Run B is refused at the first step, before it reads anything</figcaption>
</figure>

Commands that only read, such as `state list`, do not lock. Commands that can write do: `plan` (it takes the lock too, so its picture of the state is consistent), `apply`, `destroy`, `state mv`, `state rm`, `import`, `workspace new` and the like.

## What a refused lock looks like

```
$ terraform plan
Error: Error acquiring the state lock

Error message: resource temporarily unavailable
Lock Info:
  ID:        004020c7-d382-9645-923f-3c7c690071a5
  Path:      terraform.tfstate
  Operation: OperationTypeApply
  Who:       alice@laptop
  Version:   1.17.3
  Created:   2026-12-22 11:30:27.295399 +0000 UTC
```

The block tells you who to ask: the **operation**, **who** holds it, the **version** and **when** it started. The error text ("resource temporarily unavailable") differs by backend; the `Lock Info` block is the useful part. The **ID** is what `force-unlock` asks for.

| Flag | Effect | When |
|---|---|---|
| `-lock-timeout=5m` | wait up to that long for a held lock before failing | pipelines, where another run is probably about to finish |
| `-lock=false` | do not lock at all | a quick preview `plan` while someone else applies; never for anything that writes |
| (default) | fail at once if the lock is held | interactive use |

```
$ terraform plan -lock-timeout=2s
Acquiring state lock. This may take a few moments...

Error: Error acquiring the state lock
```

> **Note:** `-lock=false` on a `plan` reads a snapshot that another run may be in the middle of changing, so the plan can be wrong. It is acceptable for a quick look and never for a command that writes.

Not every backend can lock; the Backends section lists which can and how. The local backend does: it keeps a small lock file next to the state while a run is active (`.terraform.tfstate.lock.info` in the working directory), and a second process on the same machine is refused.

## force-unlock

If a run is killed (a crashed CI job, a closed laptop, a lost network connection mid-apply), it may never release its lock. Then every later run fails with the same lock info. `terraform force-unlock` removes it:

```
$ terraform force-unlock 004020c7-d382-9645-923f-3c7c690071a5
```

It asks for confirmation unless you add `-force`. It does not touch your infrastructure, only the lock, and it needs the lock ID from the error as a safety check so that you cannot remove a different lock by accident.

Before you use it:

1. Read `Who` and `Created`. Is that run really dead? Look at the CI job or ask the person.
2. If it is still running, wait. Unlocking under a live writer means two writers, which is the exact problem the lock exists to prevent.
3. If the dead run was half-way through an apply, run `terraform plan` afterwards and read it carefully: some objects may exist that the state does not know about.

The command exists for **your own** stuck lock, once you know what stuck it. Putting `force-unlock` in a pipeline "to be safe" turns the lock off.

> **Key idea:** The lock makes concurrent writers fail instead of corrupt the state; wait with `-lock-timeout`, never run writing commands with `-lock=false`, and use `force-unlock` only for a lock you know is dead.
