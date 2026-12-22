---
title: "Cheat sheet"
order: 8
level: extending
summary: "Section 27 on one page: extension points, CRDs, schemas, aggregation, operators, hooks and node plugins."
topics: ["cheat sheet"]
---

## Extending Kubernetes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/27-01-extension-map.md %}">Extension map</a></h3>
    <dl>
      <dt>order of effort</dt><dd>policy APIs, then flags and config files, then extensions</dd>
      <dt>controller</dt><dd>your program calls the API: reads spec, writes status</dd>
      <dt>webhook</dt><dd>Kubernetes calls your HTTPS service; a new point of failure</dd>
      <dt>binary plugin</dt><dd>kubelet or kubectl runs a program (CNI, CSI, kubectl plugins)</dd>
      <dt>new kinds</dt><dd>always a new API group; built-in groups cannot be changed</dd>
      <dt>change built-in behavior</dt><dd>admission hooks, not custom resources</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/27-02-custom-resources.md %}">Custom resources</a></h3>
    <dl>
      <dt>CRD name</dt><dd><code>&lt;plural&gt;.&lt;group&gt;</code>, e.g. <code>databases.db.example.com</code></dd>
      <dt><code>scope</code></dt><dd><code>Namespaced</code> or <code>Cluster</code></dd>
      <dt><code>versions[]</code></dt><dd><code>name</code>, <code>served</code>, <code>storage</code> (exactly one), <code>schema</code></dd>
      <dt><code>kubectl get crd</code></dt><dd>list the CRDs in the cluster</dd>
      <dt>RBAC</dt><dd>not granted for new kinds, except by <code>cluster-admin</code> or wildcard roles</dd>
      <dt>delete a CRD</dt><dd>deletes every object of that kind</dd>
      <dt>ConfigMap or CR?</dt><dd>file for a Pod: ConfigMap; API objects with a controller: CR</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/27-03-schemas.md %}">Schemas</a></h3>
    <dl>
      <dt><code>openAPIV3Schema</code></dt><dd>types, <code>required</code>, <code>enum</code>, ranges, <code>default</code></dd>
      <dt><code>x-kubernetes-validations</code></dt><dd>CEL rules; <code>oldSelf</code> makes a transition rule</dd>
      <dt><code>subresources.status</code></dt><dd>separate <code>/status</code> endpoint and RBAC</dd>
      <dt><code>subresources.scale</code></dt><dd>lets <code>kubectl scale</code> and the HPA drive your kind</dd>
      <dt><code>additionalPrinterColumns</code></dt><dd>columns of <code>kubectl get</code>, from JSONPath</dd>
      <dt><code>selectableFields</code></dt><dd>fields usable in <code>--field-selector</code></dd>
      <dt>storage version</dt><dd>the one version objects are written in</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/27-04-api-aggregation.md %}">API aggregation</a></h3>
    <dl>
      <dt>APIService</dt><dd>claims <code>/apis/&lt;group&gt;/&lt;version&gt;</code> and names a Service</dd>
      <dt>name</dt><dd><code>&lt;version&gt;.&lt;group&gt;</code></dd>
      <dt><code>caBundle</code></dt><dd>CA for the extension server's certificate</dd>
      <dt><code>kubectl get apiservices</code></dt><dd>shows which APIs are available</dd>
      <dt>choose it for</dt><dd>custom storage, non-CRUD operations, full control</dd>
      <dt>latency</dt><dd>discovery must answer within five seconds</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/27-05-operators.md %}">Operators</a></h3>
    <dl>
      <dt>operator</dt><dd>custom resource + controller with app-specific know-how</dd>
      <dt>runs as</dt><dd>an ordinary workload, outside the control plane</dd>
      <dt>needs</dt><dd>a ServiceAccount and a narrow role (resource and <code>/status</code>)</dd>
      <dt>reconcile</dt><dd>compare desired and actual, fix the gap, stay idempotent</dd>
      <dt>cleanup</dt><dd>owner references, and finalizers for work before delete</dd>
      <dt>frameworks</dt><dd>kubebuilder, Operator Framework, Kopf, kube-rs, Java Operator SDK</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/27-06-request-hooks.md %}">Request hooks</a></h3>
    <dl>
      <dt>authn</dt><dd>authenticating proxy or token webhook</dd>
      <dt>authz</dt><dd>webhook; decides on resources and verbs, not on fields</dd>
      <dt>admission</dt><dd>mutating (edit) and validating (accept or refuse) webhooks</dd>
      <dt><code>kubectl plugin list</code></dt><dd>executables named <code>kubectl-&lt;name&gt;</code> on <code>PATH</code></dd>
      <dt>scheduler</dt><dd>profiles, own plugin, second scheduler, extender (filter and prioritize only)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/27-07-node-plugins.md %}">Node plugins</a></h3>
    <dl>
      <dt>CNI</dt><dd>runtime runs chained binaries; config in <code>/etc/cni/net.d</code>, binaries in <code>/opt/cni/bin</code></dd>
      <dt>loopback</dt><dd>required in every Pod sandbox</dd>
      <dt><code>portmap</code></dt><dd>makes <code>hostPort</code> work</dd>
      <dt><code>bandwidth</code></dt><dd>experimental; <code>kubernetes.io/ingress-bandwidth</code> and <code>egress-bandwidth</code></dd>
      <dt>CSI</dt><dd>new volume types; replaces FlexVolume (deprecated since v1.23)</dd>
      <dt>device plugin</dt><dd>announces GPUs and other node devices</dd>
    </dl>
  </section>
</div>
