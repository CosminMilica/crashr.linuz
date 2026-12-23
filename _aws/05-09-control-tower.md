---
title: "Control Tower"
order: 9
level: organizations
summary: "What a landing zone is, what AWS Control Tower builds and governs for you, how its controls and Account Factory work, and when to use it instead of plain Organizations."
topics: ["Control Tower", "landing zone", "Account Factory", "controls"]
takeaways:
  - "Control Tower builds a landing zone on top of Organizations, IAM Identity Center, Service Catalog, Config and CloudTrail."
  - "Controls are preventive (SCPs, RCPs, declarative), detective (Config rules) or proactive (CloudFormation hooks)."
  - "Create accounts with Account Factory or AFT; an account made directly in Organizations is not enrolled."
  - "Never edit or detach the SCPs, roles or Config resources Control Tower owns; fix drift with Reset or Re-register."
  - "Control Tower has no fee of its own; you pay for Config, CloudTrail, Service Catalog and the other services it turns on."
---

## What it gives you

Organizations gives you the tree and the policy mechanics. Everything else in this section (the OU layout, the baseline in each account, the logging, the guardrails) is work you would build yourself. **AWS Control Tower** does that work for you: it sets up a **landing zone**, a multi-account environment that follows AWS's recommendations, and then keeps it in line.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 182" role="img" aria-label="AWS Control Tower orchestrates five services: Organizations for OUs and policies, IAM Identity Center for workforce sign-in, Service Catalog for Account Factory, Config for detective rules, and CloudFormation for StackSets and hooks.">
    <defs><marker id="a0509-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="280" y="1" width="200" height="38" rx="6" /><text x="380" y="20">Control Tower</text></g>
    <path class="edge" d="M380 39V62" />
    <path class="edge" d="M75 62H685" />
    <path class="edge" d="M75 62V82" marker-end="url(#a0509-head)" />
    <path class="edge" d="M228 62V82" marker-end="url(#a0509-head)" />
    <path class="edge" d="M380 62V82" marker-end="url(#a0509-head)" />
    <path class="edge" d="M532 62V82" marker-end="url(#a0509-head)" />
    <path class="edge" d="M685 62V82" marker-end="url(#a0509-head)" />
    <g class="node node--proc"><rect x="1" y="84" width="148" height="94" rx="8" /><text x="75" y="104">Organizations</text><text x="75" y="131">OUs</text><text x="75" y="158">SCPs</text></g>
    <g class="node node--proc"><rect x="154" y="84" width="148" height="94" rx="8" /><text x="228" y="104">Identity</text><text x="228" y="131">Center</text><text x="228" y="158">workforce SSO</text></g>
    <g class="node node--proc"><rect x="306" y="84" width="148" height="94" rx="8" /><text x="380" y="104">Service</text><text x="380" y="131">Catalog</text><text x="380" y="158">Acct Factory</text></g>
    <g class="node node--proc"><rect x="458" y="84" width="148" height="94" rx="8" /><text x="532" y="104">Config</text><text x="532" y="131">detective</text><text x="532" y="158">rules</text></g>
    <g class="node node--proc"><rect x="611" y="84" width="148" height="94" rx="8" /><text x="685" y="104">CloudFormation</text><text x="685" y="131">StackSets</text><text x="685" y="158">hooks</text></g>
  </svg>
  <figcaption>Control Tower is an orchestration layer: it drives other services and manages the resources it creates with them</figcaption>
</figure>

| Part | What it is |
|---|---|
| **Landing zone** | the governed multi-account environment: OUs, shared accounts, identity, logging, baseline; one per organization, tied to a **home Region** |
| **Controls** | single-rule guardrails, kept enabled or detected continuously |
| **Account Factory** | a configurable template that provisions and enrolls accounts with the baseline already applied |
| **Dashboard** | one view of accounts, enabled controls and noncompliant resources, by OU and account |

## What setup does

You can start with a new organization, or launch it in your existing one. In an existing organization it works in parallel: your current OUs and accounts are untouched until you register them, and the management account stays the management account. Setup needs room in your account quota for at least two new accounts.

When it launches, Control Tower:

1. creates the **Security OU**, and, if you choose, a **Sandbox OU**, under the root (landing zone version 4.0 lets you pick your own structure instead);
2. creates or enrolls the accounts for the service integrations: **log archive** and **audit** in the classic layout (the integration accounts for logging, security roles, Config and backup in newer versions);
3. sets up **IAM Identity Center** with groups, or lets you keep your own identity provider;
4. turns on the mandatory preventive and detective controls;
5. optionally creates an organization-level **CloudTrail** trail and Config recording that feed the log archive bucket.

A few conditions apply before launch: the home Region must match an existing IAM Identity Center's Region; Config trusted access must not already be enabled in the management account; the required services (S3, EC2, SNS, VPC, CloudFormation, CloudTrail, CloudWatch, Config, IAM, Lambda) must be available, which they are by default.

