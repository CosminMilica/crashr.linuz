---
title: "Cheat sheet"
order: 7
level: what-is-kubernetes
summary: "Section 1 on one page: what Kubernetes does, the cluster parts, the API, a manifest, the control loop and kubectl basics."
topics: ["cheat sheet"]
---

## What Kubernetes is on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/01-01-why-kubernetes.md %}">Why Kubernetes</a></h3>
    <dl>
      <dt>Problem</dt><dd>many containers on many machines: placement, healing, scaling, rollouts</dd>
      <dt>Gives</dt><dd>discovery and load balancing, storage, rollouts, bin packing, self-healing, config and secrets, batch, scaling</dd>
      <dt>Not a PaaS</dt><dd>no builds, no database or logging stack of its own</dd>
      <dt>Not an orchestrator</dt><dd>independent loops converge on a state; no A-then-B-then-C script</dd>
      <dt>K8s</dt><dd>K, 8 letters, s; Greek for "helmsman"</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/01-02-the-cluster.md %}">The cluster</a></h3>
    <dl>
      <dt>Control plane</dt><dd>kube-apiserver, etcd, kube-scheduler, kube-controller-manager, optional cloud controller</dd>
      <dt>Node</dt><dd>kubelet, container runtime, optional kube-proxy</dd>
      <dt>Pod</dt><dd>smallest unit placed on a node; one or more containers</dd>
      <dt>Add-ons</dt><dd>cluster DNS, dashboard, monitoring, logging</dd>
      <dt>Rule</dt><dd>every component talks through the API server; only it reads and writes etcd</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/01-03-the-api.md %}">The API</a></h3>
    <dl>
      <dt>Path</dt><dd><code>/apis/GROUP/VERSION/namespaces/NS/TYPE/NAME</code></dd>
      <dt>Core group</dt><dd><code>/api/v1/...</code>, written <code>v1</code> in manifests</dd>
      <dt>Stages</dt><dd><code>v1alpha1</code> may break, <code>v1beta1</code> must be migrated, <code>v1</code> is stable</dd>
      <dt>Discovery</dt><dd><code>/api</code>, <code>/apis</code>; schemas at <code>/openapi/v3</code></dd>
      <dt>Extend with</dt><dd>custom resources or an aggregation layer</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/01-04-first-manifest.md %}">First manifest</a></h3>
    <dl>
      <dt><code>apiVersion</code>, <code>kind</code></dt><dd>which API and which type</dd>
      <dt><code>metadata</code></dt><dd><code>name</code>, <code>namespace</code>, <code>labels</code></dd>
      <dt><code>spec</code></dt><dd>desired state: you write it</dd>
      <dt><code>status</code></dt><dd>observed state: the cluster writes it</dd>
      <dt>Selector</dt><dd>Deployment <code>selector.matchLabels</code> must match the template labels</dd>
      <dt><code>---</code></dt><dd>separates objects in one file</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/01-05-desired-state.md %}">Desired state</a></h3>
    <dl>
      <dt>Loop</dt><dd>read spec, observe status, act on the difference, repeat</dd>
      <dt>Declarative</dt><dd><code>kubectl apply -f</code>; idempotent, lives in Git</dd>
      <dt>Imperative</dt><dd><code>create</code>, <code>run</code>, <code>scale</code>: for experiments</dd>
      <dt>Drift</dt><dd>hand changes are undone by the controller or the next apply</dd>
      <dt>Wait</dt><dd><code>kubectl rollout status</code>, <code>kubectl wait --for=condition=...</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/01-06-kubectl.md %}">kubectl</a></h3>
    <dl>
      <dt>Config</dt><dd><code>~/.kube/config</code>, <code>KUBECONFIG</code>, <code>--kubeconfig</code></dd>
      <dt>Context</dt><dd><code>kubectl config get-contexts</code>, <code>use-context</code>; check it before writing</dd>
      <dt>Look</dt><dd><code>get -o wide|yaml</code>, <code>describe</code>, <code>events</code></dd>
      <dt>Debug</dt><dd><code>logs -f</code>, <code>exec -it ... -- sh</code>, <code>port-forward</code></dd>
      <dt>Preview</dt><dd><code>kubectl diff -f file</code></dd>
      <dt>Skew</dt><dd>kubectl within one minor version of the control plane</dd>
    </dl>
  </section>
</div>
