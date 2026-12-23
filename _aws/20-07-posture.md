---
title: "Posture"
order: 7
level: security-services
summary: "Security Hub as the one place where findings land: CSPM standards and controls, the security score, aggregation across accounts and Regions, workflow status, automation rules and a weekly review."
topics: ["Security Hub", "CSPM", "controls", "automation rules"]
takeaways:
  - "Security Hub collects findings from GuardDuty, Inspector and its own configuration checks, so one list covers all of them."
  - "A CSPM control checks one resource setting against a standard; a failed check is a finding with a control ID like `S3.2`."
  - "CSPM reads resource settings through AWS Config, so recording must be on in every account and Region you want to score."
  - "Workflow status (NEW, NOTIFIED, SUPPRESSED, RESOLVED) is yours to set; compliance status (PASSED, FAILED) is the service's."
  - "Make a delegated administrator and a home Region once, then triage failed controls by severity and fix the ones that repeat."
---

## Two names, one job

GuardDuty tells you about attacks. **AWS Security Hub** tells you where the doors are open before an attacker finds them, and it puts every security finding of the account in one list. The product has changed its shape, so learn both names you will see in the console and the docs:

| Name | What it is |
|---|---|
| **Security Hub** | the unified service. It gathers findings from several sources, correlates them, shows them in an exposure view and lets you automate responses. Its findings use the OCSF format |
| **Security Hub CSPM** | the posture checks: *cloud security posture management*. It runs **controls** grouped in **standards** against your resources. Its findings use the older ASFF format |

Findings from CSPM, GuardDuty, Inspector and Macie all arrive in Security Hub. The baseline of Security Hub is free to switch on. An optional paid plan adds exposure findings (combinations of a vulnerability, a misconfiguration and an open network path that make a resource really reachable), an attack path graph and a resource inventory. The shape of the bill follows the number of checks and findings, not instance counts.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="Findings from GuardDuty, Inspector, Macie and CSPM controls flow into Security Hub in a delegated administrator account. Security Hub aggregates across accounts and Regions into a home Region, then sends findings to automation rules, to EventBridge for notifications and to ticketing tools.">
    <defs><marker id="a2007-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="190" height="44" rx="8" /><text x="95" y="22">GuardDuty</text></g>
    <g class="node node--muted"><rect x="0" y="56" width="190" height="44" rx="8" /><text x="95" y="78">Inspector</text></g>
    <g class="node node--muted"><rect x="0" y="112" width="190" height="44" rx="8" /><text x="95" y="134">Macie</text></g>
    <g class="node node--muted"><rect x="0" y="168" width="190" height="44" rx="8" /><text x="95" y="190">CSPM controls</text></g>
    <g class="node node--call"><rect x="275" y="48" width="190" height="116" rx="8" /><text x="370" y="96">Security Hub</text><text x="370" y="124">home Region</text></g>
    <g class="node node--proc"><rect x="550" y="0" width="194" height="44" rx="8" /><text x="647" y="22">automation rules</text></g>
    <g class="node node--ok"><rect x="550" y="84" width="194" height="44" rx="8" /><text x="647" y="106">EventBridge</text></g>
    <g class="node node--ok"><rect x="550" y="168" width="194" height="44" rx="8" /><text x="647" y="190">tickets</text></g>
    <path class="edge" d="M190 22L275 80" marker-end="url(#a2007-arrow)" />
    <path class="edge" d="M190 78L275 100" marker-end="url(#a2007-arrow)" />
    <path class="edge" d="M190 134L275 118" marker-end="url(#a2007-arrow)" />
    <path class="edge" d="M190 190L275 140" marker-end="url(#a2007-arrow)" />
    <path class="edge" d="M465 80L550 22" marker-end="url(#a2007-arrow)" />
    <path class="edge" d="M465 106H550" marker-end="url(#a2007-arrow)" />
    <path class="edge" d="M465 132L550 190" marker-end="url(#a2007-arrow)" />
  </svg>
  <figcaption>Four sources in, one list out; the home Region holds the aggregate of linked accounts and Regions</figcaption>
</figure>

## Set it up once

CSPM checks resource settings that it reads through **AWS Config**, so Config must record the resource types (the Audit section covers Config). When both services are on, a service-linked recorder is created if you had none. Without recording for a resource type, its controls give only WARNING findings, plus a failed finding for the Config control itself.

```
aws securityhub enable-security-hub --no-enable-default-standards
aws securityhub batch-enable-standards --standards-subscription-requests \
  StandardsArn=arn:aws:securityhub:eu-central-1::standards/aws-foundational-security-best-practices/v/1.0.0
aws securityhub get-enabled-standards
```

Choose standards with a reason:

| Standard | Use it for |
|---|---|
| **AWS Foundational Security Best Practices** | the recommended start: broad, AWS-written, covers most services. Keep it on |
| CIS AWS Foundations Benchmark | a community baseline for the account itself (IAM, logging, networking) |
| NIST SP 800-53 and 800-171, PCI DSS | when an audit or a contract requires them |
| Resource tagging | checks that cost and ownership tags exist |

