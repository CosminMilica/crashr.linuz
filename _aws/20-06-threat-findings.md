---
title: "Threat findings"
order: 6
level: security-services
summary: "Amazon GuardDuty as an operator workflow: what it watches, how to read a finding type, getting findings out to alerts, triage, fixing a compromised instance or key, suppressing the expected, and tracking the rest."
topics: ["GuardDuty", "findings", "suppression rules", "EventBridge"]
takeaways:
  - "GuardDuty reads CloudTrail management events, VPC flow logs and DNS logs on its own; you install nothing and change no log setting."
  - "A finding type reads `ThreatPurpose:Resource/Family.Mechanism!Artifact`; severity is Low, Medium, High (7.0 to 8.9) or Critical (9.0 and up)."
  - "Findings live 90 days and repeats aggregate into one finding with a count; EventBridge and an S3 export keep them longer."
  - "A suppression rule archives matching findings, hides them from EventBridge and Security Hub, so scope it to one finding type plus one resource."
  - "For a compromised instance: isolate it with a security group, find the cause, then replace it; for a key, deactivate and review CloudTrail."
---

## What GuardDuty watches

**Amazon GuardDuty** looks for signs of compromise in your accounts: stolen credentials used from a strange place, an instance talking to a known command-and-control address, a bucket being read in an unusual way, cryptocurrency mining. It uses threat intelligence feeds, anomaly detection and machine learning over data it reads by itself.

You enable it per account and **per Region**. Switching it on does not touch your logging: it reads its own independent copy of three **foundational data sources**.

| Source | What it shows |
|---|---|
| CloudTrail management events | API calls: who did what, from which address |
| VPC flow logs | network traffic of your EC2 instances |
| DNS query logs | names your resolver looked up |

On top of these you can turn on **protection plans**, each with its own data and its own cost.

| Plan | Adds |
|---|---|
| S3 Protection | CloudTrail data events of buckets |
| EKS Protection | Kubernetes audit logs |
| **Runtime Monitoring** | an agent on EC2, EKS nodes and ECS on Fargate that sees processes, files and connections (the operating system level) |
| Malware Protection | scans of EBS volumes (for EC2 and containers), of new S3 objects and of AWS Backup recovery points |
| RDS Protection | anomalous logins to Aurora and RDS |
| Lambda Protection | network activity of functions |

**Extended Threat Detection** is on in every account with GuardDuty and costs nothing extra. It correlates weak signals and findings over time into one **attack sequence** finding, for example a credential theft followed by privilege escalation and an S3 data pull. All attack sequence findings are Critical.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="GuardDuty reads CloudTrail events, VPC flow logs, DNS query logs and optional protection plan data, and produces findings in the console, which are also sent to EventBridge, to Security Hub and optionally exported to an S3 bucket.">
    <defs><marker id="a2006-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="210" height="44" rx="8" /><text x="105" y="22">CloudTrail events</text></g>
    <g class="node node--muted"><rect x="0" y="56" width="210" height="44" rx="8" /><text x="105" y="78">VPC flow logs</text></g>
    <g class="node node--muted"><rect x="0" y="112" width="210" height="44" rx="8" /><text x="105" y="134">DNS query logs</text></g>
    <g class="node node--muted"><rect x="0" y="168" width="210" height="44" rx="8" /><text x="105" y="190">protection plans</text></g>
    <g class="node node--call"><rect x="290" y="48" width="170" height="116" rx="8" /><text x="375" y="96">GuardDuty</text><text x="375" y="124">per Region</text></g>
    <g class="node node--proc"><rect x="540" y="0" width="204" height="44" rx="8" /><text x="642" y="22">console, 90 days</text></g>
    <g class="node node--ok"><rect x="540" y="56" width="204" height="44" rx="8" /><text x="642" y="78">EventBridge</text></g>
    <g class="node node--ok"><rect x="540" y="112" width="204" height="44" rx="8" /><text x="642" y="134">Security Hub</text></g>
    <g class="node node--ok"><rect x="540" y="168" width="204" height="44" rx="8" /><text x="642" y="190">S3 export</text></g>
    <path class="edge" d="M210 22L290 80" marker-end="url(#a2006-arrow)" />
    <path class="edge" d="M210 78L290 100" marker-end="url(#a2006-arrow)" />
    <path class="edge" d="M210 134L290 118" marker-end="url(#a2006-arrow)" />
    <path class="edge" d="M210 190L290 140" marker-end="url(#a2006-arrow)" />
    <path class="edge" d="M460 80L540 22" marker-end="url(#a2006-arrow)" />
    <path class="edge" d="M460 100L540 78" marker-end="url(#a2006-arrow)" />
    <path class="edge" d="M460 118L540 134" marker-end="url(#a2006-arrow)" />
    <path class="edge" d="M460 140L540 190" marker-end="url(#a2006-arrow)" />
  </svg>
  <figcaption>Data goes in untouched; findings come out to people (console) and to automation (the green boxes)</figcaption>
