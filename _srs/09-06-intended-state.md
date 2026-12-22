---
title: "Intended state"
order: 6
level: recovery
summary: "Recovery means returning to a known good state, so write that state down: files, settings, firmware, whole services, and a way to compare it with reality."
topics: ["intended state", "drift", "IaC", "GitOps"]
takeaways:
  - "You can only return to a state you wrote down; state includes code version, port, boot behaviour and config."
  - "One generic check, comparing file digests with the intended set, catches bit flips, bad rollouts and hand edits alike."
  - "Track firmware too, including inactive images like the fallback BIOS or second boot disk that go live during recovery."
  - "For global services, be able to run a second instance and describe it in code, as with Terraform or manifests."
  - "Test the cold start from empty to find quota limits and circular dependencies, like a secret store needing its own cluster."
---

## You cannot return to what you never wrote down

Every kind of failure ends the same way: put the system back into a good state. That is easy only if you know the good state and can read the real one. The more of it you encode, and the less is left to hand changes, the faster you spot "back to normal".

**State** is wider than data. Even a "stateless" web service has state: the version of the code, the port it listens on, whether it starts at boot, and its configuration. Treat all of that as state.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="An intended state held in version control and an observed state reported by each host are both compared. The comparison produces a list of deviations, which is logged. Each deviation is repaired, which changes the observed state again.">
    <defs><marker id="state-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 50H288" marker-end="url(#state-head)" />
    <path class="edge" d="M559 50H452" marker-end="url(#state-head)" />
    <path class="edge" d="M370 80V138" marker-end="url(#state-head)" />
    <path class="edge" d="M507 160H579" marker-end="url(#state-head)" />
    <path class="edge" d="M659 138V80" marker-end="url(#state-head)" />
    <text class="edge-label" x="543" y="148">fix</text>
    <text class="edge-label" x="690" y="112">changes</text>
    <g class="node node--proc"><rect x="1" y="20" width="180" height="60" rx="8" /><text x="91" y="40">intended state</text><text x="91" y="62">(in git)</text></g>
    <g class="node node--call"><rect x="290" y="25" width="160" height="50" rx="8" /><text x="370" y="50">compare</text></g>
    <g class="node node--muted"><rect x="561" y="20" width="177" height="60" rx="8" /><text x="650" y="40">observed state</text><text x="650" y="62">(from hosts)</text></g>
    <g class="node node--call"><rect x="260" y="140" width="247" height="60" rx="8" /><text x="383" y="160">deviation list,</text><text x="383" y="182">logged centrally</text></g>
    <g class="node node--ok"><rect x="581" y="140" width="157" height="60" rx="8" /><text x="660" y="170">repair</text></g>
  </svg>
  <figcaption>A loop that always compares wanted with actual turns very different failures into one repair process</figcaption>
</figure>

## Layer by layer

| Layer | What to encode | How you check |
|---|---|---|
| **Host** | package versions, file hashes, config, services | agent compares file digests with the assigned package set; reimage if repair is too hard |
| **Firmware and devices** | firmware versions and settings (boot order, secure boot keys, secondary boot device) | an "activation check" script per component that talks to the hardware |
| **Service** | container images, manifests, cloud resources | a GitOps controller or a `plan` run against the code |
| **Global services** (storage, naming, identity) | how to create them from nothing | rebuild a second instance in a test account |

### Hosts

One generic mechanism recovers from many different causes. A flipped bit on disk, a rollout that accidentally rewrote another team's file, and an unreviewed hand edit all show up the same way: the digest of a file differs from the intended one.

A minimal, working form of the idea:

```
$ cd etc && sha256sum * > ../intended.sha256     # at "good" time
... someone edits sshd.conf ...
$ sha256sum -c ../intended.sha256
app.conf: OK
sshd.conf: FAILED
sha256sum: WARNING: 1 computed checksum did NOT match
```

Real tools do this at scale: configuration management (Ansible, Puppet), file integrity checkers (AIDE), package verification (`rpm -V`, `debsums`), and Kubernetes controllers that reconcile the cluster with a Git repository (Argo CD and Flux). Immutable images go one step further: you do not repair a host, you replace it.

Remember **in-memory state**. A daemon that read its config at start will not notice a repaired file. Each package should carry an idempotent hook that restarts the service after a repair, and one that cleans up before removal.

Two security benefits come for free. Every deviation is a data point: an attacker's change is flagged and logged centrally, so they cannot easily erase their tracks. And in the forensic work that follows, you know exactly what was touched.

### Firmware

Track at least the version of each device's firmware; ideally also its settings. Include inactive images too: the fallback BIOS or the second boot disk can become live exactly when you recover, and recovery is a bad moment to discover it is stuck waiting for a keypress. Let the owners of each component write their own check and repair logic, and let the central system only see "target, current, deviation".

### Whole services

The hardest things to recover are the persistent, global ones: storage, naming, identity. Three rules:

1. **Be able to run a second instance**, even if you never plan to. Build "the one cluster" so that a second one is possible.
2. **Capture how the service is made**, in code (Terraform and OpenTofu, Kubernetes manifests, Helm charts), the same way tests capture intended behaviour.
3. **Test the cold start.** A full rebuild touches a long chain of dependencies. Typical findings: not enough quota or spare capacity in the account, and circular dependencies (the secret store needs the cluster that needs the secret store).

> **Note:** automation that captures "most" of your state gives false comfort. The part it misses is the part you find during the outage.

> **Key idea:** write down the state you want at every layer, compare it with the real state all the time, and repair deviations through one path, so that any failure becomes "return to intended".