Many controls appear in several standards. Security Hub shows one **consolidated** finding per control, so enabling a second standard does not double your list.

For an organization, do three things in the management account, then work from the administrator:

- Register a **delegated administrator** (see the [delegated administrators]({{ site.baseurl }}{% link _aws/05-07-delegated-admins.md %}) lesson), so findings of all accounts show up in one place.
- Pick a **home Region** and link the other Regions with a finding aggregator.
- Use **central configuration** (or a policy) to roll the same standards out to every account and Region, and to keep members from turning them off.

```
aws securityhub enable-organization-admin-account --admin-account-id 111122223333
aws securityhub create-finding-aggregator --region-linking-mode ALL_REGIONS
```

## A control and its finding

A **control** is one check, such as "S3 buckets should block public access". It has an ID made of the service and a number (for example `S3.2`), a severity, a short description and a remediation page. Each check ends with one of four **compliance statuses**:

| Status | Meaning |
|---|---|
| PASSED | the resource meets the control |
| FAILED | it does not; this is the one to work on |
| WARNING | a placeholder: Config does not record that resource type, so nothing was evaluated |
| NOT_AVAILABLE | the check could not produce a result |

Checks run either when the resource changes or on a periodic schedule, depending on the control. The **security score** is the share of controls that passed among the enabled controls that have data, shown per standard and overall, and it refreshes about once a day. Treat it as a trend line, not a grade: a score of 100 percent with half the controls disabled means nothing.

## The workflow

**Findings in.** Everything above arrives on its own once the service is on. For alerts, an EventBridge rule on the `Security Hub Findings - Imported` event is the same idea as in the GuardDuty module; filter on severity and on a failed status so you get a few messages, not thousands.

**Triage.** Sort by severity, then by count. A control that fails on 200 resources is one problem (a missing default in a template), not 200. The resources view shows what is behind a finding; the exposure view, if you have it, shows which failed controls sit on resources that are reachable from the internet. Fix those first.

**Fix.** Each control links to a remediation page. Whenever you can, fix the cause in code, so the next resource is born compliant, instead of clicking in the console. A control that is wrong for you (an old development account with no public data, say) is **disabled** for the account or Region with a reason, not ignored.

```
aws securityhub batch-update-standards-control-associations \
  --standards-control-association-updates \
  StandardsArn=arn:aws:securityhub:eu-central-1::standards/aws-foundational-security-best-practices/v/1.0.0,SecurityControlId=S3.2,AssociationStatus=DISABLED,UpdatedReason="public static site bucket, reviewed"
```

Disabled controls drop out of the score, and their findings move to archived after a few days.

**Suppress and annotate.** Every finding has a **workflow status** that you control. It is separate from the compliance status, which the service controls.

| Workflow status | Use it for |
|---|---|
| NEW | not yet looked at; the default |
| NOTIFIED | you told the resource owner |
| SUPPRESSED | reviewed, and you accept it; hidden from the default views |
| RESOLVED | you fixed it |

The service resets a finding to NEW if a RESOLVED one fails again (its compliance goes from passed to failed). A SUPPRESSED finding stays suppressed. Set the status and a note in bulk, up to 100 findings per call:

```
aws securityhub batch-update-findings \
  --finding-identifiers Id=arn:aws:securityhub:eu-central-1:123456789012:security-control/S3.2/finding/1234abcd-12ab-34cd-56ef-1234567890ab,ProductArn=arn:aws:securityhub:eu-central-1::product/aws/securityhub \
  --workflow Status=NOTIFIED \
  --note Text="sent to the shop team",UpdatedBy=secops
```

**Automate.** Use **automation rules** for steady handling: raise the severity of failed findings on production accounts, set SUPPRESSED on a known exception, add a note with the owner team, or create a ticket in Jira or ServiceNow. Rules run on new and updated findings in order of their rule order, there is a limit of 100 per account and Region, and the criteria can match accounts, resource tags, types and severity.

```
aws securityhub create-automation-rule --rule-name raise-prod-s3 --rule-order 1 \
  --description "S3 failures in production are critical" \
  --criteria file://criteria.json --actions file://actions.json
```

**Track.** Review weekly: new failed controls with high or critical severity, the oldest unresolved items, and accounts or Regions where the standard is not enabled. Findings from Inspector and GuardDuty also appear here, so one dashboard answers "what is open" for a whole organization. The same tracking idea, applied to vulnerabilities, is in the [vulnerability cycle]({{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %}) lesson of the Security Engineering course.

> **Warning:** Do not enable every standard on day one. You will get thousands of failed findings, and people stop looking. Start with the foundational standard, fix or disable the top controls, and add others when you have a reason.

> **Key idea:** Security Hub gives one list for findings from every security service plus configuration checks; set a delegated administrator and a home Region once, then triage by severity and count, fix causes in code, and mark exceptions with a reason.
