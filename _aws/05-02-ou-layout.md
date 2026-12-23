---
title: "OU layout"
order: 2
level: organizations
summary: "The recommended organizational units (security, infrastructure, workloads, sandbox and the optional ones), which accounts go where, and how to start small."
topics: ["OU", "Security OU", "Workloads OU", "Sandbox OU"]
takeaways:
  - "Start with Security and Infrastructure OUs, then add Workloads and Sandbox; the rest are optional."
  - "The Security OU holds the log archive and the security tooling accounts; log data lives only in the log archive."
  - "Split the Workloads OU into prod and non-prod; non-prod accounts must not depend on production."
  - "Sandbox accounts never get promoted to workload accounts and get a spend budget."
  - "Organizations allows 5 OU levels, but a flat layout with policies on OUs is easier to reason about."
---

## OUs group accounts that share controls

An **organizational unit (OU)** is a folder for accounts. You do not create OUs to mirror the company chart. You create one when a set of accounts needs the same controls, the same owner or the same lifecycle, so that you can attach a policy once to the OU and have it apply to all of them.

AWS recommends a small set of OUs, in two groups. The foundational ones hold the accounts that run the environment itself. The rest hold the business workloads and the people experimenting.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 350" role="img" aria-label="An organization tree for the shop. The root contains the management account shop-mgmt and a Suspended OU. Under the root are four OUs. The Security OU holds log-archive and security-tooling. The Infrastructure OU holds network and backup. The Workloads OU holds a Prod OU with shop-prod and a NonProd OU with shop-staging and shop-dev. The Sandbox OU holds sandbox-1 and sandbox-2.">
    <path class="edge" d="M285 17H215" />
    <path class="edge" d="M475 17H560" />
    <path class="edge" d="M385 34V52" />
    <path class="edge" d="M100 52H670" />
    <path class="edge" d="M100 52V70" />
    <path class="edge" d="M290 52V70" />
    <path class="edge" d="M480 52V70" />
    <path class="edge" d="M670 52V70" />
    <path class="edge" d="M100 104V183" />
    <path class="edge" d="M290 104V183" />
    <path class="edge" d="M670 104V183" />
    <path class="edge" d="M402 104V227" />
    <path class="edge" d="M402 139H415" />
    <path class="edge" d="M402 227H415" />
    <path class="edge" d="M425 156V183H435" />
    <path class="edge" d="M425 244V315" />
    <path class="edge" d="M425 271H435" />
    <path class="edge" d="M425 315H435" />
    <g class="node node--call"><rect x="15" y="0" width="200" height="34" rx="6" /><text x="115" y="17">shop-mgmt</text></g>
    <g class="node node--call"><rect x="285" y="0" width="200" height="34" rx="6" /><text x="385" y="17">Root</text></g>
    <g class="node node--muted"><rect x="560" y="0" width="195" height="34" rx="6" /><text x="657" y="17">Suspended OU</text></g>
    <g class="node node--proc"><rect x="15" y="70" width="170" height="34" rx="6" /><text x="100" y="87">Security OU</text></g>
    <g class="node node--proc"><rect x="205" y="70" width="170" height="34" rx="6" /><text x="290" y="87">Infrastructure</text></g>
    <g class="node node--proc"><rect x="395" y="70" width="170" height="34" rx="6" /><text x="480" y="87">Workloads OU</text></g>
    <g class="node node--proc"><rect x="585" y="70" width="170" height="34" rx="6" /><text x="670" y="87">Sandbox OU</text></g>
    <g class="node node--muted"><rect x="15" y="122" width="170" height="34" rx="6" /><text x="100" y="139">log-archive</text></g>
    <g class="node node--muted"><rect x="15" y="166" width="170" height="34" rx="6" /><text x="100" y="183">security-tooling</text></g>
    <g class="node node--muted"><rect x="205" y="122" width="170" height="34" rx="6" /><text x="290" y="139">network</text></g>
    <g class="node node--muted"><rect x="205" y="166" width="170" height="34" rx="6" /><text x="290" y="183">backup</text></g>
    <g class="node node--muted"><rect x="585" y="122" width="170" height="34" rx="6" /><text x="670" y="139">sandbox-1</text></g>
    <g class="node node--muted"><rect x="585" y="166" width="170" height="34" rx="6" /><text x="670" y="183">sandbox-2</text></g>
    <g class="node node--proc"><rect x="415" y="122" width="150" height="34" rx="6" /><text x="490" y="139">Prod OU</text></g>
    <g class="node node--ok"><rect x="435" y="166" width="130" height="34" rx="6" /><text x="500" y="183">shop-prod</text></g>
    <g class="node node--proc"><rect x="415" y="210" width="150" height="34" rx="6" /><text x="490" y="227">NonProd OU</text></g>
    <g class="node node--muted"><rect x="435" y="254" width="130" height="34" rx="6" /><text x="500" y="271">shop-staging</text></g>
    <g class="node node--muted"><rect x="435" y="298" width="130" height="34" rx="6" /><text x="500" y="315">shop-dev</text></g>
  </svg>
  <figcaption>A starting tree for the shop: foundational OUs on the left, workloads and sandboxes on the right, the management account kept apart from all of them</figcaption>