> **Note:** There is no fee for Control Tower itself. You pay for what it turns on: Config rules and recording, CloudTrail, Service Catalog and the rest. Ephemeral workloads can drive Config costs up, and a CloudTrail trail you made yourself plus Control Tower's causes duplicate charges.

## Controls

A control is one plain-language rule. Each has a behavior and a guidance level.

| Behavior | How it is implemented | Example |
|---|---|---|
| **Preventive** | SCPs, RCPs and declarative policies; a blocked call is denied and logged | block changes to the logging bucket policy |
| **Detective** | AWS Config rules; they log and flag, they do not block | detect an unencrypted EBS volume attached to an instance |
| **Proactive** | CloudFormation hooks; they stop a non-compliant resource from being created by a template | refuse a template that creates an unencrypted resource |

| Guidance | Meaning |
|---|---|
| **Mandatory** | always on, cannot be changed |
| **Strongly recommended** | on by default, you may turn them off |
| **Elective** | off until you enable them |

Things to know:

- preventive controls are not applied to the management account;
- the **Region deny** control is special: it applies to the whole landing zone, cannot cover the home Region, and exempts global services such as IAM and Organizations; check there are no resources in a denied Region before you enable it;
- at most **10 SCPs** per OU apply inside a landing zone, which limits how many extra SCPs you can add yourself;
- Control Tower deploys its resources with CloudFormation StackSets, one stack instance per account and Region; an instance marked `Outdated` after an update is normal;
- controls can be switched on from the console or the API, and the catalog of available controls is queryable.

```
aws controltower list-landing-zones
aws controltower list-enabled-controls --target-identifier arn:aws:organizations::111122223333:ou/o-a1b2c3d4e5/ou-ab12-33333333
aws controlcatalog list-controls
```

## Accounts: Account Factory and AFT

| Way to get an account | Use it for |
|---|---|
| **Account Factory (console)** | creating a standard account in a governed OU; up to 5 at a time |
| **Enroll account** | bringing an existing account in, after checking prerequisites; this baselines it with CloudTrail, Config and roles |
| **Auto-enrollment** | accounts moved into a registered OU enroll themselves |
| **Account Factory Customization (AFC)** | a Service Catalog *blueprint* (CloudFormation or Terraform) that adds your own resources at creation |
| **Account Factory for Terraform (AFT)** | a GitOps pipeline: you commit an account request file, and AFT creates and customizes the account |

AFT is a good fit once the shop's account list is code. You push an account request to a repository, a pipeline calls Account Factory and then runs your customizations for all accounts, for a set of accounts or for one account. It lives in its own **AFT management account**, separate from the Control Tower management account, and it is meant for provisioning and customizing accounts, not for deploying the shop itself. The Terraform course explains [the workflow]({{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}) it automates.

An account created or invited directly in Organizations is **not** enrolled, even inside a governed organization, so create accounts the Control Tower way once you adopt it.

## Staying in line: drift

**Drift** is any change to a resource Control Tower created, or any difference between what it set up and what is there now. Detection is automatic.

| Fix | When |
|---|---|
| **Reset** the landing zone | reapply the saved configuration (version 3.1 or later) |
| **Re-register** an OU | repair OU-level drift |
| **ResetEnabledControl** | repair one control through the API |
| **Update** | change the landing zone settings, or upgrade its version |

Rules that prevent drift:

- do not edit or detach the SCPs Control Tower attached; add new SCPs next to them instead, and remember updates reset its own to the standard form;
- do not delete or change the roles, stack sets, Config recorder or aggregator it created;
- keep `FullAWSAccess` attached and separate from other SCPs;
- do not disable its trusted access in Organizations;
- after extending governance to a new Region or removing one, update every account in the OU, or you get **mixed governance**, where detective and proactive controls cannot be enabled until you reset them.

With landing zone version 4.0, drift notifications go to EventBridge in the management account instead of an SNS topic, so create a rule there.

## Control Tower or plain Organizations

| | Control Tower | Organizations plus your own code |
|---|---|---|
| **Time to a baseline** | a landing zone in under an hour | you design and build each piece |
| **Fit** | more than a handful of accounts, compliance pressure, many requesters | a few accounts, a team that already codes its baseline |
| **Control** | its structure, its SCPs, its drift rules | everything is yours, and everything is on you |
| **Customization** | Account Factory, AFC, AFT, CfCT | any IaC you like |
| **Mixing** | you can still manage OUs and extra policies in Organizations, but accounts you create there are not enrolled | n/a |

For the shop, a small team that already works in Terraform can run plain Organizations from code and add Control Tower later by registering the existing organization. A team that must show auditors consistent guardrails from day one starts with Control Tower and customizes through AFT.

> **Key idea:** Control Tower turns the manual work of this section into a managed landing zone with controls and Account Factory; use it when you want guardrails and enrollment handled for you, and keep your hands off the resources it owns.
