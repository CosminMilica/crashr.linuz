---
title: "Cheat sheet"
order: 10
level: containers
summary: "Containers on AWS on one page: ECR repositories and lifecycle, the ECS model, capacity and networking, roles and secrets, deployments, operations, and EKS clusters and identity."
topics: ["cheat sheet"]
---

## Containers on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-01-registry.md %}">Registry</a></h3>
    <dl>
      <dt>URI</dt><dd><code>ACCOUNT.dkr.ecr.REGION.amazonaws.com/repo:tag</code></dd>
      <dt>login</dt><dd><code>aws ecr get-login-password | docker login --username AWS --password-stdin</code></dd>
      <dt>token</dt><dd>valid 12 hours, per Region</dd>
      <dt>tags</dt><dd>set <code>IMMUTABLE</code>; one release, one tag</dd>
      <dt>access</dt><dd>IAM plus repository policy for cross-account</dd>
      <dt>push role</dt><dd>layer upload actions and <code>PutImage</code>, no more</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-02-image-hygiene.md %}">Image hygiene</a></h3>
    <dl>
      <dt>lifecycle</dt><dd>rules by priority; preview before <code>put-lifecycle-policy</code></dd>
      <dt>keep</dt><dd>enough releases to roll back</dd>
      <dt>scanning</dt><dd>basic on push, enhanced through Inspector</dd>
      <dt>pull-through cache</dt><dd>rule with a prefix; private registries need a secret</dd>
      <dt>replication</dt><dd>cross-Region or cross-account per registry</dd>
      <dt>templates</dt><dd>defaults for repositories created on push</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-03-ecs-model.md %}">ECS model</a></h3>
    <dl>
      <dt>task definition</dt><dd>immutable <code>family:revision</code></dd>
      <dt>task</dt><dd>one run of a definition</dd>
      <dt>service</dt><dd>keeps <code>desiredCount</code> tasks running</dd>
      <dt>cluster</dt><dd>a logical group of services and tasks</dd>
      <dt>essential</dt><dd>if it exits, the task stops</dd>
      <dt>stop time</dt><dd><code>stopTimeout</code> 30 s default, at most 120</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-04-capacity-and-network.md %}">Capacity &amp; network</a></h3>
    <dl>
      <dt>capacity</dt><dd>Fargate, Managed Instances, EC2 Auto Scaling group</dd>
      <dt>strategy</dt><dd><code>base</code> then <code>weight</code>; Spot gets a 2-minute warning</dd>
      <dt>network mode</dt><dd><code>awsvpc</code>: an ENI, an IP and security groups per task</dd>
      <dt>target type</dt><dd><code>ip</code> for load balancers</dd>
      <dt>private subnet</dt><dd>NAT, or endpoints for ECR, S3, logs, secrets</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-05-secrets-and-logs.md %}">Secrets &amp; logs</a></h3>
    <dl>
      <dt>execution role</dt><dd>ECS agent: pull image, write logs, read secrets at start</dd>
      <dt>task role</dt><dd>your code's AWS permissions</dd>
      <dt>secrets</dt><dd><code>valueFrom</code> ARN; read once at start</dd>
      <dt>rotation</dt><dd>force a new deployment to pick it up</dd>
      <dt>logs</dt><dd><code>awslogs</code> driver, stream <code>prefix/container/task-id</code></dd>
      <dt>retention</dt><dd>set it; the default never expires</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-06-deployments.md %}">Deployments</a></h3>
    <dl>
      <dt>rolling</dt><dd>minimum 100, maximum 200 percent by default</dd>
      <dt>breaker</dt><dd><code>deploymentCircuitBreaker</code> with <code>rollback</code> true</dd>
      <dt>grace</dt><dd><code>healthCheckGracePeriodSeconds</code> for slow starts</dd>
      <dt>strategies</dt><dd><code>BLUE_GREEN</code>, <code>LINEAR</code>, <code>CANARY</code></dd>
      <dt>wait</dt><dd><code>aws ecs wait services-stable</code></dd>
      <dt>re-pushed tag</dt><dd>no effect until <code>--force-new-deployment</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-07-running-tasks.md %}">Running tasks</a></h3>
    <dl>
      <dt>shell</dt><dd><code>aws ecs execute-command --interactive</code></dd>
      <dt>needs</dt><dd>flag on service, <code>ssmmessages</code> on task role, new task</dd>
      <dt>why stopped</dt><dd><code>describe-tasks</code>: <code>stoppedReason</code>, exit code</dd>
      <dt>exit 137</dt><dd>killed, often memory</dd>
      <dt>scaling</dt><dd>Application Auto Scaling on <code>DesiredCount</code></dd>
      <dt>metrics</dt><dd>CPU, memory, ALB requests per target</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-08-eks-clusters.md %}">EKS clusters</a></h3>
    <dl>
      <dt>AWS runs</dt><dd>API servers and etcd across three AZs</dd>
      <dt>compute</dt><dd>Auto Mode, managed node groups, Fargate, Karpenter</dd>
      <dt>endpoint</dt><dd>public by default; restrict CIDRs or go private</dd>
      <dt>add-ons</dt><dd>VPC CNI, CoreDNS, kube-proxy, Pod Identity agent</dd>
      <dt>upgrade</dt><dd>control plane, nodes, add-ons, clients; one minor at a time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/11-09-eks-identity.md %}">EKS identity</a></h3>
    <dl>
      <dt>into the cluster</dt><dd>access entry plus access policy</dd>
      <dt>modes</dt><dd><code>CONFIG_MAP</code>, <code>API_AND_CONFIG_MAP</code>, <code>API</code></dd>
      <dt>pod to AWS</dt><dd>Pod Identity association, trust <code>pods.eks.amazonaws.com</code></dd>
      <dt>IRSA</dt><dd>OIDC provider plus <code>sub</code> condition on the service account</dd>
      <dt>node role</dt><dd>join the cluster and pull images only</dd>
    </dl>
  </section>
</div>
