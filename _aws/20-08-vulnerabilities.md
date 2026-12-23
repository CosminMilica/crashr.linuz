---
title: "Vulnerabilities"
order: 8
level: security-services
summary: "Amazon Inspector as a vulnerability workflow: what it scans (EC2, ECR, Lambda), how to read severity and exploitability, fixing by patching or rebuilding, suppressing with care, and gating a pipeline."
topics: ["Inspector", "CVE", "suppression rules", "CI gate"]
takeaways:
  - "Inspector scans EC2 instances, ECR images and Lambda functions for known software vulnerabilities and finds them continuously, not on a schedule you run."
  - "A package finding has a CVE, an Inspector score adjusted to your environment, and a fix version; read the score and exploit data, not CVSS alone."
  - "The fix is a new package on a patched instance, or a rebuilt image redeployed; deleting the finding does nothing."
  - "A suppression rule only hides findings; a finding closes by itself when the vulnerable package is gone."
  - "Put the same scan in CI with an SBOM and a severity threshold so a vulnerable image never reaches the registry."
---

## What Inspector scans

**Amazon Inspector** looks for **known** weaknesses: a package version with a published CVE, code with a known bad pattern, a network path that is open. It is not an attack detector (that is GuardDuty) and not a configuration auditor (that is Security Hub). It answers one question: "which of my things run software with known holes?"

You activate it per account and Region, and it starts scanning what it finds. You do not schedule scans. It reacts to changes: a new instance, an image pushed, a function updated, and a new CVE in its database that matches something you already run.

| Target | How it scans | Needs |
|---|---|---|
| **EC2 instance** | agent-based: reads the package inventory with the SSM agent. Agentless: reads copies of the volumes from snapshots. The hybrid mode (default) uses the agent where it exists and snapshots elsewhere | managed instances for the agent mode (see the Session Manager lesson); an endpoint path for SSM and S3 if the instance is private |
| **ECR image** | scans each image in the registry on push, and continuously when new CVEs appear | enhanced scanning turned on in the registry |
| **Lambda function** | standard scanning checks the dependencies of the function and its layers; optional code scanning checks your own code | functions invoked or updated recently are scanned; functions encrypted with a customer managed key are not |

It also finds **network reachability** problems on EC2: ports that are open to the internet through your security groups, route tables and gateways. That check runs about every 12 hours.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="Inspector scans EC2 instances, ECR images and Lambda functions. Findings go to the Inspector console, to EventBridge and to Security Hub. You fix them by patching an instance or rebuilding and redeploying an image or function, and findings close by themselves.">
    <defs><marker id="a2008-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="190" height="44" rx="8" /><text x="95" y="22">EC2 instances</text></g>
    <g class="node node--muted"><rect x="0" y="84" width="190" height="44" rx="8" /><text x="95" y="106">ECR images</text></g>
    <g class="node node--muted"><rect x="0" y="168" width="190" height="44" rx="8" /><text x="95" y="190">Lambda functions</text></g>
    <g class="node node--call"><rect x="275" y="48" width="190" height="116" rx="8" /><text x="370" y="96">Inspector</text><text x="370" y="124">findings</text></g>
    <g class="node node--ok"><rect x="550" y="0" width="194" height="44" rx="8" /><text x="647" y="22">Security Hub</text></g>
    <g class="node node--ok"><rect x="550" y="84" width="194" height="44" rx="8" /><text x="647" y="106">EventBridge</text></g>
    <g class="node node--proc"><rect x="550" y="168" width="194" height="44" rx="8" /><text x="647" y="190">patch or rebuild</text></g>
    <path class="edge" d="M190 22L275 80" marker-end="url(#a2008-arrow)" />
    <path class="edge" d="M190 106L275 106" marker-end="url(#a2008-arrow)" />
    <path class="edge" d="M190 190L275 134" marker-end="url(#a2008-arrow)" />
    <path class="edge" d="M465 80L550 22" marker-end="url(#a2008-arrow)" />
    <path class="edge" d="M465 106H550" marker-end="url(#a2008-arrow)" />
    <path class="edge" d="M465 132L550 190" marker-end="url(#a2008-arrow)" />
  </svg>
  <figcaption>Inspector watches the three targets by itself; people act through the patch and rebuild path</figcaption>
</figure>

## Turn it on and check coverage

```
aws inspector2 enable --resource-types EC2 ECR LAMBDA
aws inspector2 list-coverage \
  --filter-criteria '{"scanStatusCode": [{"comparison": "EQUALS", "value": "INACTIVE"}]}'
```

The second command is the one to run weekly. **Coverage** lists every resource and whether it is scanned. An instance with no SSM agent, a repository that was never switched to enhanced scanning, or a function with a customer managed key shows as inactive: a blind spot, not a clean bill of health. With Organizations, make Inspector's delegated administrator the same account as in the Security Hub module and turn on auto-activate for new accounts.

The registry has two scanning modes, as the [image hygiene]({{ site.baseurl }}{% link _aws/11-02-image-hygiene.md %}) lesson explained: basic (a fixed database, on push or manual) and enhanced (Inspector, continuous). A **continuous** scan re-checks images already in the registry, so an image that was clean last month can have a finding today. Images that are no longer pulled or pushed for a set time drop out of continuous scanning, so an old image you forgot is not an old image you are safe with: delete what you do not run.

## Reading a finding

Open one **package vulnerability** finding and you see:

