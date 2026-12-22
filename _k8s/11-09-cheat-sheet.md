---
title: "Cheat sheet"
order: 9
level: workload-api
summary: "Section 11 on one page: objects, policies, conditions, gates and the rules to remember."
topics: ["cheat sheet"]
---

## Workloads and gang scheduling on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-01-why-gangs.md %}">Why gangs</a></h3>
    <dl>
      <dt>gang</dt><dd>place the whole group or none; avoids two jobs each holding half the cluster</dd>
      <dt><code>Workload</code></dt><dd>template, written once</dd>
      <dt><code>PodGroup</code></dt><dd>one running instance, carries the verdict</dd>
      <dt><code>CompositePodGroup</code></dt><dd>a group of groups</dd>
      <dt><code>GenericWorkload</code></dt><dd>beta since v1.37, off by default</dd>
      <dt>API group</dt><dd><code>scheduling.k8s.io/v1beta1</code>, enable with <code>--runtime-config</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-02-workload.md %}">Workload</a></h3>
    <dl>
      <dt><code>podGroupTemplates</code></dt><dd>up to 8, each with a unique <code>name</code></dd>
      <dt><code>compositePodGroupTemplates</code></dt><dd>or this, never both</dd>
      <dt><code>controllerRef</code></dt><dd>informational only</dd>
      <dt>mutable</dt><dd>only <code>minCount</code> and <code>minGroupCount</code></dd>
      <dt>edits</dt><dd>reach new PodGroups only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-03-podgroup.md %}">PodGroup</a></h3>
    <dl>
      <dt><code>basic: {}</code></dt><dd>Pods placed independently, grouped as a label</dd>
      <dt><code>gang: {minCount: N}</code></dt><dd>bind nothing unless N Pods fit together</dd>
      <dt><code>spec.schedulingGroup.podGroupName</code></dt><dd>the Pod's link; immutable</dd>
      <dt>order</dt><dd>Workload, PodGroup, then Pods</dd>
      <dt>names</dt><dd>new name per run; one <code>schedulerName</code> per group</dd>
      <dt><code>kubectl get podgroups</code></dt><dd>list the groups</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-04-gang-cycle.md %}">Gang cycle</a></h3>
    <dl>
      <dt><code>PreEnqueue</code></dt><dd>held until the group exists and <code>minCount</code> Pods exist</dd>
      <dt>one snapshot</dt><dd>place, check <code>PlacementFeasible</code>, bind all or none</dd>
      <dt><code>PodGroupInitiallyScheduled</code></dt><dd>first placement only, never changes after <code>True</code></dd>
      <dt>reasons</dt><dd><code>Unschedulable</code>, <code>SchedulerError</code>, <code>PodGroupError</code></dd>
      <dt>v1.38</dt><dd>remove <code>GangScheduling</code> from <code>plugins.permit</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-05-priority.md %}">Priority</a></h3>
    <dl>
      <dt><code>priorityClassName</code></dt><dd>on the group; Pods must match priority and <code>preemptionPolicy</code></dd>
      <dt><code>disruptionMode</code></dt><dd><code>single</code> (default) or <code>all</code></dd>
      <dt><code>all</code></dt><dd>needs <code>gang</code></dd>
      <dt>victim order</dt><dd>priority, group over Pod, larger group, older</dd>
      <dt>Workload templates</dt><dd>must agree on priority</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-06-topology.md %}">Topology</a></h3>
    <dl>
      <dt><code>schedulingConstraints.topology[].key</code></dt><dd>node label; one entry only</dd>
      <dt>gate</dt><dd><code>TopologyAwareWorkloadScheduling</code>, beta since v1.38, off</dd>
      <dt>phases</dt><dd>generate, check, score</dd>
      <dt>scoring</dt><dd><code>NodeResourcesFit</code> and <code>PodGroupPodsCount</code>, weight 1 each</dd>
      <dt><code>percentageOfPlacementsToScore</code></dt><dd>0 to 100; 0 means adaptive</dd>
      <dt>late Pods</dt><dd>forced into the same domain</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-07-hierarchies.md %}">Hierarchies</a></h3>
    <dl>
      <dt><code>minGroupCount</code></dt><dd>children that must fit together</dd>
      <dt><code>parentCompositePodGroupName</code></dt><dd>needs <code>workloadRef</code></dd>
      <dt>limits</dt><dd>5 levels, 8 items per list</dd>
      <dt>gang parent</dt><dd>gang children only</dd>
      <dt>all parent</dt><dd><code>all</code> children only</dd>
      <dt>gate</dt><dd><code>CompositePodGroup</code>, beta since v1.38, off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/11-08-controllers.md %}">Controllers</a></h3>
    <dl>
      <dt>Job</dt><dd><code>spec.scheduling</code>; <code>WorkloadWithJob</code>, beta since v1.38</dd>
      <dt>Deployment</dt><dd><code>WorkloadWithDeployment</code>, alpha in v1.38; needs <code>Recreate</code></dd>
      <dt>default <code>minCount</code></dt><dd><code>parallelism</code> or <code>replicas</code></dd>
      <dt>immutable</dt><dd>all but <code>gang.minCount</code></dd>
      <dt>annotations</dt><dd><code>scheduling.k8s.io/workload-name</code> and <code>group-template-name</code></dd>
      <dt>stuck Job</dt><dd>look for the <code>SchedulingBlocked</code> condition</dd>
    </dl>
  </section>
</div>
