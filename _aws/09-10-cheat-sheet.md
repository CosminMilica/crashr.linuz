---
title: "Cheat sheet"
order: 10
level: ec2
summary: "Section 9 on one page: instance types, burstable credits, AMIs, launching, user data, IMDSv2, lifecycle, purchase options and Spot."
topics: ["cheat sheet"]
---

## EC2 on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-01-instance-types.md %}">Instance types</a></h3>
    <dl>
      <dt>name</dt><dd><code>m7g.xlarge</code>: series, generation, options, size</dd>
      <dt>series</dt><dd><code>m</code> balanced, <code>c</code> CPU, <code>r</code> memory, <code>t</code> burst, <code>i</code> local disk</dd>
      <dt>options</dt><dd><code>g</code> Graviton, <code>a</code> AMD, <code>i</code> Intel, <code>d</code> local disk, <code>n</code> network</dd>
      <dt>arm64</dt><dd>needs an arm64 AMI and <code>linux/arm64</code> images</dd>
      <dt>quota</dt><dd>counted in vCPUs per family group, not instances</dd>
      <dt>find</dt><dd><code>aws ec2 describe-instance-types --filters ...</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-02-burstable-cpu.md %}">Burstable CPU</a></h3>
    <dl>
      <dt>credit</dt><dd>1 vCPU at 100% for 1 minute</dd>
      <dt>earn</dt><dd>baseline % x vCPUs x 60 per hour</dd>
      <dt>ceiling</dt><dd>24 hours of earnings; kept 7 days after a stop</dd>
      <dt>Unlimited</dt><dd>default for t3, t3a, t4g, t8i, t9g; extra bill above baseline</dd>
      <dt>Standard</dt><dd>throttles at zero; use for Spot</dd>
      <dt>watch</dt><dd><code>CPUCreditBalance</code>, <code>CPUSurplusCreditsCharged</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-03-amis.md %}">AMIs</a></h3>
    <dl>
      <dt>scope</dt><dd>one Region, one CPU architecture</dd>
      <dt>latest</dt><dd><code>resolve:ssm:/aws/service/ami-amazon-linux-latest/...</code></dd>
      <dt>bake</dt><dd><code>aws ec2 create-image --instance-id i-... --name ...</code></dd>
      <dt>copy</dt><dd><code>copy-image --source-region ... --source-image-id ...</code></dd>
      <dt>retire</dt><dd>deprecate, then <code>deregister-image --delete-associated-snapshots</code></dd>
      <dt>guard</dt><dd>Allowed AMIs, deregistration protection</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-04-launching.md %}">Launching</a></h3>
    <dl>
      <dt>always set</dt><dd>subnet, security group, profile, root volume, tags</dd>
      <dt>idempotent</dt><dd><code>--client-token</code></dd>
      <dt>wait</dt><dd><code>aws ec2 wait instance-running</code>, then status checks</dd>
      <dt>shell</dt><dd>Session Manager: no port 22, no key pair</dd>
      <dt>errors</dt><dd><code>InstanceLimitExceeded</code> quota; <code>InsufficientInstanceCapacity</code> try another type or zone</dd>
      <dt>placement</dt><dd>cluster, partition (7 per zone), spread (7 per zone)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-05-user-data.md %}">User data</a></h3>
    <dl>
      <dt>limit</dt><dd>16 KB before base64</dd>
      <dt>formats</dt><dd><code>#!</code> script or <code>#cloud-config</code></dd>
      <dt>runs</dt><dd>once, at first boot, as root</dd>
      <dt>log</dt><dd><code>/var/log/cloud-init-output.log</code></dd>
      <dt>never</dt><dd>secrets: any process on the host can read it</dd>
      <dt>rule</dt><dd>heavy parts in the AMI, short bootstrap in user data</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-06-metadata-service.md %}">Metadata service</a></h3>
    <dl>
      <dt>v2 flow</dt><dd><code>PUT /latest/api/token</code>, then <code>GET</code> with the token header</dd>
      <dt>token TTL</dt><dd>1 second to 6 hours</dd>
      <dt>settings</dt><dd><code>HttpTokens=required</code>, hop limit 1 (2 for containers)</dd>
      <dt>order</dt><dd>launch, then account default, then AMI</dd>
      <dt>enforce</dt><dd><code>modify-instance-metadata-defaults --http-tokens-enforced enabled</code></dd>
      <dt>measure</dt><dd><code>MetadataNoToken</code>, <code>ImdsV1Enabled</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-07-lifecycle.md %}">Lifecycle</a></h3>
    <dl>
      <dt>billed</dt><dd><code>running</code> (60 s minimum); hibernating <code>stopping</code></dd>
      <dt>stop</dt><dd>new host, instance store erased, new public IP</dd>
      <dt>hibernate</dt><dd>enable at launch; encrypted EBS root; 60 days max</dd>
      <dt>protect</dt><dd><code>--disable-api-termination</code>, <code>--disable-api-stop</code></dd>
      <dt>root volume</dt><dd>deleted on termination by default</dd>
      <dt>retirement</dt><dd>EBS: stopped, start to move; instance store: terminated</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-08-buying-options.md %}">Buying options</a></h3>
    <dl>
      <dt>On-Demand</dt><dd>per second, no commitment</dd>
      <dt>Savings Plan</dt><dd>USD per hour, 1 or 3 years; Compute is the flexible one</dd>
      <dt>RI</dt><dd>regional: no capacity; zonal: capacity; Standard or Convertible</dd>
      <dt>Capacity Reservation</dt><dd>On-Demand rate, used or not; no discount</dd>
      <dt>size a plan</dt><dd>to the steady floor, not the average</dd>
      <dt>recommend</dt><dd><code>aws ce get-savings-plans-purchase-recommendation</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/09-09-spot.md %}">Spot</a></h3>
    <dl>
      <dt>notice</dt><dd>2 minutes; <code>spot/instance-action</code> is 404 until then</dd>
      <dt>early signal</dt><dd>rebalance recommendation</dd>
      <dt>price</dt><dd>no maximum price; never above On-Demand</dd>
      <dt>behavior</dt><dd>terminate (default), stop or hibernate (persistent request)</dd>
      <dt>spread</dt><dd>10 or more types, all zones, <code>price-capacity-optimized</code></dd>
      <dt>run via</dt><dd>Auto Scaling group or EC2 Fleet</dd>
    </dl>
  </section>
</div>
