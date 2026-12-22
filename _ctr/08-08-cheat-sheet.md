---
title: "Cheat sheet"
order: 8
level: cluster
summary: "Securing the cluster on one page: the three doors, API server and kubelet settings, etcd certificates, Dashboard rules, managed clusters and the benchmark."
topics: ["cheat sheet"]
---

## Securing the cluster on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/08-01-cluster-map.md %}">Cluster map</a></h3>
    <dl>
      <dt>hub</dt><dd>the API server: the only client of etcd, and the one place to authenticate and audit</dd>
      <dt><code>6443</code></dt><dd>API server: private network, TLS, authentication</dd>
      <dt><code>10250</code>, <code>10255</code></dt><dd>kubelet API (authenticated) and read-only port (off)</dd>
      <dt><code>2379</code>, <code>2380</code></dt><dd>etcd client and peer: control plane only</dd>
      <dt>NIST node trust</dt><dd>secure join, one identity per node, mutual TLS, remove a bad node cleanly</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/08-02-api-server.md %}">API server</a></h3>
    <dl>
      <dt>request path</dt><dd>TLS, authn, authz, admission, etcd</dd>
      <dt><code>--authorization-mode</code></dt><dd><code>Node,RBAC</code>, never <code>AlwaysAllow</code></dd>
      <dt>anonymous</dt><dd>default read-only paths only; audit bindings to <code>system:unauthenticated</code></dd>
      <dt>insecure port 8080</dt><dd>removed in current versions; still check old clusters</dd>
      <dt>endpoint</dt><dd>private or allowlisted; no <code>--insecure-skip-tls-verify</code></dd>
      <dt><code>admin.conf</code></dt><dd>a cluster-admin key: guard it, do not copy it around</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/08-03-kubelet-and-nodes.md %}">Kubelet & nodes</a></h3>
    <dl>
      <dt><code>anonymous.enabled</code></dt><dd><code>false</code></dd>
      <dt><code>authorization.mode</code></dt><dd><code>Webhook</code></dd>
      <dt><code>readOnlyPort</code></dt><dd><code>0</code></dd>
      <dt>certificates</dt><dd><code>rotateCertificates</code>, <code>serverTLSBootstrap</code>, short bootstrap tokens</dd>
      <dt>Node authorizer</dt><dd>a kubelet reads only what its own Pods reference</dd>
      <dt>NodeRestriction</dt><dd>a kubelet writes only its own Node and Pods; enable it explicitly</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/08-04-etcd.md %}">etcd</a></h3>
    <dl>
      <dt><code>--client-cert-auth=true</code></dt><dd>clients must present a certificate</dd>
      <dt><code>--peer-client-cert-auth=true</code></dt><dd>members authenticate each other</dd>
      <dt>auto-TLS</dt><dd>off: no self-signed certificates</dd>
      <dt>separate CA</dt><dd>etcd trusts only its own CA</dd>
      <dt>network</dt><dd>2379 from the API server only</dd>
      <dt>snapshots</dt><dd>as sensitive as the cluster; encrypt and restore-test</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/08-05-dashboard-and-add-ons.md %}">Dashboard & add-ons</a></h3>
    <dl>
      <dt>Tesla 2018</dt><dd>no login, admin rights, public address, a cryptominer</dd>
      <dt>safe UI</dt><dd>SSO, acts as the user, tiny service account</dd>
      <dt>reach it with</dt><dd><code>port-forward</code> or an authenticating ingress, not a NodePort</dd>
      <dt><code>kubectl proxy</code></dt><dd>only on <code>127.0.0.1</code></dd>
      <dt>Tiller</dt><dd>history: Helm 2, removed in Helm 3</dd>
      <dt>audit</dt><dd>list every LoadBalancer, NodePort and ingress</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/08-06-managed-clusters.md %}">Managed clusters</a></h3>
    <dl>
      <dt>provider</dt><dd>API server, etcd, scheduler, controller manager</dd>
      <dt>you</dt><dd>nodes, RBAC, NetworkPolicy, Pod security, workloads, add-ons</dd>
      <dt>endpoint</dt><dd>private, or public with a CIDR allowlist</dd>
      <dt>turn on</dt><dd>audit logs, secrets encryption with your key, workload identity</dd>
      <dt>config in code</dt><dd>a console click shows up as a diff</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/08-07-benchmark.md %}">Benchmark & testing</a></h3>
    <dl>
      <dt>CIS Kubernetes Benchmark</dt><dd>numbered checks; pick the edition for your version</dd>
      <dt>kube-bench</dt><dd>run on every node; <code>--targets node</code> on managed clusters</dd>
      <dt>triage</dt><dd>anonymous and AlwaysAllow before file modes</dd>
      <dt>drift</dt><dd>schedule it, alert on a check that starts failing</dd>
      <dt>beyond CIS</dt><dd>RBAC audit, manifest linting, a penetration test</dd>
    </dl>
  </section>
</div>
