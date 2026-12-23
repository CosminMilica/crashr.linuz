---
title: "Patching"
order: 9
level: scaling-and-fleet
summary: "Patch Manager: baselines, scan versus install, patch groups and patch policies, reading compliance, and when to bake a new AMI and refresh the group instead."
topics: ["Patch Manager", "patch baseline", "compliance", "immutable vs patched"]
takeaways:
  - "A patch baseline is the rule set that says which patches are approved, and after how many days."
  - "`AWS-RunPatchBaseline` with `Operation=Scan` only reports; `Install` installs and reboots when needed."
  - "A patch policy in Quick Setup is the recommended way to schedule patching, including across accounts."
  - "Patch Manager does not test patches and does not do major OS version upgrades."
  - "For Auto Scaling groups, baking a patched AMI and running an instance refresh is often simpler than patching in place."
---

## What Patch Manager does

**Patch Manager** is the Systems Manager capability that finds missing operating system patches on managed nodes and installs them. It does not run on its own: a schedule (a patch policy, a maintenance window or an association) runs the document `AWS-RunPatchBaseline` on nodes, the agent does the work with the package manager of the OS (`dnf`, `apt`, Windows Update) and reports the result.

| Piece | What it is |
|---|---|
| Patch baseline | which patches count as approved: classification, severity, product, and an auto-approval delay |
| Operation | `Scan` (report only) or `Install` |
| Targeting | by patch group tag, or in a patch policy |
| Schedule | cron or rate, in a policy, window or association |
| Compliance | the result per node, kept in Systems Manager |

## Baselines

AWS provides a predefined baseline for each supported OS. They are used when you assign nothing else. For example, the baseline for Amazon Linux 2023 approves security updates of Critical and Important severity plus bug fixes, **seven days** after release, and the one for Ubuntu approves immediately. The delay gives a bad update time to be pulled from the repository before it reaches you. You cannot edit a predefined baseline, but you can create a custom one.

```
aws ssm create-patch-baseline \
  --name shop-al2023-prod \
  --operating-system AMAZON_LINUX_2023 \
  --approval-rules 'PatchRules=[{PatchFilterGroup={PatchFilters=[{Key=CLASSIFICATION,Values=[Security,Bugfix]},{Key=SEVERITY,Values=[Critical,Important]}]},ApproveAfterDays=7}]' \
  --description "Shop prod: security and bugfix, 7 days"

aws ssm register-patch-baseline-for-patch-group \
  --baseline-id pb-0abc123def4567890 --patch-group shop-prod
```

A **patch group** is a tag on the node: key `Patch Group` (or `PatchGroup`), value of your choice. A node with no tag gets the default baseline for its OS. Tag the nodes in the launch template, as in the first module.

## Scan, install, reboot

```
aws ssm send-command --document-name AWS-RunPatchBaseline \
  --targets Key=tag:Patch\ Group,Values=shop-prod \
  --parameters Operation=Scan \
  --max-concurrency 10% --max-errors 1
```

- `Scan` finds what is missing and **never** installs or reboots.
- `Install` installs the approved patches, and reboots if a patch needs it. The parameter `RebootOption` can be set to `NoReboot` so that you choose the time yourself; the node then shows `INSTALLED_PENDING_REBOOT`.
- Use the same rate controls as in Run Command. A patch that breaks the service on one node is a small incident, on all nodes at the same time a large one.
- Nodes need Python on most Linux distributions (a supported 3.x), the usual repositories, and access to the S3 endpoints that Patch Manager uses. In a private subnet add an S3 [gateway endpoint]({{ site.baseurl }}{% link _aws/07-03-gateway-endpoints.md %}).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Patching flow. A schedule runs AWS-RunPatchBaseline with Scan or Install. The agent compares the node with the baseline, installs and reboots only in Install, and reports compliance. Compliance is read with describe-instance-patch-states.">
    <defs><marker id="a1009-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="160" height="50" rx="8" /><text x="80" y="25">schedule</text></g>
    <g class="node node--call"><rect x="194" y="0" width="160" height="50" rx="8" /><text x="274" y="25">baseline</text></g>
    <g class="node node--muted"><rect x="388" y="0" width="160" height="50" rx="8" /><text x="468" y="25">Scan | Install</text></g>
    <g class="node node--ok"><rect x="582" y="0" width="160" height="50" rx="8" /><text x="662" y="25">compliance</text></g>
    <g class="node node--muted"><rect x="388" y="110" width="160" height="50" rx="8" /><text x="468" y="135">reboot if needed</text></g>
    <path class="edge" d="M160 25H194" marker-end="url(#a1009-arrow)" />
    <path class="edge" d="M354 25H388" marker-end="url(#a1009-arrow)" />
    <path class="edge" d="M548 25H582" marker-end="url(#a1009-arrow)" />
    <path class="edge" d="M468 50V110" marker-end="url(#a1009-arrow)" />
    <text class="edge-label" x="545" y="84">Install only</text>
  </svg>
  <figcaption>Scan only reports; Install changes the node and reports after that</figcaption>
