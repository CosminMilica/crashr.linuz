---
title: "Cheat sheet"
order: 7
level: pod-security
summary: "Section 11 on one page: pod anatomy, pod threats, securityContext, Pod Security Admission, admission policy, user namespaces and sandboxes."
topics: ["cheat sheet"]
---

## Pod security on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/11-01-pod-anatomy.md %}">Pod anatomy</a></h3>
    <dl>
      <dt>pause container</dt><dd>holds the pod's namespaces; invisible to the API</dd>
      <dt>shared</dt><dd>network, IPC, UTS; PID only with <code>shareProcessNamespace</code></dd>
      <dt>not shared</dt><dd>mount namespace; only declared volumes</dd>
      <dt>one trust domain</dt><dd>a compromised container reaches its sidecars</dd>
      <dt><code>automountServiceAccountToken: false</code></dt><dd>no API token unless the app calls the API</dd>
      <dt>bound token</dt><dd>audience, expiry, tied to the pod (1.22+); no auto Secret since 1.24</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/11-02-pod-threats.md %}">Pod threats</a></h3>
    <dl>
      <dt><code>privileged</code></dt><dd>all capabilities and devices: node root</dd>
      <dt><code>hostPID</code> / <code>hostNetwork</code> / <code>hostIPC</code></dt><dd>the node's processes, network, shared memory</dd>
      <dt><code>hostPath</code></dt><dd><code>/</code>, the runtime socket, <code>/etc</code>: all lead to the node</dd>
      <dt><code>capabilities.add</code></dt><dd>SYS_ADMIN, SYS_PTRACE, SYS_MODULE, NET_ADMIN are escape routes</dd>
      <dt>create pods</dt><dd>= root on a node unless admission restricts it</dd>
      <dt>inside check</dt><dd><code>grep -E 'Cap(Eff|Bnd)|NoNewPrivs|Seccomp' /proc/self/status</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/11-03-security-context.md %}">securityContext</a></h3>
    <dl>
      <dt><code>runAsNonRoot: true</code> + <code>runAsUser</code></dt><dd>numeric non-zero UID</dd>
      <dt><code>allowPrivilegeEscalation: false</code></dt><dd>sets no_new_privs</dd>
      <dt><code>capabilities.drop: ["ALL"]</code></dt><dd>add back only what a test proves</dd>
      <dt><code>seccompProfile: RuntimeDefault</code></dt><dd>not on by default; set it</dd>
      <dt><code>appArmorProfile</code></dt><dd>field since 1.30; replaces the annotation</dd>
      <dt><code>readOnlyRootFilesystem</code></dt><dd>plus <code>emptyDir</code> for <code>/tmp</code></dd>
      <dt>container-only fields</dt><dd>capabilities, privileged, allowPrivilegeEscalation, readOnlyRootFilesystem</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/11-04-pod-security-admission.md %}">Pod Security Admission</a></h3>
    <dl>
      <dt>PSP</dt><dd>removed in 1.25; use PSA</dd>
      <dt>levels</dt><dd><code>privileged</code>, <code>baseline</code>, <code>restricted</code></dd>
      <dt>label</dt><dd><code>pod-security.kubernetes.io/enforce=restricted</code> on the namespace</dd>
      <dt>modes</dt><dd>enforce rejects; audit logs; warn tells the user</dd>
      <dt>rollout</dt><dd>warn and audit first, dry-run the label, then enforce</dd>
      <dt>gaps</dt><dd>pods only, new pods only, no static pods, fixed rules</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/11-05-admission-policy.md %}">Admission policy</a></h3>
    <dl>
      <dt>order</dt><dd>mutating, schema, validating, then etcd</dd>
      <dt>ValidatingAdmissionPolicy</dt><dd>CEL in the API server, stable in 1.30</dd>
      <dt>Kyverno</dt><dd>YAML policies: validate, mutate, generate, verify images</dd>
      <dt>Gatekeeper</dt><dd>Rego <code>ConstraintTemplate</code> + <code>Constraint</code></dd>
      <dt><code>failurePolicy</code></dt><dd><code>Ignore</code> is a bypass; <code>Fail</code> needs HA</dd>
      <dt>webhook configs</dt><dd>editing them is cluster-admin power</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/11-06-userns-and-sandboxes.md %}">Userns &amp; sandboxes</a></h3>
    <dl>
      <dt><code>hostUsers: false</code></dt><dd>root in the pod is a nobody on the node</dd>
      <dt>needs</dt><dd>recent kernel and runtime; no host namespaces</dd>
      <dt><code>runtimeClassName</code></dt><dd>gVisor or Kata instead of runc</dd>
      <dt>not enforced</dt><dd>require it with a policy or mutate it in</dd>
      <dt>sandbox is not a fix</dt><dd>tokens, RBAC and network stay as exposed</dd>
    </dl>
  </section>
</div>
