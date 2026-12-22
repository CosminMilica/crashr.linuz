---
title: "Cheat sheet"
order: 8
level: deployments
summary: "Section 7 on one page: workload kinds, ReplicaSets, Deployment fields, rollouts, rollbacks, rollout health and day-to-day commands."
topics: ["cheat sheet"]
---

## Deployments & ReplicaSets on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/07-01-workload-resources.md %}">Workload kinds</a></h3>
    <dl>
      <dt>Deployment</dt><dd>stateless app, interchangeable Pods</dd>
      <dt>StatefulSet</dt><dd>stable identity or own storage per Pod</dd>
      <dt>DaemonSet</dt><dd>one Pod per node</dd>
      <dt>Job / CronJob</dt><dd>run to completion / on a schedule</dd>
      <dt>chain</dt><dd>Deployment owns ReplicaSets, ReplicaSet owns Pods</dd>
      <dt>ReplicationController</dt><dd>legacy; use ReplicaSet</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/07-02-replicasets.md %}">ReplicaSets</a></h3>
    <dl>
      <dt>fields</dt><dd><code>replicas</code>, <code>selector</code>, <code>template</code></dd>
      <dt>ownership</dt><dd>owner reference on each Pod it creates</dd>
      <dt>adoption</dt><dd>takes any ownerless Pod that matches the selector</dd>
      <dt>scale-down order</dt><dd>unschedulable, low deletion cost, crowded nodes, newest</dd>
      <dt><code>pod-deletion-cost</code></dt><dd>Pod annotation, lower goes first, best effort (beta, on)</dd>
      <dt><code>--cascade=orphan</code></dt><dd>delete the ReplicaSet, keep the Pods</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/07-03-deployments.md %}">Deployment spec</a></h3>
    <dl>
      <dt>required</dt><dd><code>selector</code> and <code>template</code>; labels must match</dd>
      <dt><code>selector</code></dt><dd>immutable after creation</dd>
      <dt>defaults</dt><dd><code>replicas</code> 1, <code>revisionHistoryLimit</code> 10, <code>progressDeadlineSeconds</code> 600</dd>
      <dt><code>pod-template-hash</code></dt><dd>label from the template hash; never edit it</dd>
      <dt><code>restartPolicy</code></dt><dd>only <code>Always</code></dd>
      <dt><code>kubectl get deploy</code></dt><dd><code>READY</code>, <code>UP-TO-DATE</code>, <code>AVAILABLE</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/07-04-rollouts.md %}">Rollouts</a></h3>
    <dl>
      <dt>trigger</dt><dd>only a change to <code>spec.template</code></dd>
      <dt><code>maxSurge</code></dt><dd>extra Pods allowed, default 25%, rounds up</dd>
      <dt><code>maxUnavailable</code></dt><dd>missing Pods allowed, default 25%, rounds down</dd>
      <dt>both zero</dt><dd>not allowed</dd>
      <dt><code>Recreate</code></dt><dd>stop all, then start: downtime, one version</dd>
      <dt><code>minReadySeconds</code></dt><dd>ready this long before "available"</dd>
      <dt><code>kubectl rollout restart</code></dt><dd>new rollout, same template</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/07-05-rollbacks.md %}">Rollbacks</a></h3>
    <dl>
      <dt>revision</dt><dd>one old ReplicaSet per template version</dd>
      <dt><code>kubectl rollout history deploy/X</code></dt><dd>list; add <code>--revision=N</code> for detail</dd>
      <dt><code>kubectl rollout undo deploy/X</code></dt><dd>go back one; <code>--to-revision=N</code> for a chosen one</dd>
      <dt><code>kubernetes.io/change-cause</code></dt><dd>annotation shown as CHANGE-CAUSE</dd>
      <dt><code>revisionHistoryLimit: 0</code></dt><dd>no rollback possible</dd>
      <dt>pause / resume</dt><dd>batch several edits into one rollout</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/07-06-rollout-status.md %}">Rollout health</a></h3>
    <dl>
      <dt>complete</dt><dd><code>Progressing=True</code>, <code>NewReplicaSetAvailable</code></dd>
      <dt>failed</dt><dd><code>Progressing=False</code>, <code>ProgressDeadlineExceeded</code></dd>
      <dt><code>kubectl rollout status</code></dt><dd>exit 0 done, 1 deadline exceeded</dd>
      <dt><code>--timeout=5m</code></dt><dd>cap the wait</dd>
      <dt><code>ReplicaFailure</code></dt><dd><code>FailedCreate</code>: quota, permissions, limits</dd>
      <dt>no auto rollback</dt><dd>you or your pipeline must undo</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/07-07-day-to-day.md %}">Day to day</a></h3>
    <dl>
      <dt><code>kubectl scale deploy/X --replicas=N</code></dt><dd>manual scale, no revision</dd>
      <dt>autoscaled</dt><dd>omit <code>replicas</code> from the manifest</dd>
      <dt>proportional scaling</dt><dd>extra Pods shared by old and new ReplicaSets</dd>
      <dt>canary</dt><dd>second Deployment, shared <code>app</code> label, own <code>track</code> label</dd>
      <dt><code>kubectl diff -f</code></dt><dd>preview an apply</dd>
      <dt><code>kubectl replace --force -f</code></dt><dd>delete and recreate: downtime</dd>
    </dl>
  </section>
</div>
