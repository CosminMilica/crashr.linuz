---
title: "Cheat sheet"
order: 7
level: autoscaling
summary: "Autoscaling on one page: the three layers, HPA fields and formula, behavior tuning, VPA modes, add-on scalers and node autoscalers."
topics: ["HPA", "VPA", "KEDA", "Karpenter"]
---

## Autoscaling on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/10-01-scaling-basics.md %}">Scaling basics</a></h3>
    <dl>
      <dt>horizontal</dt><dd>more or fewer Pods: HPA, built in</dd>
      <dt>vertical</dt><dd>bigger or smaller Pods: VPA, add-on</dd>
      <dt>nodes</dt><dd>more or fewer machines: Cluster Autoscaler or Karpenter</dd>
      <dt><code>kubectl scale</code></dt><dd><code>kubectl scale deployment web --replicas=5</code> by hand</dd>
      <dt>Metrics Server</dt><dd>serves <code>metrics.k8s.io</code>; HPA and VPA need it</dd>
      <dt><code>kubectl top pods</code></dt><dd>checks the metrics pipeline</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/10-02-hpa.md %}">The HPA</a></h3>
    <dl>
      <dt><code>autoscaling/v2</code></dt><dd>stable API; kind <code>HorizontalPodAutoscaler</code></dd>
      <dt>fields</dt><dd><code>scaleTargetRef</code>, <code>minReplicas</code>, <code>maxReplicas</code>, <code>metrics</code>, <code>behavior</code></dd>
      <dt>formula</dt><dd><code>ceil(replicas × current / target)</code>, loop every 15 s</dd>
      <dt>utilization</dt><dd>percent of the <b>request</b>: no request, no scaling</dd>
      <dt>metric types</dt><dd><code>Resource</code>, <code>ContainerResource</code>, <code>Pods</code>, <code>Object</code>, <code>External</code></dd>
      <dt>several metrics</dt><dd>the largest result wins</dd>
      <dt>quick create</dt><dd><code>kubectl autoscale deployment web --min=2 --max=10 --cpu=60%</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/10-03-scaling-behavior.md %}">Scaling behavior</a></h3>
    <dl>
      <dt>defaults</dt><dd>up at once (100% or 4 Pods per 15 s); down after a 300 s window</dd>
      <dt><code>policies</code></dt><dd><code>Pods</code> or <code>Percent</code> per <code>periodSeconds</code> (max 1800)</dd>
      <dt><code>selectPolicy</code></dt><dd><code>Max</code> (default), <code>Min</code>, <code>Disabled</code></dd>
      <dt>stabilization</dt><dd>highest recommendation of the last N seconds wins</dd>
      <dt><code>tolerance</code></dt><dd>ignored error, 10% by default, per direction</dd>
      <dt><code>minReplicas: 0</code></dt><dd>only with Object or External metrics; beta, on by default</dd>
      <dt>replicas trap</dt><dd>delete <code>spec.replicas</code> from manifests an HPA controls</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/10-04-vpa.md %}">The VPA</a></h3>
    <dl>
      <dt>API</dt><dd>CRD <code>autoscaling.k8s.io/v1</code>, installed separately</dd>
      <dt>parts</dt><dd>recommender, updater, admission webhook</dd>
      <dt>modes</dt><dd><code>Off</code>, <code>Initial</code>, <code>Recreate</code>, <code>InPlaceOrRecreate</code>, <code>InPlace</code></dd>
      <dt>start with</dt><dd><code>Off</code>: read <code>.status.recommendation</code></dd>
      <dt>guard rails</dt><dd><code>minAllowed</code>, <code>maxAllowed</code>, <code>controlledValues</code></dd>
      <dt>rule</dt><dd>one scaler per resource</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/10-05-other-scalers.md %}">Other scalers</a></h3>
    <dl>
      <dt>Cluster Proportional Autoscaler</dt><dd>replicas by Node and core count</dd>
      <dt>Cluster Proportional Vertical</dt><dd>requests by Node and core count (beta)</dd>
      <dt>KEDA</dt><dd>scale on events such as queue length</dd>
      <dt>KEDA <code>Cron</code></dt><dd>scale on a timetable with time zones</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/10-06-node-autoscaling.md %}">Node autoscaling</a></h3>
    <dl>
      <dt>provisioning</dt><dd>add Nodes for unschedulable Pods</dd>
      <dt>consolidation</dt><dd>remove underused Nodes; judged by requests</dd>
      <dt>Cluster Autoscaler</dt><dd>pre-configured Node groups</dd>
      <dt>Karpenter</dt><dd>NodePool constraints, single VMs, Node lifecycle</dd>
      <dt>with HPA and VPA</dt><dd>HPA makes Pods, VPA sizes them, nodes follow</dd>
    </dl>
  </section>
</div>
