---
title: "Cheat sheet"
order: 10
level: scaling-and-fleet
summary: "Auto Scaling and Systems Manager on one page: launch templates, groups, health checks, scaling policies, rollouts, Session Manager, Run Command, Parameter Store and Patch Manager."
topics: ["cheat sheet"]
---

## Auto Scaling & Systems Manager on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-01-launch-templates.md %}">Launch templates</a></h3>
    <dl>
      <dt>versions</dt><dd>immutable; <code>$Default</code>, <code>$Latest</code> or a number</dd>
      <dt>AMI</dt><dd><code>resolve:ssm:/path</code> in <code>ImageId</code></dd>
      <dt>IMDS</dt><dd><code>HttpTokens: required</code></dd>
      <dt>change</dt><dd><code>create-launch-template-version</code>, then roll out</dd>
      <dt>failed launch</dt><dd><code>describe-scaling-activities</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-02-groups.md %}">Groups</a></h3>
    <dl>
      <dt>size</dt><dd>min, desired, max</dd>
      <dt>placement</dt><dd>subnets in several AZs, balanced</dd>
      <dt>load balancer</dt><dd><code>--target-group-arns</code></dd>
      <dt>maintenance</dt><dd>standby, scale-in protection</dd>
      <dt>metrics</dt><dd>group metrics are off until you enable them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-03-health-checks.md %}">Health &amp; replacement</a></h3>
    <dl>
      <dt>default</dt><dd>EC2 status checks only</dd>
      <dt>behind a load balancer</dt><dd><code>--health-check-type ELB</code></dd>
      <dt>grace period</dt><dd>no checks counted while a node starts</dd>
      <dt>custom</dt><dd><code>set-instance-health</code></dd>
      <dt>replace order</dt><dd>maintenance policy: terminate first or launch first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-04-scaling.md %}">Scaling policies</a></h3>
    <dl>
      <dt>first choice</dt><dd>target tracking on one metric</dd>
      <dt>manual bands</dt><dd>step scaling with alarms</dd>
      <dt>known peaks</dt><dd>scheduled actions, predictive scaling</dd>
      <dt>warmup</dt><dd>default instance warmup avoids over-scaling</dd>
      <dt>queues</dt><dd>backlog per instance by metric math</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-05-rollouts.md %}">Rollouts</a></h3>
    <dl>
      <dt>new template</dt><dd><code>start-instance-refresh</code></dd>
      <dt>safety</dt><dd>healthy percentages, checkpoints, auto rollback</dd>
      <dt>hooks</dt><dd>Pending:Wait and Terminating:Wait, then complete the action</dd>
      <dt>hook timeout</dt><dd>heartbeat; CONTINUE or ABANDON</dd>
      <dt>warm pool</dt><dd>pre-initialized instances for faster scale-out</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-06-session-manager.md %}">Session Manager</a></h3>
    <dl>
      <dt>needs</dt><dd>agent, instance profile, route to the service</dd>
      <dt>start</dt><dd><code>aws ssm start-session --target i-...</code></dd>
      <dt>tunnel</dt><dd>port forwarding documents</dd>
      <dt>access</dt><dd>IAM, no inbound port</dd>
      <dt>not listed</dt><dd>check agent, role, endpoints</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-07-run-command.md %}">Run Command</a></h3>
    <dl>
      <dt>send</dt><dd><code>send-command</code> with <code>AWS-RunShellScript</code></dd>
      <dt>targets</dt><dd>tags, IDs or a resource group</dd>
      <dt>pace</dt><dd><code>--max-concurrency</code> (50), <code>--max-errors</code></dd>
      <dt>exit code</dt><dd>of the last command; use <code>set -e</code></dd>
      <dt>never</dt><dd>secrets in command text</dd>
      <dt>keep a state</dt><dd>State Manager association</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-08-parameter-store.md %}">Parameter Store</a></h3>
    <dl>
      <dt>types</dt><dd><code>String</code>, <code>StringList</code>, <code>SecureString</code></dd>
      <dt>tiers</dt><dd>standard 10,000 and 4 KB; advanced 100,000 and 8 KB</dd>
      <dt>read a branch</dt><dd><code>get-parameters-by-path --recursive</code></dd>
      <dt>versions</dt><dd>100 kept; labels move between them</dd>
      <dt>limit</dt><dd>40 requests per second by default; cache</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/10-09-patching.md %}">Patching</a></h3>
    <dl>
      <dt>document</dt><dd><code>AWS-RunPatchBaseline</code></dd>
      <dt>operation</dt><dd><code>Scan</code> reports, <code>Install</code> changes</dd>
      <dt>baseline</dt><dd>predefined or custom; approval delay in days</dd>
      <dt>schedule</dt><dd>patch policy in Quick Setup</dd>
      <dt>stateless fleet</dt><dd>new AMI plus instance refresh</dd>
    </dl>
  </section>
</div>
