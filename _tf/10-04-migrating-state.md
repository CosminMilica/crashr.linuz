---
title: "Migrating state"
order: 4
level: backends
summary: "Move state between backends with init -migrate-state, choose -reconfigure when you only want to repoint, and back up first."
topics: ["-migrate-state", "-reconfigure", "state pull", "backup"]
takeaways:
  - "After a backend change, init asks one question: is the old state the one you want in the new place?"
  - "`-migrate-state` copies state to the new backend; `-reconfigure` copies nothing and an empty target plans to create everything."
  - "Migration order: back up with `state pull`, edit the block, `init -migrate-state`, then plan and expect no changes."
  - "`state push` refuses a different lineage or a lower serial; `-force` skips both, so pull a backup first."
  - "An older Terraform cannot read state written by a newer one, so upgrade team and CI together."
---

## When the backend changes

Sooner or later you change a backend: from local to S3, from one bucket to another, from S3 to HCP Terraform, or you remove it. Terraform notices that the block no longer matches what `.terraform/` remembers and refuses to continue until you run `terraform init` again. This is the message when you change the settings but run init without choosing a mode:

```text
Initializing the backend...

Error: Backend configuration changed

A change in the backend configuration has been detected, which may require
migrating existing state.

If you wish to attempt automatic migration of the state, use "terraform init
-migrate-state".
If you wish to store the current configuration with no changes to the state,
use "terraform init -reconfigure".
```

The two options answer one question: **is the state you have in the old place the state you want in the new place?**

<figure class="flow" style="--w: 730px">
  <svg viewBox="0 0 730 300" role="img" aria-label="Decision flow after you change a backend block. Back up the state with terraform state pull first. Then, if the existing state must move to the new place, run init with migrate-state. If the new place already holds the correct state, or you want to start with none, run init with reconfigure. Both end with a plan that should show no changes.">
    <defs><marker id="ms4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M305 54V90" marker-end="url(#ms4-head)" />
    <path class="edge" d="M305 130V152H155V170" marker-end="url(#ms4-head)" />
    <path class="edge" d="M305 130V152H455V170" marker-end="url(#ms4-head)" />
    <path class="edge" d="M155 214V258H180" marker-end="url(#ms4-head)" />
    <path class="edge" d="M455 214V258H430" marker-end="url(#ms4-head)" />
    <text class="edge-label" x="225" y="144">state must move</text>
    <text class="edge-label" x="395" y="144">new place is right</text>
    <g class="node node--call"><rect x="150" y="14" width="310" height="40" rx="8" /><text x="305" y="34">terraform state pull &gt; backup</text></g>
    <g class="node node--muted"><rect x="190" y="90" width="230" height="40" rx="8" /><text x="305" y="110">edit the block</text></g>
    <g class="node node--proc"><rect x="20" y="170" width="270" height="44" rx="8" /><text x="155" y="192">init -migrate-state</text></g>
    <g class="node node--proc"><rect x="330" y="170" width="250" height="44" rx="8" /><text x="455" y="192">init -reconfigure</text></g>
    <g class="node node--ok"><rect x="180" y="240" width="250" height="36" rx="8" /><text x="305" y="258">plan: no changes</text></g>
  </svg>
  <figcaption>Back up, change the block, choose migrate or reconfigure, then confirm with a plan that shows nothing to do</figcaption>
</figure>

## The two modes

| Flag | What it does | Use it when |
|---|---|---|
| `-migrate-state` | copies the state from the old backend to the new one, asking for confirmation | moving local to remote, or a bucket to another bucket |
| `-reconfigure` | points at the new backend and ignores the old one; nothing is copied | the new place already has the right state, or the old one is gone |
| `-force-copy` | with `-migrate-state`, answers yes to every prompt | automation, after you are sure |
| `-backend=false` | skips the backend step | a check that only needs the code, such as `terraform validate` in CI |

If you use several workspaces, Terraform offers to copy all of them. And if you merely reconfigure the same backend, it still asks about migrating, and "no" is a valid answer.

With `-migrate-state` to a new path, the old file stays where it was and the new one gets the same content. With `-reconfigure` to a path that holds no state, the next plan wants to create everything again. That is the risk of `-reconfigure`: pointed at an empty location, Terraform believes nothing exists, and an `apply` would try to create what is already there.

## Moving local state to a remote backend

The usual first migration, in order:

1. Check you have a recent plan with no pending changes, and that nobody else is working on it.
2. Back up: `terraform state pull > backup.tfstate`, and keep a copy of the local `terraform.tfstate` too.
3. Add the `backend` block (and create the bucket first, see the next lessons).
4. Run `terraform init -migrate-state`, and answer yes to copy the existing state.
5. Run `terraform plan`. It must show no changes. Anything else means you migrated the wrong state.
6. Delete the old local `terraform.tfstate` and its backups once the remote one is confirmed.

The reverse also works: remove the block and run init. Terraform says it is unconfiguring the backend and offers to copy the state into a local `terraform.tfstate`.

```text
Terraform has detected you're unconfiguring your previously set "local" backend.

Successfully unset the backend "local". Terraform will now operate locally.
```

## Rescue tools

`terraform state pull` prints the current state to the screen, so it doubles as a backup and a read-only look at what the backend holds. `terraform state push` does the opposite and overwrites the remote state, so use it only to repair something. It protects you in two ways: it refuses a state with a different **lineage** (a unique ID given when the state was created, so it is a different state altogether) and a state with a lower **serial** (a counter that rises on each change, so the remote copy is newer). `-force` skips both checks, and even then pull a backup first.

> **Note:** If the Terraform version on your machine is older than the one that last wrote the state, it refuses to read it. Upgrading the state format is a one-way step, so move all team members and CI to the new version together.

> **Key idea:** Changing a backend is a one-off operation: back up the state, edit the block, run `init -migrate-state` to copy it or `init -reconfigure` to just repoint, and confirm with a plan that reports no changes.