</figure>

## Turn it on, everywhere

```
aws guardduty create-detector --enable \
  --finding-publishing-frequency FIFTEEN_MINUTES \
  --features Name=S3_DATA_EVENTS,Status=ENABLED Name=EBS_MALWARE_PROTECTION,Status=ENABLED
aws guardduty list-detectors
```

A new Region of a new account starts with a **30-day free trial** and a usage estimate, then bills by the volume of data analyzed (the shape of the cost; check the pricing page for numbers). Three rules make it useful:

- **Enable it in every Region you can, even those you do not use.** Attackers like quiet Regions.
- **Use AWS Organizations.** Register a delegated administrator (the Organizations section shows how; GuardDuty allows one per organization) and turn on auto-enable for new accounts. The administrator sees all findings and is the only one who can create suppression rules.
- **Check coverage of the agent-based parts.** Runtime Monitoring reports which instances, nodes and tasks run the agent; an instance without it silently gives no runtime findings.

## Reading a finding type

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>UnauthorizedAccess</code><small>threat purpose</small></span>
    <span class="part part--2"><code>:EC2</code><small>resource affected</small></span>
    <span class="part part--3"><code>/SSHBruteForce</code><small>threat family</small></span>
  </div>
  <figcaption>The full form is <code>ThreatPurpose:Resource/Family.Mechanism!Artifact</code>; the last two parts are optional</figcaption>
</figure>

The **purpose** says what the attacker is doing (`Recon`, `Backdoor`, `CryptoCurrency`, `Exfiltration`, `Impact`, `UnauthorizedAccess`, `Behavior` for deviations from your baseline). The **mechanism** says how it was spotted (`.Reputation` for a reputation score, `.Custom` for one of your own threat lists). The **artifact** names the thing involved, as in `CryptoCurrency:EC2/BitcoinTool.B!DNS`, where the DNS name was the clue.

**Severity** is a number from 1.0 to 10.0 with four bands:

| Band | Range | What to do |
|---|---|---|
| Critical | 9.0 to 10.0 | an attack sequence may be in progress; triage before anything else |
| High | 7.0 to 8.9 | a resource is compromised and in active use; remediate now |
| Medium | 4.0 to 6.9 | suspicious but not clearly exploited; investigate during the day |
| Low | 1.0 to 3.9 | attempts that did not succeed; check the pattern |

The same finding type can carry different severities depending on the context. **Resource role** matters: `Target` means your resource was attacked, `Actor` (instances only) means your resource attacked someone else, which is usually worse.

## The workflow

### 1. Findings in

Make sure a human or a system hears about the serious ones. GuardDuty publishes every finding to **EventBridge**: new findings in near real time, and repeat occurrences of a finding batched into one event per 6 hours by default (the administrator can change that to 15 minutes or 1 hour). A rule that matches severity 7 and up and sends it to an SNS topic (email, chat, or a ticket queue) is the minimum:

```json
{
  "source": ["aws.guardduty"],
  "detail-type": ["GuardDuty Finding"],
  "detail": { "severity": [{ "numeric": [">=", 7] }] }
}
```

```
aws events put-rule --name guardduty-high \
  --event-pattern file://guardduty-high.json
aws events put-targets --rule guardduty-high \
  --targets Id=1,Arn=arn:aws:sns:eu-central-1:123456789012:security-alerts
```

The SNS topic's access policy must allow `events.amazonaws.com` to publish. For history, remember that GuardDuty keeps findings for **90 days** only: configure the **export to S3** (the bucket policy and a KMS key policy must allow GuardDuty, which is a good exercise in the Key access module), or send the events to your SIEM. Findings that a suppression rule archived are not sent to EventBridge, Security Hub or the S3 export.

To test the whole chain without an attacker, generate sample findings (they carry a `[SAMPLE]` prefix) and watch them arrive:

```
aws guardduty create-sample-findings \
  --detector-id 12abc34d567e8fa901bc2d34e56789f0 \
  --finding-types Recon:EC2/PortProbeUnprotectedPort UnauthorizedAccess:EC2/SSHBruteForce
```

### 2. Triage

Open the finding and read these fields before touching anything:

| Field | Answers |
|---|---|
| Resource and its role | what is affected, and is it victim (`Target`) or source (`Actor`) |
| Action and API | what happened: the API call, the network connection, the DNS name |
| Actor and remote IP, geolocation | who, from where |
| Count, first and last seen | one event or a campaign; the count rises as repeats aggregate into the same finding id |
| Instance, tags, image, account | who owns it and what it is for |

