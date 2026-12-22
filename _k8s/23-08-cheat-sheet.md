---
title: "Cheat sheet"
order: 8
level: access-control
summary: "Section 23 on one page: the request path, authentication methods, RBAC objects, service accounts, admission, risky permissions and bypass routes."
topics: ["cheat sheet"]
---

## Access control on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/23-01-request-path.md %}">The request path</a></h3>
    <dl>
      <dt>order</dt><dd>TLS, authentication, authorization, admission, validation, etcd</dd>
      <dt><code>401</code></dt><dd>authentication failed</dd>
      <dt><code>403</code></dt><dd>authenticated but not allowed</dd>
      <dt>port</dt><dd><code>6443</code> by default, <code>--secure-port</code> to change</dd>
      <dt>no <code>User</code> object</dt><dd>a name lives only in the credential</dd>
      <dt>audit</dt><dd>records the whole path</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/23-02-authentication.md %}">Authentication</a></h3>
    <dl>
      <dt>result</dt><dd>a username and groups</dd>
      <dt>people</dt><dd>OIDC from an identity provider</dd>
      <dt>components</dt><dd>client certificates</dd>
      <dt>avoid</dt><dd>static token file, hand-made bootstrap tokens</dd>
      <dt><code>--authentication-config</code></dt><dd>structured file; not with <code>--oidc-*</code></dd>
      <dt><code>kubectl auth whoami</code></dt><dd>how the API sees you</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/23-03-rbac.md %}">RBAC</a></h3>
    <dl>
      <dt><code>Role</code> / <code>ClusterRole</code></dt><dd>rules: namespaced / cluster-wide</dd>
      <dt><code>RoleBinding</code></dt><dd>grants either one in one namespace</dd>
      <dt><code>ClusterRoleBinding</code></dt><dd>grants a ClusterRole everywhere</dd>
      <dt>rules</dt><dd>only add; there is no deny</dd>
      <dt>default roles</dt><dd><code>view</code>, <code>edit</code>, <code>admin</code>, <code>cluster-admin</code></dd>
      <dt><code>kubectl auth can-i VERB RES --as=NAME</code></dt><dd>test a grant</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/23-04-service-accounts.md %}">Service accounts</a></h3>
    <dl>
      <dt>name in RBAC</dt><dd><code>system:serviceaccount:NS:NAME</code></dd>
      <dt><code>default</code></dt><dd>made in every namespace; gives no extra rights</dd>
      <dt><code>spec.serviceAccountName</code></dt><dd>pick the account for a Pod</dd>
      <dt><code>automountServiceAccountToken: false</code></dt><dd>no token in the Pod</dd>
      <dt>token</dt><dd>short-lived, bound to the Pod, projected and renewed</dd>
      <dt><code>kubectl create token NAME --duration 10m</code></dt><dd>a short token on demand</dd>
      <dt>check tokens</dt><dd>TokenReview with your own audience</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/23-05-admission.md %}">Admission</a></h3>
    <dl>
      <dt>sees</dt><dd>the object itself, on writes and connects, not reads</dd>
      <dt>order</dt><dd>mutating first, then validating</dd>
      <dt>one refusal</dt><dd>rejects the request</dd>
      <dt>webhooks</dt><dd>your service; can block the cluster if it fails</dd>
      <dt><code>ValidatingAdmissionPolicy</code></dt><dd>CEL rules, no service to run</dd>
      <dt><code>validationActions</code></dt><dd><code>Deny</code>, <code>Warn</code>, <code>Audit</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/23-06-risky-permissions.md %}">Risky permissions</a></h3>
    <dl>
      <dt>Secrets <code>list</code></dt><dd>reads every value</dd>
      <dt>create Pods</dt><dd>any service account and Secret of the namespace</dd>
      <dt><code>nodes/proxy</code> get</dt><dd>exec in Pods on the node</dd>
      <dt><code>escalate</code>, <code>bind</code>, <code>impersonate</code></dt><dd>turn off or skirt the guards</dd>
      <dt><code>system:masters</code></dt><dd>never use; RBAC cannot revoke it</dd>
      <dt>habit</dt><dd>RoleBinding over ClusterRoleBinding, no wildcards</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/23-07-bypass-routes.md %}">Bypass routes</a></h3>
    <dl>
      <dt>static Pod directory</dt><dd>Pods nobody admitted</dd>
      <dt>kubelet <code>10250</code></dt><dd>exec and logs, no audit</dd>
      <dt>etcd <code>2379</code></dt><dd>all data; any trusted certificate is admin</dd>
      <dt>runtime socket</dt><dd>start or enter containers</dd>
      <dt>rule</dt><dd>protect each door as strictly as the API server</dd>
    </dl>
  </section>
</div>
