---
title: "Cheat sheet"
order: 7
level: k8s-threats
summary: "Threat modelling Kubernetes on one page: the architecture and its four trust boundaries, principles, actors, the model loop with STRIDE, attack tree rules and the public matrices."
topics: ["cheat sheet"]
---

## Threat modelling Kubernetes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/07-01-kubernetes-in-one-page.md %}">Kubernetes in one page</a></h3>
    <dl>
      <dt>control plane</dt><dd><code>kube-apiserver</code>, <code>etcd</code>, scheduler, controller manager</dd>
      <dt>node</dt><dd><code>kubelet</code>, <code>containerd</code> or CRI-O, <code>kube-proxy</code> or a CNI, Pods</dd>
      <dt>centre</dt><dd>every component talks through the API server; only it talks to etcd</dd>
      <dt>boundary 1</dt><dd>outside to API: <code>kubectl</code>, CI, GitOps</dd>
      <dt>boundary 2</dt><dd>API to etcd: all state and Secrets</dd>
      <dt>boundary 3</dt><dd>control plane to node: the kubelet</dd>
      <dt>boundary 4</dt><dd>container to node: shared kernel</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/07-02-security-principles.md %}">Security principles</a></h3>
    <dl>
      <dt>defence in depth</dt><dd>layers that fail for different reasons</dd>
      <dt>least privilege</dt><dd>per-app ServiceAccount, non-root Pod, namespaced roles</dd>
      <dt>blast radius</dt><dd>what falls if this one thing is taken over?</dd>
      <dt>attack surface</dt><dd>small image, no public admin ports, few add-ons</dd>
      <dt>not default-secure</dt><dd>NetworkPolicy is allow-all; seccomp <code>RuntimeDefault</code> must be asked for</dd>
      <dt>PSP</dt><dd>removed in 1.25: use Pod Security Admission</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/07-03-threat-actors.md %}">Threat actors</a></h3>
    <dl>
      <dt>casual</dt><dd>vandals, scripts: stopped by patching and no open admin ports</dd>
      <dt>motivated</dt><dd>insider, organised crime, state: model these</dd>
      <dt>most common</dt><dd>cryptojacking via an exposed or stolen credential</dd>
      <dt>supplier</dt><dd>poisoned image, chart or package</dd>
      <dt>ask</dt><dd>do they care, what do they want, what can they already reach?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/07-04-threat-models.md %}">Threat models</a></h3>
    <dl>
      <dt>loop</dt><dd>scope, data flows, threats, rank, review</dd>
      <dt>DFD</dt><dd>processes, stores, actors, arrows, trust boundaries</dd>
      <dt>STRIDE</dt><dd>Spoofing, Tampering, Repudiation, Info disclosure, DoS, Elevation</dd>
      <dt>exhaustive first</dt><dd>list everything possible, judge likelihood after</dd>
      <dt>decide</dt><dd>mitigate, accept, transfer or avoid, written down</dd>
      <dt>review</dt><dd>after incidents, upgrades, new tenants</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/07-05-attack-trees.md %}">Attack trees</a></h3>
    <dl>
      <dt>goal at the top</dt><dd>one tree per goal</dd>
      <dt>OR</dt><dd>cover every child</dd>
      <dt>AND</dt><dd>cut one child, branch is dead</dd>
      <dt>leaf</dt><dd>a concrete action you can test</dd>
      <dt>RCE leaf</dt><dd>assume it happens; harden the other leaves</dd>
      <dt>tool</dt><dd>Deciduous: trees as code</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _ctr/07-06-prior-art.md %}">Prior art</a></h3>
    <dl>
      <dt>MITRE ATT&amp;CK</dt><dd>Containers matrix: tactics and techniques</dd>
      <dt>Microsoft matrix</dt><dd>Kubernetes-specific, from real attacks</dd>
      <dt>OWASP</dt><dd>Kubernetes Top Ten, Docker Top 10</dd>
      <dt>guides</dt><dd>CIS Benchmark, NSA/CISA hardening guide, CNCF whitepaper</dd>
      <dt>models</dt><dd>2019 Kubernetes audit, ControlPlane, NCC Group</dd>
    </dl>
  </section>
</div>
