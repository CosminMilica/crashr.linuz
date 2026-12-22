---
title: "Cheat sheet"
order: 8
level: network
summary: "Section 14 on one page: flat network, NetworkPolicy, CNI enforcement, egress, mesh and mTLS, tenancy and node separation."
topics: ["cheat sheet"]
---

## Network & multitenancy on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/14-01-flat-network.md %}">Flat by default</a></h3>
    <dl>
      <dt>Pod network</dt><dd>every Pod reaches every Pod, Service and node</dd>
      <dt>namespace</dt><dd>an API scope, not a network wall</dd>
      <dt>hacked Pod</dt><dd>can scan, call the API, the kubelet and metadata</dd>
      <dt>blindness</dt><dd>overlay hides flows: use CNI flow logs</dd>
      <dt>NIST 3.3.3</dt><dd>separate networks by sensitivity level</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/14-02-network-policy.md %}">NetworkPolicy</a></h3>
    <dl>
      <dt>selected</dt><dd>a Pod chosen by any policy is isolated for its <code>policyTypes</code></dd>
      <dt>additive</dt><dd>allows only, union of all policies; no deny</dd>
      <dt>default deny</dt><dd><code>podSelector: {}</code> in every namespace</dd>
      <dt>two sides</dt><dd>caller egress and callee ingress</dd>
      <dt>DNS</dt><dd>allow UDP and TCP 53 to kube-dns</dd>
      <dt>AND vs OR</dt><dd>both selectors in one list item = AND</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/14-03-enforcement.md %}">Who enforces it</a></h3>
    <dl>
      <dt>CNI</dt><dd>enforces; the API server only stores</dd>
      <dt>Flannel alone</dt><dd>no enforcement, no error</dd>
      <dt>Cilium, Calico</dt><dd>enforce, plus cluster-wide, L7 and DNS-name rules</dd>
      <dt>FQDN rules</dt><dd>IP-based underneath; CDNs widen them</dd>
      <dt>admin policy</dt><dd>cluster-scoped, before namespace rules; check CNI support</dd>
      <dt>proof</dt><dd>test a blocked connection</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/14-04-egress-metadata.md %}">Egress & metadata</a></h3>
    <dl>
      <dt>egress</dt><dd>default deny, then DNS, then each destination</dd>
      <dt>metadata</dt><dd>block <code>169.254.169.254</code>; IMDSv2, hop limit 1</dd>
      <dt>identity</dt><dd>per-Pod cloud identity, narrow node role</dd>
      <dt>exit</dt><dd>one logged proxy or gateway with allowlist</dd>
      <dt>DNS</dt><dd>can tunnel data: log, restrict upstream</dd>
      <dt>hostNetwork</dt><dd>bypasses Pod policy: deny it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/14-05-service-mesh.md %}">Mesh & mTLS</a></h3>
    <dl>
      <dt>mTLS</dt><dd>identity plus encryption between workloads</dd>
      <dt>strict mode</dt><dd>permissive default allows plaintext</dd>
      <dt>authz policy</dt><dd>identity rules, the part that limits a hacked caller</dd>
      <dt>sidecar</dt><dd>proxy per Pod</dd>
      <dt>ambient</dt><dd>agent per node, waypoint for L7</dd>
      <dt>not covered</dt><dd>bad requests, unmeshed traffic; keep NetworkPolicy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/14-06-tenancy-models.md %}">Tenancy models</a></h3>
    <dl>
      <dt>soft</dt><dd>namespace, RBAC, quota, LimitRange, policy, PSA</dd>
      <dt>shared</dt><dd>API server, etcd, nodes, kernel, cluster-scoped objects</dd>
      <dt>vcluster</dt><dd>own API server; Pods still on shared nodes by default</dd>
      <dt>hard</dt><dd>cluster per tenant, own account if needed</dd>
      <dt>untrusted code</dt><dd>sandbox plus dedicated nodes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/14-07-node-separation.md %}">Node separation</a></h3>
    <dl>
      <dt>taint</dt><dd>repels Pods without a toleration</dd>
      <dt>toleration</dt><dd>permits, does not attract</dd>
      <dt>selector</dt><dd>attracts; use <code>node-restriction.kubernetes.io/</code> labels</dd>
      <dt>admission</dt><dd>stop tenants adding tolerations</dd>
      <dt>NIST 3.3.4</dt><dd>one sensitivity level per kernel</dd>
      <dt>levels</dt><dd>keep to two or three</dd>
    </dl>
  </section>
</div>
