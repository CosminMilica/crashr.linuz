---
title: "Managed clusters"
order: 6
level: cluster
summary: "What EKS, GKE and AKS run for you, what stays yours, and the settings (endpoint, nodes, identity, logs) that decide whether a managed cluster is actually safe."
topics: ["EKS", "GKE", "AKS", "shared responsibility"]
takeaways:
  - "The provider runs the control plane, but the cluster is not secure by default; RBAC, Pods, endpoint and nodes are yours."
  - "Review the same questions per provider: private endpoint, who logs in, Pod cloud access, node patching, audit logs, KMS."
  - "Choose private only, public with an allowlist, or public to everyone with a written reason; CI runners need a path too."
  - "Your nodes stay yours: patch them, use a container OS, and verify kubelet settings."
  - "Put cluster settings in code and review diffs so a console click that reopens the endpoint shows up."
---

## Who runs what

On a managed service the provider runs the **control plane**: API server, etcd, scheduler and controller manager, with their certificates, high availability and patching of the components. You never see those machines. Most of the previous modules (API server flags, etcd TLS, static-Pod files) therefore move from "things you configure" to "things you verify the provider did and then trust".

<figure class="stack">
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Provider</span><span class="stack-mode">runs and patches</span></div>
    <ul><li>API server</li><li>etcd and its backups</li><li>Scheduler, controller manager</li><li>Control-plane certificates</li><li>Control-plane availability</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Shared</span><span class="stack-mode">provider offers, you choose</span></div>
    <ul><li>Endpoint: public or private</li><li>Login: cloud IAM, OIDC</li><li>Kubernetes version and upgrade timing</li><li>Audit log delivery</li><li>Secrets encryption key</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">You</span><span class="stack-mode">always yours</span></div>
    <ul><li>Node images and patches</li><li>RBAC and access entries</li><li>NetworkPolicy</li><li>Pod security and admission</li><li>Workloads and images</li><li>Add-ons</li></ul>
  </div>
  <figcaption>The provider's line sits below the API: everything you can create through it is yours to secure</figcaption>
</figure>

A managed cluster is **not** secure by default. It removes the control-plane host work, not the configuration risks: an overly broad RBAC binding, a privileged Pod, an open endpoint or an unpatched node are all yours.

## Settings that matter

The names differ by provider; the questions do not.

| Question | EKS | GKE | AKS |
|---|---|---|---|
| Is the API endpoint private? | cluster endpoint public and private access flags, with a CIDR allowlist for public | private cluster option, control-plane authorized networks | private cluster option, API-server authorized IP ranges |
| Who can log in? | IAM identities mapped to Kubernetes through access entries (older clusters use the `aws-auth` ConfigMap) | Google identities through IAM and RBAC | Microsoft Entra ID, with Entra or Kubernetes RBAC |
| How do Pods call cloud APIs? | IAM roles for service accounts, or EKS Pod Identity | Workload Identity Federation for GKE | Microsoft Entra Workload ID |
| Who patches nodes? | you, by rolling managed node groups to new images, or use a node-less mode | you in Standard; the provider in Autopilot | you, by upgrading node images or enabling auto-upgrade |
| Where are control-plane audit logs? | control-plane logging to CloudWatch, off by default | Cloud Logging, admin activity on by default | diagnostic settings, send `kube-audit` to a workspace |
| Are Secrets encrypted with your key? | envelope encryption with KMS, opt-in | application-layer secrets encryption with Cloud KMS, opt-in | KMS etcd encryption, opt-in |

Treat each row as a checklist item for a review, and confirm the current option names in the provider's documentation, because the services change quickly. The Authentication section covers cloud workload identity; the Secrets section covers encryption keys; the Detection & operations section covers audit logs.

### Private endpoints

The default for a new managed cluster is usually an endpoint reachable from the internet and protected by authentication only. That is the position the Dashboard story warned about: one leaked token or one API bug away from trouble. Choose one of:

1. **Private only**, reached over a VPN, a bastion or a peered network. Strongest; operators need a network path.
2. **Public with an allowlist** of office, VPN and CI addresses. Easier, still blocks random scanners.
3. **Public to everyone.** Only with strong authentication, short-lived credentials and monitoring, and a written reason.

Remember that CI runners need the same path: a private cluster breaks a hosted runner unless it has network access or runs in your network.

### Nodes stay yours

Your nodes are ordinary machines running a kubelet: apply the kubelet settings from the previous module (most services ship them safe, but verify), pick a container-optimised OS and patch it as in [Container hosts]({{ site.baseurl }}{% link _ctr/06-01-container-hosts.md %}) and [Updating]({{ site.baseurl }}{% link _ctr/06-02-updating.md %}). In "serverless" or autopilot modes the provider also runs and patches nodes, but then forbids privileged Pods, host paths and some kernel features: that is usually a good trade.

> **Note:** Do not rely on the cloud's perimeter alone. A Pod's token can still call the API server from inside, and the cloud instance metadata service, reachable from a Pod, can hand out the node's cloud credentials unless you block or restrict it. Both are covered in the Network & multitenancy and Authentication sections.

## What you can no longer check

You cannot run a benchmark on a control-plane node you cannot log into. Instead:

- **Read the provider's documentation and certifications** for the control plane, and the CIS Benchmark that exists for your service (next module).
- **Check what you can see**: `kubectl get --raw /version`, audit logs, the endpoint setting, the cluster configuration in your infrastructure code.
- **Put the cluster configuration in code** (Terraform, OpenTofu, Pulumi) and review changes, so a console click that reopens the endpoint shows up in a diff.

> **Key idea:** A managed service takes the control plane off your hands, not the risk. Make the endpoint private or allowlisted, wire audit logs and identity, patch your own nodes, and put the cluster's settings in code you review.
