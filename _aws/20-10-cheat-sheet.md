---
title: "Cheat sheet"
order: 10
level: security-services
summary: "One card per module: KMS, key access, key lifecycle, secrets, rotation, GuardDuty, Security Hub, Inspector and WAF."
topics: ["cheat sheet"]
---

## Security services on one page

<div class="cheat">
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-01-kms-keys.md %}">KMS keys</a></h3>
<dl>
<dt>Key kinds</dt><dd>Customer managed, AWS managed, AWS owned.</dd>
<dt>Types</dt><dd>Symmetric by default; asymmetric and HMAC for special jobs.</dd>
<dt>Names</dt><dd>Use an alias in code, not the key ID.</dd>
<dt>Encrypt limit</dt><dd>Direct <code>Encrypt</code> takes up to 4,096 bytes.</dd>
<dt>Scope</dt><dd>A key lives in one Region.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-02-key-access.md %}">Key access</a></h3>
<dl>
<dt>Key policy</dt><dd>The only policy that is always required.</dd>
<dt>Root statement</dt><dd>Lets IAM policies grant access.</dd>
<dt>Grants</dt><dd>Temporary, narrow, for services.</dd>
<dt>Conditions</dt><dd><code>kms:ViaService</code>, <code>kms:CallerAccount</code>, <code>kms:EncryptionContext</code>.</dd>
<dt>Cross-account</dt><dd>Needs the key policy and the caller's IAM policy.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-03-key-lifecycle.md %}">Key lifecycle</a></h3>
<dl>
<dt>Envelope</dt><dd><code>generate-data-key</code>, encrypt locally, store the sealed key.</dd>
<dt>Context</dt><dd>Bind data to its purpose with an encryption context.</dd>
<dt>Rotation</dt><dd>Automatic rotation keeps old key material for decrypt.</dd>
<dt>Disable</dt><dd>First step before deleting; reversible.</dd>
<dt>Delete</dt><dd>Wait 7 to 30 days; cancel leaves it Disabled.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-04-secrets.md %}">Secrets</a></h3>
<dl>
<dt>Value</dt><dd>JSON up to 64 KB, versions with staging labels.</dd>
<dt>Labels</dt><dd>AWSCURRENT, AWSPREVIOUS, AWSPENDING.</dd>
<dt>Policy</dt><dd>Name ends with six random characters, so use <code>name-*</code>.</dd>
<dt>Delete</dt><dd>Recovery window of 7 to 30 days.</dd>
<dt>Choice</dt><dd>Parameter Store for config, Secrets Manager for rotated secrets.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-05-rotation.md %}">Rotation</a></h3>
<dl>
<dt>Forms</dt><dd>Managed rotation, Lambda, managed external secrets.</dd>
<dt>Steps</dt><dd>create, set, test, finish.</dd>
<dt>Users</dt><dd>Single user is simple; alternating users avoid downtime.</dd>
<dt>Schedule</dt><dd><code>rate()</code> or <code>cron()</code>, in UTC.</dd>
<dt>Debug</dt><dd>Check the function logs and network path.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-06-threat-findings.md %}">Threat findings</a></h3>
<dl>
<dt>Sources</dt><dd>CloudTrail, flow logs and DNS logs, read by itself.</dd>
<dt>Type</dt><dd><code>Purpose:Resource/Family</code>.</dd>
<dt>Severity</dt><dd>Low, Medium, High from 7.0, Critical from 9.0.</dd>
<dt>Alerts</dt><dd>EventBridge rule on severity to SNS.</dd>
<dt>Suppress</dt><dd>A filter with ARCHIVE; keep it narrow.</dd>
<dt>Retention</dt><dd>Findings live 90 days.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-07-posture.md %}">Posture</a></h3>
<dl>
<dt>Sources</dt><dd>GuardDuty, Inspector, Macie and CSPM controls.</dd>
<dt>CSPM</dt><dd>Controls in standards; needs AWS Config.</dd>
<dt>Start</dt><dd>AWS Foundational Security Best Practices.</dd>
<dt>Status</dt><dd>Compliance is the service's; workflow is yours.</dd>
<dt>Automate</dt><dd>Automation rules, up to 100 per Region.</dd>
<dt>Scale</dt><dd>Delegated admin, home Region, central configuration.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-08-vulnerabilities.md %}">Vulnerabilities</a></h3>
<dl>
<dt>Targets</dt><dd>EC2, ECR images, Lambda functions.</dd>
<dt>Coverage</dt><dd><code>list-coverage</code> shows what is not scanned.</dd>
<dt>Rank</dt><dd>Reachable, exploit known, fix available.</dd>
<dt>Fix</dt><dd>Patch or rebuild and redeploy.</dd>
<dt>Suppress</dt><dd>One CVE, one repository, with a reason.</dd>
<dt>CI</dt><dd>SBOM plus Scan API with a threshold.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/20-09-web-firewall.md %}">Web firewall</a></h3>
<dl>
<dt>Scope</dt><dd>REGIONAL in the resource's Region; CLOUDFRONT in us-east-1.</dd>
<dt>Order</dt><dd>Lowest priority number first; first terminating action wins.</dd>
<dt>Rollout</dt><dd>Count, read logs, tune, then Block.</dd>
<dt>Rate rule</dt><dd>Key by IP or forwarded IP, window 60 to 600 s.</dd>
<dt>Logs</dt><dd>Destination name starts with <code>aws-waf-logs-</code>.</dd>
<dt>Body</dt><dd>Only the first 8 to 64 KB is inspected.</dd>
</dl>
</section>
</div>