</figure>

## The recommended OUs

| OU | Holds | Owned by |
|---|---|---|
| **Security** | `log-archive`, `security-tooling` | the security team |
| **Infrastructure** | accounts for shared infrastructure: network, backup, identity, operations tooling | the platform and operations teams |
| **Workloads** | business workloads, production and non-production | the product teams |
| **Sandbox** | accounts where builders experiment | each builder or team |

Those four are the core. Add the others when you need them.

| Optional OU | When you need it |
|---|---|
| **Policy Staging** | to test an SCP or tag policy change on a few accounts before it reaches the real OUs |
| **Suspended** | for closed or retired accounts: attach a policy that denies everything and tag the account with details so it can be traced or restored |
| **Exceptions** | for the few accounts that need different security rules than Workloads; keep it near empty |
| **Transitional** | a holding area for accounts you bring in (an acquisition, accounts made before the structure existed) until you decide what to do with them |
| **Deployments** | for CI/CD accounts, when their rules differ from the workload accounts' |
| **Individual Business Users** | for non-developers who need to manage a few resources directly, such as a bucket shared with a partner |
| **Business Continuity** | an advanced, near air-gapped data bunker for recovery from a severe event; most disaster recovery is done with a backup account in Infrastructure |

## The Security OU

Two accounts cover the basics.

| Account | Purpose |
|---|---|
| **Log archive** | the single consolidation point for audit logs (CloudTrail), configuration history (AWS Config) and other logs from every account |
| **Security tooling** | the home of the security services' administrators (GuardDuty, Security Hub, Inspector, IAM Access Analyzer and similar) and of investigation access |

Treat the log archive as write-only evidence: put only log data there so access can be tiny, give consumers read-only roles, apply an SCP that blocks changes or deletion of the logging buckets, and turn on S3 versioning. The Audit and cost section covers CloudTrail itself. The security tooling account works as a **delegated administrator**; the Delegated admins module explains the mechanism.

## The Infrastructure OU

This OU holds shared infrastructure, not applications. Its accounts are administrative and owned by the platform and operations teams. Typical members:

| Account | What it centralizes |
|---|---|
| **Network** | VPCs, the Transit Gateway shared with the organization, DNS resolvers, VPN and Direct Connect, inspection points |
| **Backup** | backup policy administration and the central vaults |
| **Identity** | IAM Identity Center administration, if you do not keep it in the management account |
| **Operations tooling** | dashboards and tools used by the operations team |

Production and non-production copies of these accounts usually make no sense. If you need a non-production network account to test a change, treat it as a workload and place it under the non-production Workloads OU.

## The Workloads and Sandbox OUs

The **Workloads OU** gets child OUs for production and non-production (often called Prod and SDLC or NonProd). Non-production accounts must not depend on production ones, and security controls attach to the child OU, so production gets the stricter set.

The **Sandbox OU** is for freedom with limits:

- one sandbox account per builder or team, each with a **budget** so spend stays inside policy;
- no connection to internal networks and no corporate or non-public data;
- resources are temporary: purge them on a schedule and stop idle instances;
- never promote a sandbox to a workload account, build a development account instead.

Because an organization has a maximum number of accounts, recycling sandboxes (clean and reuse them) beats creating and closing one per person.

> **Note:** Do not copy the full list on day one. Create the Security and Infrastructure OUs first, add Workloads and Sandbox when the first product moves in, and add the optional OUs when a real case appears. Moving an account between OUs later is a single call.

> **Key idea:** Build the tree around shared controls and ownership: Security and Infrastructure for the platform, Workloads (prod and non-prod) for products, Sandbox for experiments, and optional OUs only when a real need shows up.
