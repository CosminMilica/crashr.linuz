---
title: "Cheat sheet"
order: 7
level: api-operations
summary: "API Priority and Fairness, webhook rules and certificates on one page."
topics: ["APF", "webhooks", "certificates", "cheat sheet"]
---

## Running the API server on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/26-01-overload.md %}">Overload</a></h3>
    <dl>
      <dt>APF</dt><dd>on by default; API group <code>flowcontrol.apiserver.k8s.io/v1</code></dd>
      <dt>order</dt><dd>FlowSchema, priority level, flow queue, seat</dd>
      <dt>seat</dt><dd>one unit of concurrency; big lists take more</dd>
      <dt>flow</dt><dd>schema name plus user or namespace</dd>
      <dt>not governed</dt><dd><code>exec</code> and log tailing</dd>
      <dt>exempt</dt><dd><code>system:masters</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/26-02-priority-levels.md %}">Priority levels</a></h3>
    <dl>
      <dt>seats</dt><dd>total = the two inflight flags; share by <code>nominalConcurrencyShares</code></dd>
      <dt>lend, borrow</dt><dd><code>lendablePercent</code>, <code>borrowingLimitPercent</code></dd>
      <dt>excess</dt><dd><code>Queue</code> or <code>Reject</code> (HTTP 429)</dd>
      <dt>queue knobs</dt><dd><code>queues</code>, <code>handSize</code>, <code>queueLengthLimit</code></dd>
      <dt>suggested</dt><dd>node-high, system, leader-election, workload-high, workload-low, global-default</dd>
      <dt>take over</dt><dd><code>apf.kubernetes.io/autoupdate-spec=false</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/26-03-flow-schemas.md %}">Flow schemas</a></h3>
    <dl>
      <dt>first match</dt><dd>lowest <code>matchingPrecedence</code> wins</dd>
      <dt>rule</dt><dd>a subject and a resource (or non-resource) rule, both</dd>
      <dt>distinguisher</dt><dd><code>ByUser</code>, <code>ByNamespace</code> or none</dd>
      <dt>list in all namespaces</dt><dd>needs <code>clusterScope: true</code></dd>
      <dt>isolate</dt><dd>schema at a lower number, small level</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/26-04-watch-and-tune.md %}">Watch &amp; tune</a></h3>
    <dl>
      <dt>look at</dt><dd><code>apiserver_flowcontrol_rejected_requests_total</code></dd>
      <dt>reasons</dt><dd>queue-full, concurrency-limit, time-out, cancelled</dd>
      <dt>clients first</dt><dd>fewer calls, pagination, watch not list, back off</dd>
      <dt>settings</dt><dd>more shares, more lending, a new schema</dd>
      <dt>all levels reject</dt><dd>the control plane is slow</dd>
      <dt>see objects</dt><dd><code>kubectl get flowschemas</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/26-05-webhooks.md %}">Webhooks</a></h3>
    <dl>
      <dt>prefer</dt><dd>CEL admission policies, CRD validation</dd>
      <dt>latency</dt><dd>mutating run in series, validating in parallel; <code>timeoutSeconds</code> small</dd>
      <dt>narrow</dt><dd>rules, selectors, <code>matchConditions</code></dd>
      <dt>skip</dt><dd>kube-system, node leases, own namespace, mirror pods</dd>
      <dt>mutate</dt><dd>patch minimal, idempotent, <code>failurePolicy: Ignore</code> plus a validating check</dd>
      <dt>roll out</dt><dd>one namespace first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/26-06-certificates.md %}">Certificates</a></h3>
    <dl>
      <dt>kubeadm</dt><dd>files in <code>/etc/kubernetes/pki</code>; 1 year, CA 10 years</dd>
      <dt>renew</dt><dd><code>kubeadm certs renew</code>, or a <code>kubeadm upgrade</code></dd>
      <dt>CSR API</dt><dd><code>certificates.k8s.io/v1</code>, <code>signerName</code>, at least 600 s</dd>
      <dt>approve</dt><dd><code>kubectl certificate approve NAME</code></dd>
      <dt>kubelet</dt><dd><code>rotateCertificates</code>, <code>serverTLSBootstrap</code></dd>
      <dt>webhook</dt><dd>name <code>svc.ns.svc</code>, CA in <code>caBundle</code>, watch expiry</dd>
    </dl>
  </section>
</div>
