---
title: "Benchmark & testing"
order: 7
level: cluster
summary: "The CIS Kubernetes Benchmark, running it with kube-bench, reading the report, and where penetration testing and other scanners fit."
topics: ["CIS Benchmark", "kube-bench", "drift", "kube-hunter"]
takeaways:
  - "Follow the CIS Kubernetes Benchmark for your version and run it again after every change."
  - "Recommendations are Level 1 (practical) or Level 2 (stricter), automated or manual; start with Level 1."
  - "`kube-bench run --targets node` runs on the node; for managed clusters use the matching benchmark and node targets only."
  - "Triage by risk and fix the cause in the installer, Helm values or Terraform; record exceptions with name, date and reason."
  - "A benchmark checks settings, not root Pods, over-privileged accounts or a public Dashboard; kube-hunter is no longer maintained."
---

## Why check

Everything in this section is a flag, a file mode or a port that someone can get wrong, and installers set them differently. The Part I module [Checking config]({{ site.baseurl }}{% link _ctr/04-05-checking-configuration.md %}) made the same case for Docker hosts; the Kubernetes version of the answer has the same two parts: follow a written standard, and **automate** the check so it runs again after every change.

## The CIS Kubernetes Benchmark

The Center for Internet Security publishes a numbered list of recommendations for Kubernetes, each with a rationale, an audit command and a remediation. It has several editions that follow Kubernetes releases, so pick the one that matches your version from the CIS site and do not quote numbers from a blog post. There are separate benchmarks for managed services such as EKS, GKE and AKS, and for distributions such as OpenShift.

| Part | Examples of what it checks |
|---|---|
| Control-plane node files | ownership and mode of the static-Pod manifests, `admin.conf`, the PKI directory and keys |
| API server | no anonymous auth unless intended, `Node,RBAC` authorization, `NodeRestriction`, audit logging, TLS settings, no insecure ports |
| Controller manager, scheduler | profiling off, service-account key and credentials, bind address |
| etcd | client and peer certificates, `--client-cert-auth`, no auto-TLS, data directory mode |
| Worker nodes | kubelet config file and kubeconfig permissions, anonymous auth off, Webhook authorization, read-only port off, certificate rotation |
| Policies | few `cluster-admin` bindings, no wildcard roles, restricted default service account, Pod Security Admission labels, NetworkPolicy in every namespace, Secrets kept out of environment variables |

Recommendations are **Level 1** (practical, low cost) or **Level 2** (stricter, with a cost to function), and each is **automated** (a script can decide) or **manual** (a person must judge). Start with Level 1.

## kube-bench

**kube-bench** is an open source tool from Aqua Security that runs the automated checks and prints one line per check. It must run **on the node** (or in a Pod that mounts the node's files and process list), because it reads manifests, config files and the command lines of running components.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="The CIS Kubernetes Benchmark is run by kube-bench on each node. The report is triaged. Failures are fixed in the installer, Helm or Terraform configuration, and the benchmark is run again on a schedule and after each upgrade. A back arrow shows that fixing and rerunning is a loop.">
    <defs><marker id="bm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 40H209" marker-end="url(#bm-head)" />
    <path class="edge" d="M361 40H409" marker-end="url(#bm-head)" />
    <path class="edge" d="M541 40H589" marker-end="url(#bm-head)" />
    <path class="edge" d="M670 61V120H285V61" marker-end="url(#bm-head)" />
    <text class="edge-label" x="465" y="108">rerun after every change</text>
    <g class="node node--muted"><rect x="1" y="20" width="160" height="40" rx="8" /><text x="81" y="40">CIS list</text></g>
    <g class="node node--proc"><rect x="210" y="20" width="150" height="40" rx="8" /><text x="285" y="40">kube-bench</text></g>
    <g class="node node--call"><rect x="410" y="20" width="130" height="40" rx="8" /><text x="475" y="40">triage</text></g>
    <g class="node node--ok"><rect x="590" y="20" width="160" height="40" rx="8" /><text x="670" y="40">fix in code</text></g>
  </svg>
  <figcaption>The report is a to-do list; the fix goes in the installer or infrastructure code, not on the box</figcaption>
</figure>

A typical run on a worker node (untested example; flags change between releases, check `kube-bench --help`):

```
kube-bench run --targets node
kube-bench run --targets master,etcd,controlplane,policies
kube-bench run --targets node --json > node-report.json
```

Sample output lines have the form:

```
[PASS] 4.2.1 Ensure that the --anonymous-auth argument is set to false (Automated)
[FAIL] 4.2.4 Verify that the --read-only-port argument is set to 0 (Manual)
[WARN] 4.2.9 Ensure that the --event-qps argument is set to 0 or a level which ensures appropriate event capture (Manual)

== Remediations node ==
4.2.4 Edit the kubelet config file ... and set readOnlyPort to 0 ...
```

The numbers above are examples of the format, not a promise about the numbering in your edition. Each failure comes with the remediation text, which says which file to edit and which setting to change.

How to use it:

1. **Pick the right benchmark.** kube-bench detects the Kubernetes version, but for a managed service pass the matching managed benchmark (EKS, GKE, AKS), and run only the node targets, since you cannot see the control plane.
2. **Triage by risk, not count.** Open anonymous access, `AlwaysAllow` and an unauthenticated kubelet before file modes. Fix the cause in the **installer, kubeadm config, Helm values or Terraform**, so the next node you add gets it too.
3. **Record exceptions.** A check you reject because of a managed control plane or a real constraint is accepted with a name, a date and a reason, not ignored.
4. **Schedule it.** Run it as a CronJob on every node, or from your configuration management, store the JSON, and alert when a check that passed starts failing. That is **drift**.
5. **Run it in CI for new node images**, so a bad AMI never joins.

> **Note:** kube-bench in a Pod needs the host's PID namespace and read access to host paths. That is a privileged-looking Pod; run it as a short-lived Job in a restricted namespace, read what the project's example manifest mounts, and delete it afterwards. See [Mounts and flags]({{ site.baseurl }}{% link _ctr/04-02-mounts-and-flags.md %}) for why those mounts matter.

## What a benchmark cannot tell you

A benchmark checks **settings against a standard**. It does not know that your Pods run as root, that a service account is over-privileged or that your Dashboard is public. Add other checks:

| Tool or method | Checks |
|---|---|
| kube-bench | node and control-plane settings against CIS |
| Kubescape, Trivy (cluster scan) | CIS and hardening-guide frameworks, RBAC and workload misconfiguration, image vulnerabilities |
| Static manifest linters | YAML before it is applied: the Detection & operations section |
| RBAC audits | who can do what: the Authorization section |
| Penetration test | a person (or a tool) attacks from outside, and from a Pod inside, to find chains of small mistakes |

The 2018 book recommends **kube-hunter**, an open source penetration-testing tool that probes a cluster from the network and from inside a Pod. It was one of the first of its kind, but its maintainers have stopped active development, so treat it as a teaching tool, not as a regular check. Do a real penetration test or a red-team exercise for the high-value clusters, and always **agree in writing** what may be tested and from where.

> **Key idea:** Check your cluster against the CIS Kubernetes Benchmark with kube-bench on every node, fix the cause in code and rerun on a schedule to catch drift. A passing benchmark means the settings are right, not that the cluster is safe.
