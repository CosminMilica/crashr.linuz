---
title: "Cheat sheet"
order: 7
level: authz
summary: "Section 10 on one page: authorizer modes, RBAC objects, default roles, dangerous permissions, escalation paths and audit commands."
topics: ["cheat sheet"]
---

## Authorization on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/10-01-authorization-flow.md %}">The authorizer chain</a></h3>
    <dl>
      <dt>default</dt><dd>deny; first allow or deny ends the chain</dd>
      <dt><code>Node,RBAC</code></dt><dd>the standard chain; add a webhook after RBAC if needed</dd>
      <dt>Node</dt><dd>kubelets reach only their own pods' objects</dd>
      <dt>ABAC</dt><dd>legacy, restart to change: avoid</dd>
      <dt>AlwaysAllow</dt><dd>never outside a throwaway test</dd>
      <dt>NIST</dt><dd>unbounded admin: scope every role to the job</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %}">RBAC objects</a></h3>
    <dl>
      <dt><code>Role</code></dt><dd>rules in one namespace</dd>
      <dt><code>ClusterRole</code></dt><dd>cluster-wide rules, or reusable rules</dd>
      <dt><code>RoleBinding</code></dt><dd>grants in one namespace, even a ClusterRole</dd>
      <dt><code>ClusterRoleBinding</code></dt><dd>grants in all namespaces</dd>
      <dt>additive</dt><dd>no deny rules</dd>
      <dt><code>roleRef</code></dt><dd>immutable: recreate the binding</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/10-03-default-roles.md %}">Default roles</a></h3>
    <dl>
      <dt><code>view</code></dt><dd>read, no Secrets</dd>
      <dt><code>edit</code></dt><dd>write and Secrets: owns the namespace's service accounts</dd>
      <dt><code>admin</code></dt><dd>edit plus roles in the namespace</dd>
      <dt><code>cluster-admin</code></dt><dd>everything</dd>
      <dt>aggregation</dt><dd>labels add rules to view, edit and admin</dd>
      <dt><code>system:masters</code></dt><dd>bypasses RBAC: keep nobody in it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/10-04-dangerous-permissions.md %}">Dangerous permissions</a></h3>
    <dl>
      <dt>run code</dt><dd>create pods and workloads, <code>pods/exec</code>, <code>nodes/proxy</code></dd>
      <dt>read</dt><dd><code>get/list/watch secrets</code>, webhook edits</dd>
      <dt>become</dt><dd><code>impersonate</code>, <code>serviceaccounts/token</code>, CSR approval</dd>
      <dt>rewrite</dt><dd><code>escalate</code>, <code>bind</code></dd>
      <dt>wildcard</dt><dd><code>*</code> includes all of them</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/10-05-escalation-paths.md %}">Escalation paths</a></h3>
    <dl>
      <dt>pod path</dt><dd>create pod, wear a strong SA, read its token</dd>
      <dt>secret path</dt><dd>list secrets, take the best credential</dd>
      <dt>RBAC path</dt><dd>bind or impersonate to cluster-admin</dd>
      <dt>cut it</dt><dd>namespace = trust boundary; admission on <code>serviceAccountName</code></dd>
      <dt>cut it</dt><dd>no token mount; small service accounts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/10-06-auditing-rbac.md %}">Auditing RBAC</a></h3>
    <dl>
      <dt><code>auth can-i --list</code></dt><dd>what can I do here</dd>
      <dt><code>--as=system:serviceaccount:ns:sa</code></dt><dd>test another identity</dd>
      <dt><code>auth reconcile -f</code></dt><dd>apply RBAC and prune</dd>
      <dt>who-can, rakkess, rbac-tool</dt><dd>reverse lookup, matrix, graph</dd>
      <dt>audit2rbac</dt><dd>minimal role from the audit log</dd>
      <dt>habits</dt><dd>groups, Git, no standing admin</dd>
    </dl>
  </section>
</div>