| Field | Why it matters |
|---|---|
| Vulnerability ID | the CVE (or a vendor ID) |
| Package, installed version, **fixed in version** | what to upgrade and to what; if there is no fixed version, the vendor has not shipped one yet |
| Severity | informational, low, medium, high, critical; "untriaged" when the source has no rating yet |
| **Inspector score** | the base CVSS score, adjusted for your environment: for example, lower if the instance has no path from the internet |
| Exploit data | whether an exploit exists and how likely exploitation is (an EPSS score), so you can rank two highs |
| Resource and its tags | which instance, image or function, and who owns it |
| Exploitability, runtime reachability | for some findings, whether the vulnerable code was actually loaded (reachable) or not. It informs priority and does not change severity |

How to rank: network-reachable and exploit available and high severity comes first; critical on an isolated batch host comes second. Do not chase every medium. The wider process (inventory, rank, fix, verify) is in the [vulnerability cycle]({{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %}) lesson.

```
aws inspector2 list-findings \
  --filter-criteria '{"findingStatus": [{"comparison": "EQUALS", "value": "ACTIVE"}], "severity": [{"comparison": "EQUALS", "value": "CRITICAL"}], "resourceType": [{"comparison": "EQUALS", "value": "AWS_ECR_CONTAINER_IMAGE"}]}' \
  --query 'findings[].{id:title,pkg:packageVulnerabilityDetails.vulnerablePackages[0].name,fix:packageVulnerabilityDetails.vulnerablePackages[0].fixedInVersion}'
```

## Fix: change what runs

| Target | The fix | The proof |
|---|---|---|
| EC2 | patch the instance, or better, rebuild from a patched image (the [patching]({{ site.baseurl }}{% link _aws/10-09-patching.md %}) lesson) | the finding closes at the next scan |
| ECR image | update the base image or the package in the Dockerfile, build, push, redeploy. See also [scanning and patching]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %}) in the container course | a new image digest has no finding; the old one still has |
| Lambda | update the dependency, deploy a new version | the next scan of the new version |
| Open port | change the security group, route or gateway that exposes it | the network finding closes |

Notice the middle row: findings belong to an image digest, and a running pod or task keeps using the old image until you redeploy. A "fixed" repository with a vulnerable service still running is a very common blind spot. The finding for the old digest closes only after the image is replaced or deleted.

A finding closes **automatically** when the vulnerable package or the resource is gone. Never close findings by hand to make a dashboard look good.

## Suppress, carefully

A **suppression rule** is a filter with the action `SUPPRESS`. Matching findings are not deleted. They become suppressed, hidden from the default views and from the findings sent on. Use one for a vulnerability that does not apply to you: a package that is present but not loaded, a CVE in a build-only image, a case you accepted with a reason.

```
aws inspector2 create-filter --name accepted-build-image-cve \
  --action SUPPRESS \
  --description "build image only, no network, accepted by secops" \
  --filter-criteria '{"vulnerabilityId": [{"comparison": "EQUALS", "value": "CVE-2025-0001"}], "ecrImageRepositoryName": [{"comparison": "EQUALS", "value": "ci-tools"}]}'
```

Scope it to one CVE and one repository, and write the reason in the description. The rule can take a while to take effect (up to a day), and only the administrator account (or a standalone account) can create it. The CVE above is a placeholder.

## Track with events and tickets

Inspector sends events with the source `aws.inspector2` and detail type `Inspector2 Finding`, so the pattern from the GuardDuty module works here too: match `severity` of `CRITICAL` or `HIGH` and `status` of `ACTIVE`, and send them to an SNS topic or to the ticket tool of the owning team. Findings also flow to Security Hub, where the owner can set a workflow status and a note.

A weekly look should answer three questions:

- How many **critical** and **high** findings have a fix available and are older than your target (for example 7 and 30 days)?
- Which repositories or instances produce the most, and why (an old base image)?
- Where is coverage inactive?

## Gate the pipeline

The cheapest fix is a vulnerable image that never ships. Inspector can scan in CI without pushing anything to the registry: a tool generates an **SBOM** (software bill of materials: the list of every package) of the build artifact, and the Inspector scan API returns the vulnerabilities in that list. You set a threshold, and the build fails above it.

For Jenkins there is an Inspector plugin that wraps the SBOM generator and the scan, and authenticates with an IAM role it assumes (prefer an OIDC based credential so no access key is stored, as in the [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) lesson of the CI/CD course):

```
pipeline {
  agent any
  stages {
    stage('Scan image') {
      steps {
        step([$class: 'com.amazon.inspector.jenkins.amazoninspectorbuildstep.AmazonInspectorBuilder',
          sbomgenSelection: 'automatic',
          archivePath: 'shop-api:latest',
          awsRegion: 'eu-central-1',
          iamRole: 'arn:aws:iam::123456789012:role/inspector-ci',
          credentialId: 'aws-oidc',
          isSeverityThresholdEnabled: true,
          countCritical: 0,
          countHigh: 5,
          countMedium: 20,
          countLow: 100])
      }
    }
  }
}
```

The threshold says "fail if there is more than this many". Start with critical 0 and set the others from today's numbers, then lower them every month. The job writes an HTML report; Jenkins blocks it with its content security policy by default, so serve reports from a resource root URL instead of weakening the policy for the whole server. Plugins also exist for GitHub Actions and TeamCity, and any other system can call the SBOM generator and the Scan API itself. The plugin runs on Linux build agents only.

> **Warning:** A gate with thresholds that nobody can meet gets bypassed. Gate on what you can fix this week (critical with a fix available), and report the rest.

> **Key idea:** Inspector tells you which running things contain known vulnerabilities; rank by reachability and exploit data, fix by patching or rebuilding and redeploying, suppress only a specific CVE with a reason, and run the same scan in CI so the finding never ships.