The question is always the same: **was this expected?** Ask the owner (a scan by your own team, a developer on a hotel network, a service that really mines or probes). Then pivot to CloudTrail and flow logs for the hours around the event, as the audit section describes. The finding is a lead, not a verdict.

### 3. Fix

| Finding concerns | First actions |
|---|---|
| An **EC2 instance** (backdoor, crypto, port probe that hit a real hole, malware) | **Isolate** it: create a security group with no inbound rules and only the outbound you need, and make it the *only* group on the instance. Existing connections stay until they end, so also block the remote address with a network ACL. Scan for malware, find how it got in, then **terminate and replace** from a clean image if you cannot be sure |
| **IAM credentials** (finding resource type `AccessKey`) | Identify the entity from the key prefix: `AKIA` is a long-term user key, `ASIA` a temporary session. Deactivate the user key (`aws iam update-access-key --status Inactive`), or revoke the role's sessions (see [temporary credentials]({{ site.baseurl }}{% link _aws/04-01-temporary-credentials.md %})); review the entity's permissions and its CloudTrail history; rotate every secret it could read |
| An **S3 bucket or object** | review the bucket policy, Block Public Access and the access in CloudTrail data events; quarantine infected objects |
| A **container or EKS** finding | the [incident response]({{ site.baseurl }}{% link _ctr/06-05-incident-response.md %}) lesson of the container course: cut off, keep evidence, redeploy |

Fixing the symptom is not enough. An SSH brute-force finding means port 22 is open to the world: close the hole (a security group rule, or use Session Manager instead of SSH, as the Systems Manager section describes) so the finding cannot recur. Keep one runbook per common finding type with the first three commands in it.

> **Note:** If a Critical or High IAM finding looks real, assume the attacker has already created persistence (new users, keys, roles, Lambda functions, EC2 instances in other Regions). Cleaning up one key is not enough; sweep CloudTrail for what that principal did.

### 4. Suppress what is expected

A **suppression rule** is a saved filter with an action: new findings that match are **archived** automatically. Use it for legitimate behavior that will fire again: a bastion host that is meant to be port-probed, a vulnerability scanner, a research instance that mines coins.

```
aws guardduty create-filter \
  --detector-id 12abc34d567e8fa901bc2d34e56789f0 \
  --name bastion-port-probes \
  --action ARCHIVE \
  --rank 1 \
  --finding-criteria '{"Criterion": {"type": {"Equals": ["Recon:EC2/PortProbeUnprotectedPort"]}, "resource.instanceDetails.tags.value": {"Equals": ["bastion"]}}}'
```

Rules for rules:

- Scope each rule to **one finding type plus one thing** (an instance id or tag). A rule on the finding type alone turns off a detection for the whole Region.
- Suppressed findings are still stored, marked archived, for 90 days, so you can audit them: `list-findings` with `service.archived` equal to `true`.
- Extended Threat Detection ignores findings that a suppression rule archived. Wide rules, such as "all EKS findings", can blind attack-sequence detection.
- Suppression hides; it does not fix. Review the rules every quarter and delete the stale ones.
- **Trusted lists** are the blunt tool for the same job: one trusted entity list (or IP list) per account and Region stops findings for those addresses and domains. **Threat lists** do the opposite and make GuardDuty raise `.Custom` findings for your own indicators.

### 5. Track

GuardDuty has two states for a finding: current and archived. Archive a finding after you fixed it (`archive-findings`), so the current list always means open work. Anything else, such as owners, due dates and "waiting for the app team", belongs in a ticket; Security Hub (next module) and the ticketing integrations give you statuses and notes. A useful weekly review looks at:

- Critical and High findings still unarchived,
- finding types that fire often: each is either a hole to close or a suppression to write,
- Regions or accounts with no GuardDuty, and instances without the runtime agent.

```
aws guardduty list-findings \
  --detector-id 12abc34d567e8fa901bc2d34e56789f0 \
  --finding-criteria '{"Criterion": {"severity": {"GreaterThanOrEqual": 7}, "service.archived": {"Equals": ["false"]}}}'
aws guardduty archive-findings \
  --detector-id 12abc34d567e8fa901bc2d34e56789f0 \
  --finding-ids 0123456789abcdef0123456789abcdef
```

Detection also has a limit you should say out loud to the team: GuardDuty sees what the data sources show. It does not read your application logs and it does not find vulnerabilities; for that you need the next two modules. The general idea that alarms are only as good as the signal-to-noise ratio is in [intrusion detection]({{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}) in the Security Engineering course.

> **Key idea:** Turn GuardDuty on in every Region and account, route severity 7 and up to a human through EventBridge, answer "was this expected?" first, isolate and replace what is compromised, and suppress only narrow, understood patterns.
