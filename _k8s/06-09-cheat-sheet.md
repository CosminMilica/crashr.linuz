---
title: "Cheat sheet"
order: 9
level: pod-lifecycle
summary: "Section 6 on one page: phases, conditions, restarts, probes, shutdown, QoS classes and disruption budgets."
topics: ["cheat sheet"]
---

## Pod lifecycle on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-01-phases-and-states.md %}">Phases &amp; states</a></h3>
    <dl>
      <dt>phases</dt><dd><code>Pending</code>, <code>Running</code>, <code>Succeeded</code>, <code>Failed</code>, <code>Unknown</code></dd>
      <dt>container states</dt><dd><code>Waiting</code>, <code>Running</code>, <code>Terminated</code></dd>
      <dt><code>Running</code></dt><dd>includes a container that keeps crashing</dd>
      <dt>STATUS column</dt><dd>display text: <code>CrashLoopBackOff</code> and <code>Terminating</code> are not phases</dd>
      <dt>exit 137 / 143</dt><dd>killed by SIGKILL / ended on SIGTERM</dd>
      <dt><code>kubectl logs P --previous</code></dt><dd>logs of the last dead container</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-02-conditions.md %}">Conditions</a></h3>
    <dl>
      <dt>order</dt><dd><code>PodScheduled</code>, <code>PodReadyToStartContainers</code>, <code>Initialized</code>, <code>ContainersReady</code>, <code>Ready</code></dd>
      <dt><code>Ready</code></dt><dd>what Services trust: containers ready and all gates <code>True</code></dd>
      <dt><code>readinessGates</code></dt><dd>extra conditions an outside controller must set</dd>
      <dt><code>DisruptionTarget</code></dt><dd>Pod is about to be deleted; <code>reason</code> says why</dd>
      <dt><code>kubectl wait --for=condition=Ready pod/P</code></dt><dd>block until ready</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-03-restarts.md %}">Restarts</a></h3>
    <dl>
      <dt><code>restartPolicy</code></dt><dd><code>Always</code> (default), <code>OnFailure</code>, <code>Never</code></dd>
      <dt>backoff</dt><dd>10s, 20s, 40s ... capped at 300s; reset after 10 min of healthy running</dd>
      <dt>sidecars</dt><dd>always restart, whatever the Pod policy</dd>
      <dt><code>restartPolicyRules</code></dt><dd>per-container, by exit code; beta, on by default</dd>
      <dt>kubelet restart</dt><dd>Pods keep running</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-04-probes.md %}">Probes</a></h3>
    <dl>
      <dt>startup</dt><dd>has it started? gates the others; failure restarts</dd>
      <dt>liveness</dt><dd>is it stuck? failure restarts</dd>
      <dt>readiness</dt><dd>can it serve? failure removes it from endpoints</dd>
      <dt>mechanisms</dt><dd><code>httpGet</code> (200-399), <code>tcpSocket</code>, <code>grpc</code>, <code>exec</code> (exit 0)</dd>
      <dt>defaults</dt><dd>period 10, timeout 1, failureThreshold 3, successThreshold 1</dd>
      <dt>detection time</dt><dd>about <code>failureThreshold x periodSeconds</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-05-probe-design.md %}">Probe design</a></h3>
    <dl>
      <dt>liveness</dt><dd>process only, never dependencies</dd>
      <dt>readiness</dt><dd>what this Pod needs to serve itself</dd>
      <dt>slow start</dt><dd>startup probe with high <code>failureThreshold</code>, not a long delay</dd>
      <dt>endpoints</dt><dd>separate, cheap, small bodies (under 10KiB)</dd>
      <dt>no readiness probe</dt><dd>ready as soon as the process runs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-06-shutdown.md %}">Shutdown</a></h3>
    <dl>
      <dt>sequence</dt><dd><code>preStop</code>, stop signal, wait, <code>SIGKILL</code></dd>
      <dt><code>terminationGracePeriodSeconds</code></dt><dd>default 30, covers preStop too</dd>
      <dt>endpoint removal</dt><dd>runs in parallel: drain, do not exit at once</dd>
      <dt><code>delete --grace-period=0 --force</code></dt><dd>skips node confirmation; last resort</dd>
      <dt>sidecars</dt><dd>stopped after main containers, in reverse order</dd>
      <dt>PodGC</dt><dd>removes finished Pods above a threshold, and orphans</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-07-qos-classes.md %}">QoS classes</a></h3>
    <dl>
      <dt><code>Guaranteed</code></dt><dd>CPU and memory request = limit in every container</dd>
      <dt><code>Burstable</code></dt><dd>some request or limit set</dd>
      <dt><code>BestEffort</code></dt><dd>none set</dd>
      <dt>eviction order</dt><dd>BestEffort, Burstable, Guaranteed</dd>
      <dt>read it</dt><dd><code>kubectl get pod P -o jsonpath='{.status.qosClass}'</code></dd>
      <dt>fixed</dt><dd>set at creation, never changes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/06-08-disruptions.md %}">Disruptions</a></h3>
    <dl>
      <dt>voluntary</dt><dd>drain, update, delete, autoscaler; the PDB limits the evicting ones</dd>
      <dt>involuntary</dt><dd>node failure, pressure; counted, not stopped</dd>
      <dt>PDB</dt><dd><code>minAvailable</code> or <code>maxUnavailable</code> plus a selector, not both</dd>
      <dt>never</dt><dd>budget equal to replicas: drains hang</dd>
      <dt><code>unhealthyPodEvictionPolicy</code></dt><dd><code>AlwaysAllow</code> frees crash-looping Pods</dd>
      <dt><code>kubectl drain N --ignore-daemonsets</code></dt><dd>evict with the budget respected</dd>
    </dl>
  </section>
</div>
