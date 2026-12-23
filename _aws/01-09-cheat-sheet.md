---
title: "Cheat sheet"
order: 9
level: aws-basics
summary: "Section 1 on one page: places, responsibility, accounts, service names, interfaces, pricing, ARNs and quotas."
topics: ["cheat sheet"]
---

## How AWS works on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-01-cloud-model.md %}">Cloud model</a></h3>
    <dl>
      <dt>variable expense</dt><dd>pay for what runs; an idle resource is waste</dd>
      <dt>capacity</dt><dd>added or removed in minutes, not forecast</dd>
      <dt>deployment models</dt><dd>cloud, on-premises, hybrid (both, connected)</dd>
      <dt>the shop</dt><dd>API on containers, PostgreSQL, S3 images, order queue, in <code>eu-central-1</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-02-regions-and-zones.md %}">Regions &amp; zones</a></h3>
    <dl>
      <dt>Region</dt><dd>isolated area, code like <code>eu-central-1</code>; nothing copies itself across</dd>
      <dt>AZ</dt><dd>3 or more per Region; spread zonal resources over 2 or more</dd>
      <dt>AZ ID</dt><dd><code>euc1-az1</code> style, same place in every account; the letter may not be</dd>
      <dt>opt-in Regions</dt><dd>launched after 20 March 2019: enable them first</dd>
      <dt>scope</dt><dd>global (IAM, Route 53, CloudFront), regional (VPC, SQS), zonal (subnet, instance, EBS)</dd>
      <dt>endpoint</dt><dd><code>service.region.amazonaws.com</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-03-responsibility.md %}">Responsibility</a></h3>
    <dl>
      <dt>of the cloud</dt><dd>AWS: hardware, facilities, hypervisor</dd>
      <dt>in the cloud</dt><dd>you: data, IAM, network rules, config</dd>
      <dt>EC2</dt><dd>you patch the guest OS and run the software</dd>
      <dt>RDS</dt><dd>shared: AWS ships patches, you pick the window</dd>
      <dt>S3, DynamoDB</dt><dd>AWS patches; you own data and access</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-04-accounts.md %}">Accounts</a></h3>
    <dl>
      <dt>account</dt><dd>resource container, security wall, billing unit; 12-digit ID</dd>
      <dt>root user</dt><dd>email plus password; full power; rare tasks only</dd>
      <dt>root rules</dt><dd>strong password, MFA, no access keys, group email</dd>
      <dt>daily work</dt><dd>Identity Center users or assumed roles, temporary credentials</dd>
      <dt><code>aws sts get-caller-identity</code></dt><dd>which account and identity am I using</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-05-service-map.md %}">Service map</a></h3>
    <dl>
      <dt>containers</dt><dd>ECS on Fargate by default; EKS if you need Kubernetes</dd>
      <dt>events, cron</dt><dd>Lambda and EventBridge</dd>
      <dt>data</dt><dd>S3 files, EBS disk, EFS share, RDS SQL, DynamoDB keys, ElastiCache cache</dd>
      <dt>names</dt><dd>marketing name, CLI name (<code>elbv2</code>), ARN service</dd>
      <dt>policy lookup</dt><dd>Service Authorization Reference</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-06-interfaces.md %}">Interfaces</a></h3>
    <dl>
      <dt>console</dt><dd>look and learn; CloudShell is a ready shell</dd>
      <dt><code>aws svc op</code></dt><dd>CLI shape: <code>aws ec2 describe-instances</code></dd>
      <dt><code>aws svc wait ...</code></dt><dd>block until a state is reached</dd>
      <dt>SDK</dt><dd>boto3 in Python; same names as the API</dd>
      <dt>IaC</dt><dd>CloudFormation, CDK, Terraform for anything permanent</dd>
      <dt>drift</dt><dd>console edits that code does not know about</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-07-pricing.md %}">Pricing</a></h3>
    <dl>
      <dt>drivers</dt><dd>compute time, storage GB, data transfer out</dd>
      <dt>data in</dt><dd>mostly free; out is tiered and summed across services</dd>
      <dt>models</dt><dd>On-Demand, Savings Plans, Reservations, Spot</dd>
      <dt>free plan</dt><dd>6 months or credits used, then the account closes</dd>
      <dt>estimate</dt><dd>Pricing Calculator; read the Bills page monthly</dd>
      <dt><code>aws freetier get-free-tier-usage</code></dt><dd>free usage so far</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/01-08-arns-and-quotas.md %}">ARNs &amp; quotas</a></h3>
    <dl>
      <dt>ARN</dt><dd><code>arn:partition:service:region:account:resource</code></dd>
      <dt>no region or account</dt><dd>S3 has neither; IAM has no Region</dd>
      <dt>wildcards</dt><dd><code>*</code> and <code>?</code> in the resource part only</dd>
      <dt><code>list-service-quotas</code></dt><dd>see quotas and codes for a service</dd>
      <dt><code>request-service-quota-increase</code></dt><dd>ask for more; ask early</dd>
      <dt>Automatic Management</dt><dd>warns at 80% and 95%</dd>
    </dl>
  </section>
</div>
