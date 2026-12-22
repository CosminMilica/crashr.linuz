---
title: "Cheat sheet"
order: 9
level: pod-security
summary: "Section 24 on one page: Pod Security levels and labels, rollout steps, kernel layers, user namespaces, tenancy choices and checklist items."
topics: ["cheat sheet"]
---

## Pod security & tenancy on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-01-security-levels.md %}">Three levels</a></h3>
    <dl>
      <dt><code>privileged</code></dt><dd>no limits; trusted infrastructure only</dd>
      <dt><code>baseline</code></dt><dd>blocks host namespaces, privileged, <code>hostPath</code>, extra capabilities, <code>Unconfined</code> seccomp</dd>
      <dt><code>restricted</code></dt><dd>baseline plus non-root, no escalation, drop <code>ALL</code>, seccomp set, safe volumes</dd>
      <dt>Wildcards</dt><dd>every container, init and ephemeral included; one failure fails the pod</dd>
      <dt>Removed</dt><dd>PodSecurityPolicy (gone since v1.25)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-02-admission-labels.md %}">Admission labels</a></h3>
    <dl>
      <dt>Label key</dt><dd><code>pod-security.<wbr>kubernetes.io/<wbr>&lt;mode&gt;</code></dd>
      <dt><code>enforce</code></dt><dd>reject the pod</dd>
      <dt><code>audit</code></dt><dd>annotate the audit event</dd>
      <dt><code>warn</code></dt><dd>warn the client</dd>
      <dt><code>&lt;mode&gt;-version</code></dt><dd>pin the rules to a minor version, or <code>latest</code></dd>
      <dt>Workloads</dt><dd>enforce checks pods only; warn and audit also check templates</dd>
      <dt>Updates</dt><dd>metadata, <code>tolerations</code>, <code>activeDeadlineSeconds</code> changes are not rechecked</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-03-rolling-out.md %}">Rolling out</a></h3>
    <dl>
      <dt>Step 1</dt><dd>add <code>warn</code> and <code>audit</code> at the target level</dd>
      <dt>Step 2</dt><dd><code>kubectl label --dry-run=server</code> with the enforce label</dd>
      <dt>Step 3</dt><dd>fix pod templates</dd>
      <dt>Step 4</dt><dd>set <code>enforce</code> and <code>enforce-version</code></dd>
      <dt>Defaults</dt><dd><code>AdmissionConfiguration</code>, plugin <code>PodSecurity</code></dd>
      <dt>Exemptions</dt><dd>usernames, runtime classes, namespaces; never controller accounts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-04-kernel-layers.md %}">Kernel layers</a></h3>
    <dl>
      <dt>Always</dt><dd><code>runAsNonRoot</code>, drop <code>ALL</code>, <code>allowPrivilegeEscalation: false</code></dd>
      <dt>seccomp</dt><dd><code>RuntimeDefault</code>; <code>Localhost</code> for a node file</dd>
      <dt><code>seccompDefault</code></dt><dd>kubelet setting: default profile for pods that name none</dd>
      <dt><code>type: OCI</code></dt><dd>seccomp from a registry: alpha in v1.38, <code>SecurityProfileOCI</code> gate, off</dd>
      <dt>AppArmor, SELinux</dt><dd>whichever the node OS has</dd>
      <dt><code>privileged</code></dt><dd>switches seccomp, AppArmor and SELinux off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-05-user-namespaces.md %}">User namespaces</a></h3>
    <dl>
      <dt><code>hostUsers: false</code></dt><dd>pod gets its own user namespace; stable since v1.36</dd>
      <dt>Needs</dt><dd>kernel 6.3+, ID-mapped mounts, runc 1.2+ or crun 1.9+, containerd 2.0+ or CRI-O 1.25+</dd>
      <dt>Ranges</dt><dd>from 65536, multiples of 65536; <code>idsPerPod</code> in the kubelet config</dd>
      <dt>Not with</dt><dd><code>hostNetwork</code>, <code>hostPID</code>, <code>hostIPC</code>, NFS volumes</dd>
      <dt>Pod Security</dt><dd><code>runAsNonRoot</code> and <code>runAsUser</code> are not checked</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-06-shared-clusters.md %}">Shared clusters</a></h3>
    <dl>
      <dt>Control plane</dt><dd>namespaces, RBAC, <code>ResourceQuota</code>, <code>LimitRange</code></dd>
      <dt>Network</dt><dd>default-deny <code>NetworkPolicy</code> plus DNS and allow rules</dd>
      <dt>Storage</dt><dd>dynamic provisioning, StorageClass per tenant, reclaim <code>Delete</code></dd>
      <dt>Sandbox</dt><dd>RuntimeClass with gVisor or Kata for untrusted code</dd>
      <dt>Nodes</dt><dd>taint and tolerate; add the toleration by webhook</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-07-tenancy-models.md %}">Tenancy models</a></h3>
    <dl>
      <dt>Namespace per tenant</dt><dd>cheapest; shares API server and cluster-scoped objects</dd>
      <dt>Virtual control plane</dt><dd>own API server and etcd per tenant; shared nodes</dd>
      <dt>Cluster per tenant</dt><dd>strongest; highest cost</dd>
      <dt>Naming</dt><dd>namespace per workload, names unique fleet-wide</dd>
      <dt>Extras</dt><dd>API priority and fairness, priority classes for tiers, DNS limits</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/24-08-checklists.md %}">Checklists</a></h3>
    <dl>
      <dt>Operators</dt><dd>no <code>system:masters</code>, default-deny, Pod Security enforced, NodeRestriction, secrets encrypted</dd>
      <dt>Developers</dt><dd>own ServiceAccount; do not mount its token unless needed</dd>
      <dt>Pod</dt><dd><code>runAsNonRoot</code>, <code>seccompProfile</code></dd>
      <dt>Container</dt><dd>no escalation, read-only root, drop <code>ALL</code></dd>
      <dt>Images</dt><dd>digests, non-root user, scanned</dd>
    </dl>
  </section>
</div>
