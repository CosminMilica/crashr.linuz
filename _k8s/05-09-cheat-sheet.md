---
title: "Cheat sheet"
order: 9
level: pods
summary: "Section 5 on one page: Pod basics, shared context, hostnames, init containers, sidecars, debugging, static Pods and the downward API."
topics: ["cheat sheet"]
---

## Pods on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-01-the-pod.md %}">The Pod</a></h3>
    <dl>
      <dt>unit</dt><dd>one or more containers, one node, one IP, shared volumes</dd>
      <dt>create</dt><dd>through a workload resource's pod template, rarely by hand</dd>
      <dt>template edit</dt><dd>old Pods are replaced, never patched</dd>
      <dt>mutable</dt><dd>images, <code>activeDeadlineSeconds</code>, grace period, added tolerations</dd>
      <dt>subresources</dt><dd><code>resize</code>, <code>ephemeralcontainers</code>, <code>dynamic</code>, <code>status</code>, <code>binding</code></dd>
      <dt><code>spec.os.name</code></dt><dd><code>linux</code> or <code>windows</code>; still add a <code>nodeSelector</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-02-shared-context.md %}">Shared context</a></h3>
    <dl>
      <dt>network</dt><dd>one IP, <code>localhost</code> between containers, no port clashes</dd>
      <dt>volumes</dt><dd>declared once, mounted per container</dd>
      <dt><code>emptyDir</code></dt><dd>lives as long as the Pod, survives container restarts</dd>
      <dt>IPC</dt><dd>shared by default</dd>
      <dt><code>shareProcessNamespace</code></dt><dd>containers see each other's processes</dd>
      <dt><code>podNetwork: Isolated</code></dt><dd>loopback only, no Pod IP; alpha in v1.38 (<code>NetworkIsolatedPods</code>, off by default)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-03-hostnames.md %}">Hostnames</a></h3>
    <dl>
      <dt>default</dt><dd>hostname = FQDN = <code>metadata.name</code></dd>
      <dt><code>hostname</code> + <code>subdomain</code></dt><dd>FQDN <code>host.sub.ns.svc.cluster-domain</code>, plus DNS records</dd>
      <dt><code>setHostnameAsFQDN</code></dt><dd>hostname becomes the full FQDN</dd>
      <dt>64 characters</dt><dd>longer FQDN as hostname = Pod stuck <code>Pending</code></dd>
      <dt><code>hostnameOverride</code></dt><dd>inside name only; not with <code>hostNetwork</code> or <code>setHostnameAsFQDN</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-04-init-containers.md %}">Init containers</a></h3>
    <dl>
      <dt>where</dt><dd><code>spec.initContainers</code>, run in order</dd>
      <dt>rule</dt><dd>each must exit 0 before the next starts</dd>
      <dt>failure</dt><dd>retried; with <code>restartPolicy: Never</code> the Pod fails</dd>
      <dt>status</dt><dd><code>Init:0/2</code>; logs with <code>kubectl logs POD -c NAME</code></dd>
      <dt>probes</dt><dd>not allowed (no <code>lifecycle</code>, no probes)</dd>
      <dt>request</dt><dd>largest init container vs sum of app containers: the larger wins</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-05-sidecars.md %}">Sidecars</a></h3>
    <dl>
      <dt>how</dt><dd>an init container with <code>restartPolicy: Always</code></dd>
      <dt>start</dt><dd>in order; next entry waits for "started", not "finished"</dd>
      <dt>stop</dt><dd>after the app, in reverse order</dd>
      <dt>probes</dt><dd>all allowed; readiness counts for the Pod</dd>
      <dt>Jobs</dt><dd>do not block Job completion</dd>
      <dt>requests</dt><dd>added to the app's; order matters for init containers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-06-debugging-in-place.md %}">Debugging in place</a></h3>
    <dl>
      <dt><code>kubectl debug -it POD --image=IMG --target=C</code></dt><dd>add an ephemeral container</dd>
      <dt><code>--copy-to=NAME</code></dt><dd>debug a copy of the Pod instead</dd>
      <dt>ephemeral</dt><dd>stable; no ports, probes or resources; cannot be removed</dd>
      <dt>RBAC</dt><dd><code>pods/ephemeralcontainers</code> is not in <code>admin</code> or <code>edit</code></dd>
      <dt>dynamic</dt><dd>alpha in v1.38 (<code>DynamicContainers</code>, off by default); <code>pods/dynamic</code> adds and removes app containers</dd>
      <dt>webhooks</dt><dd>must list <code>pods/dynamic</code> with <code>UPDATE</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-07-static-pods.md %}">Static Pods</a></h3>
    <dl>
      <dt>source</dt><dd>a manifest file in the kubelet's static Pod directory</dd>
      <dt>mirror Pod</dt><dd>read-only copy in the API; deleting it changes nothing</dd>
      <dt>name</dt><dd><code>NAME-NODEHOSTNAME</code></dd>
      <dt>limits</dt><dd>no ServiceAccount, ConfigMap or Secret; no ephemeral containers</dd>
      <dt>use</dt><dd>the control plane under kubeadm; otherwise a DaemonSet</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/05-08-downward-api.md %}">Downward API</a></h3>
    <dl>
      <dt><code>fieldRef</code></dt><dd>a Pod field: <code>metadata.name</code>, <code>status.podIP</code>, ...</dd>
      <dt><code>resourceFieldRef</code></dt><dd>a container request or limit, with a <code>divisor</code></dd>
      <dt>env only</dt><dd><code>spec.nodeName</code>, <code>spec.serviceAccountName</code>, <code>status.podIP(s)</code>, <code>status.hostIP(s)</code></dd>
      <dt>volume only</dt><dd>all labels, all annotations</dd>
      <dt>no limit set</dt><dd>you get the node's allocatable amount</dd>
    </dl>
  </section>
</div>