</figure>

## Policies versus patch groups

| | Patch policy (Quick Setup) | Patch groups and windows |
|---|---|---|
| Set up in | Quick Setup, one configuration | baseline, tag, window or association, each by hand |
| Scope | accounts, Regions or an Organization | one account and Region |
| Status | the recommended method | older method; still works |

A patch policy bundles the baseline, schedule, scan or scan-and-install choice and the targets in one place, and can span an AWS Organization. **Patch now** is for an urgent fix: it runs `Install` at once. Without your own concurrency value it takes nodes in tiers, depending on the target count: one at a time when there are fewer than 25 nodes, 5 percent for 25 to 100, 8 percent for 101 to 1,000, and 10 percent for more.

## Reading compliance

```
aws ssm describe-instance-patch-states \
  --instance-ids i-0abc123def456789a \
  --query 'InstancePatchStates[].[InstanceId,InstalledCount,MissingCount,FailedCount]' --output table

aws ssm describe-instance-patches --instance-id i-0abc123def456789a \
  --filters Key=State,Values=Missing,Failed \
  --query 'Patches[].[Title,Classification,Severity,State]' --output table
```

| State | Meaning |
|---|---|
| `INSTALLED` | installed by Patch Manager |
| `INSTALLED_OTHER` | there, but not by Patch Manager and not in the baseline |
| `INSTALLED_PENDING_REBOOT` | installed, and a reboot is needed |
| `INSTALLED_REJECTED` | installed but the baseline rejects it |
| `MISSING` | approved and not installed |
| `FAILED` | tried and failed |

A node is **compliant** when it has no missing, failed or rejected patches. Read that carefully: it means that the approved patches are installed, no more. A patch that your baseline does not approve, or that the vendor has not shipped yet, is not counted.

> **Note:** AWS does not test patches. It installs what the vendor repository offers and the baseline approves. Test on a staging group first, then production through a later schedule. Patch Manager also cannot upgrade a node to a new major OS version.

## Patch in place or replace

For nodes of an Auto Scaling group there is another way: do not patch them, **replace** them.

| | Patch in place | Bake an AMI and refresh |
|---|---|---|
| What changes | the running node | the image; nodes are new |
| Drift | each node has its own patch history | all nodes are identical |
| Rollback | uninstall, or restore a snapshot | point the template at the previous AMI |
| Speed to fix an old node | minutes | new image build, then rollout |
| Fits | long-lived servers, databases on EC2, nodes that you cannot replace | stateless fleets behind a load balancer |

With the second approach the pieces are already in your hands: build the AMI (an image pipeline or Automation), put the new ID in the launch template version (first module), start an instance refresh (Rollouts module) and let health checks guard it. Keep Patch Manager in `Scan` mode on such fleets: it then reports instances that have fallen behind.

> **Key idea:** Patch Manager applies a baseline on a schedule and reports compliance, which is a statement about approved patches only. Use a patch policy for long-lived nodes and use a new AMI plus an instance refresh for stateless groups.
