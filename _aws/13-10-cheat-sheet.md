---
title: "Cheat sheet"
order: 10
level: s3
summary: "One card per S3 module: buckets, classes, versioning, lifecycle, access, encryption, sharing, replication and events."
topics: ["cheat sheet"]
---

## S3 on one page

<div class="cheat">
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-01-buckets.md %}">Buckets &amp; keys</a></h3>
<dl>
<dt>Namespace</dt><dd>Global names, or account regional names ending in <code>-an</code>.</dd>
<dt>Keys</dt><dd>Flat. A prefix is only part of the name.</dd>
<dt>Consistency</dt><dd>Strong for reads, lists and overwrites.</dd>
<dt>Conditional write</dt><dd><code>If-None-Match</code> stops overwrites.</dd>
<dt>Big uploads</dt><dd>Multipart. Add a rule to abort the leftovers.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-02-storage-classes.md %}">Storage classes</a></h3>
<dl>
<dt>Hot data</dt><dd>Standard.</dd>
<dt>Unknown pattern</dt><dd>Intelligent-Tiering.</dd>
<dt>Rare access</dt><dd>Standard-IA or One Zone-IA.</dd>
<dt>Archive</dt><dd>Glacier classes. Objects need <code>restore-object</code>.</dd>
<dt>Watch</dt><dd>Minimum duration, minimum size, retrieval fees.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-03-versioning.md %}">Versioning</a></h3>
<dl>
<dt>States</dt><dd>Unversioned, enabled, suspended.</dd>
<dt>Delete</dt><dd>Adds a delete marker. Old versions stay.</dd>
<dt>Restore</dt><dd>Remove the marker, or copy an old version.</dd>
<dt>Permanent delete</dt><dd>Needs the <code>DeleteObjectVersion</code> action.</dd>
<dt>Object Lock</dt><dd>Governance, Compliance and legal hold.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-04-lifecycle.md %}">Lifecycle rules</a></h3>
<dl>
<dt>Actions</dt><dd>Transition, expire, expire noncurrent, abort multipart.</dd>
<dt>Filter</dt><dd>Prefix, tags and object size.</dd>
<dt>Timing</dt><dd>Days round up to midnight UTC. Actions run later.</dd>
<dt>Set</dt><dd><code>put-bucket-lifecycle-configuration</code>.</dd>
<dt>Trap</dt><dd>A new file replaces the whole rule set.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-05-access-control.md %}">Access control</a></h3>
<dl>
<dt>Evaluation</dt><dd>IAM and bucket policy, then any explicit deny wins.</dd>
<dt>ARNs</dt><dd>Bucket for list, <code>bucket/*</code> for objects.</dd>
<dt>Public</dt><dd>Block Public Access at account and bucket level.</dd>
<dt>Ownership</dt><dd><code>BucketOwnerEnforced</code> turns ACLs off.</dd>
<dt>Many teams</dt><dd>Access points or Access Grants.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-06-encryption.md %}">Encryption</a></h3>
<dl>
<dt>Default</dt><dd>SSE-S3 on every new object.</dd>
<dt>SSE-KMS</dt><dd>Caller needs <code>kms:GenerateDataKey</code> and <code>kms:Decrypt</code>.</dd>
<dt>Cost</dt><dd>Turn on Bucket Keys to cut KMS calls.</dd>
<dt>SSE-C</dt><dd>Blocked by default on buckets since April 2026.</dd>
<dt>Client side</dt><dd>You encrypt before upload.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-07-sharing.md %}">Sharing objects</a></h3>
<dl>
<dt>Presigned GET</dt><dd>Time-limited link, signed locally.</dd>
<dt>Presigned POST</dt><dd>Browser upload with size and type limits.</dd>
<dt>Expiry</dt><dd>Never longer than the signing credentials live.</dd>
<dt>CORS</dt><dd>Needed when a browser page calls the bucket.</dd>
<dt>Websites</dt><dd>Prefer CloudFront with OAC.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-08-replication.md %}">Replication</a></h3>
<dl>
<dt>Kinds</dt><dd>Cross-Region and same-Region.</dd>
<dt>Needs</dt><dd>Versioning on both sides and an IAM role.</dd>
<dt>Scope</dt><dd>New objects only. Use Batch Replication for old ones.</dd>
<dt>Check</dt><dd><code>head-object --query ReplicationStatus</code>.</dd>
<dt>Speed</dt><dd>Replication Time Control targets 15 minutes.</dd>
</dl>
</section>
<section>
<h3><a href="{{ site.baseurl }}{% link _aws/13-09-events-and-audit.md %}">Events &amp; audit</a></h3>
<dl>
<dt>Native</dt><dd>To SQS, SNS or Lambda, with prefix and suffix filters.</dd>
<dt>EventBridge</dt><dd>Many rules and targets.</dd>
<dt>Delivery</dt><dd>At least once. Make the consumer idempotent.</dd>
<dt>Keys</dt><dd>URL-encoded in the event.</dd>
<dt>Audit</dt><dd>CloudTrail data events, access logs, Inventory.</dd>
</dl>
</section>
</div>
