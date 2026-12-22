---
title: "Cheat sheet"
order: 7
level: k8s-ops
summary: "Detection and operations on one page: audit policy, alert list, Kubernetes runtime detection, manifest scanners, quotas and PID limits, upgrades. And how the whole course fits together."
topics: ["cheat sheet"]
---

## Detection & operations on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/15-01-audit-logging.md %}">Audit logging</a></h3>
    <dl>
      <dt>levels</dt><dd><code>None</code>, <code>Metadata</code>, <code>Request</code>, <code>RequestResponse</code></dd>
      <dt>order</dt><dd>first matching rule wins: specific first, catch-all last</dd>
      <dt>Secrets, tokens</dt><dd><code>Metadata</code> only: never log the content</dd>
      <dt><code>omitStages</code></dt><dd>drop <code>RequestReceived</code></dd>
      <dt>backends</dt><dd>log file (<code>--audit-log-path</code>), webhook; ship off the node</dd>
      <dt>managed</dt><dd>enable it: EKS <code>audit</code> log type, GKE Data Access logs, AKS <code>kube-audit</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/15-02-what-to-alert-on.md %}">What to alert on</a></h3>
    <dl>
      <dt>exec, attach, port-forward</dt><dd>match the subresource, not the verb</dd>
      <dt>new bindings</dt><dd>RoleBinding, ClusterRoleBinding, especially <code>cluster-admin</code></dd>
      <dt>privileged Pod</dt><dd><code>privileged</code>, host namespaces, <code>hostPath</code></dd>
      <dt>Secret reads</dt><dd><code>get</code>, <code>list</code> by identities not on the allow-list</dd>
      <dt>anonymous, 403 bursts</dt><dd>scanning, a stolen token being tried</dd>
      <dt>tampering</dt><dd>webhooks, policies, Pod Security labels, the audit policy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/15-03-cluster-runtime-detection.md %}">Runtime detection</a></h3>
    <dl>
      <dt>three streams</dt><dd>API audit, node agent, metrics: join on pod and time</dd>
      <dt>Falco</dt><dd>DaemonSet; <code>k8saudit</code> plugin reads the audit log</dd>
      <dt>Tetragon</dt><dd><code>TracingPolicy</code>; can kill or override in the kernel</dd>
      <dt>roll out</dt><dd>observe, tune, then enforce one behaviour</dd>
      <dt>nodes</dt><dd>minimal immutable OS, recycled often, no routine SSH</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/15-04-static-analysis.md %}">Static analysis</a></h3>
    <dl>
      <dt>lint</dt><dd><code>kube-linter</code>, <code>kubesec</code>, <code>trivy config</code>, <code>checkov</code>, <code>kubescape</code></dd>
      <dt>schema</dt><dd><code>kubeconform</code></dd>
      <dt>Helm</dt><dd><code>helm template -f values-ENV.yaml</code>, then scan the output</dd>
      <dt>suppressions</dt><dd>reviewed, with a reason</dd>
      <dt>role</dt><dd>fast feedback; admission is the real gate</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/15-05-resource-attacks-and-mining.md %}">Resource attacks</a></h3>
    <dl>
      <dt><code>ResourceQuota</code></dt><dd>per-namespace totals and object counts</dd>
      <dt><code>LimitRange</code></dt><dd>defaults and max per container</dd>
      <dt><code>podPidsLimit</code></dt><dd>kubelet setting; stops the fork bomb</dd>
      <dt>CPU limit</dt><dd>throttles, never kills; memory over limit = OOM kill</dd>
      <dt>miner signs</dt><dd>flat full CPU, new DaemonSet or CronJob, Stratum traffic, rising bill</dd>
      <dt>cure</dt><dd>close the entry, block egress, rotate credentials</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/15-06-staying-current.md %}">Staying current</a></h3>
    <dl>
      <dt>cadence</dt><dd>about three minors a year, each supported about 14 months</dd>
      <dt>skew</dt><dd>kubelet never newer than the API server</dd>
      <dt>order</dt><dd>read notes, back up, control plane, nodes, add-ons</dd>
      <dt>skip minors</dt><dd>no: one at a time</dd>
      <dt>feeds</dt><dd>security announce list, official CVE feed</dd>
      <dt>managed</dt><dd>node images and add-ons are still yours</dd>
    </dl>
  </section>
</div>

## The whole course in one line

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 170" role="img" aria-label="The course as a chain. Part I covers containers: isolation, images, running containers, runtimes, hosts. Part II covers Kubernetes: threat model, cluster, authentication, authorization, pod security, supply chain, secrets, network, and detection and operations. Prevention layers come first and detection and operations watches all of them.">
    <defs><marker id="cs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="5" width="144" height="40" rx="8" /><text x="73" y="25">threat model</text></g>
    <g class="node node--proc"><rect x="161" y="5" width="144" height="40" rx="8" /><text x="233" y="25">cluster</text></g>
    <g class="node node--proc"><rect x="321" y="5" width="144" height="40" rx="8" /><text x="393" y="25">authn</text></g>
    <g class="node node--proc"><rect x="481" y="5" width="144" height="40" rx="8" /><text x="553" y="25">authz</text></g>
    <g class="node node--proc"><rect x="641" y="5" width="118" height="40" rx="8" /><text x="700" y="25">pods</text></g>
    <g class="node node--proc"><rect x="1" y="75" width="144" height="40" rx="8" /><text x="73" y="95">supply chain</text></g>
    <g class="node node--proc"><rect x="161" y="75" width="144" height="40" rx="8" /><text x="233" y="95">secrets</text></g>
    <g class="node node--proc"><rect x="321" y="75" width="144" height="40" rx="8" /><text x="393" y="95">network</text></g>
    <g class="node node--ok"><rect x="481" y="75" width="278" height="40" rx="8" /><text x="620" y="95">detect and operate</text></g>
    <path class="edge" d="M145 25H161" marker-end="url(#cs-head)" />
    <path class="edge" d="M305 25H321" marker-end="url(#cs-head)" />
    <path class="edge" d="M465 25H481" marker-end="url(#cs-head)" />
    <path class="edge" d="M625 25H641" marker-end="url(#cs-head)" />
    <path class="edge" d="M145 95H161" marker-end="url(#cs-head)" />
    <path class="edge" d="M305 95H321" marker-end="url(#cs-head)" />
    <path class="edge" d="M465 95H481" marker-end="url(#cs-head)" />
    <path class="edge" d="M700 45V60H73V75" marker-end="url(#cs-head)" />
    <text class="edge-label" x="380" y="150">the container layers of Part I sit under all of it</text>
  </svg>
  <figcaption>Part II in order: each step narrows what an intruder can do, and the last one finds out when the others failed</figcaption>
</figure>

## Closing

A container is a process with a few kernel fences around it, and Kubernetes is a machine that starts such processes for whoever may ask. Everything in this course follows from those two facts. Part I fenced the process: namespaces, cgroups, capabilities, seccomp and LSMs, small patched images from a trusted registry, a hardened host, and a sandbox when the kernel is too much to share. Part II secured the machine that gives the orders: a threat model, a closed control plane, strong identities, least-privilege RBAC, Pods that cannot ask for too much, a supply chain you can verify, Secrets that stay secret, and a network that says no by default. This last section adds the admission that none of it is perfect: you will have an incident, so you must log who did what, notice when behaviour changes, keep the system patched, and be able to replace anything fast. Prevent, detect, recover: if you keep each layer simple and check it on a schedule, a single mistake in one of them is a finding in your logs, not the headline.
