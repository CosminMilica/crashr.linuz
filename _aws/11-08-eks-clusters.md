---
title: "EKS clusters"
order: 8
level: containers
summary: "What Amazon EKS runs for you and what it leaves to you: the managed control plane, the compute options from Auto Mode to Fargate, endpoint access, add-ons, upgrades, and when to choose ECS instead."
topics: ["EKS control plane", "compute options", "endpoint access", "upgrades"]
takeaways:
  - "EKS runs the Kubernetes control plane across three Availability Zones; you choose and pay for the compute."
  - "Auto Mode, managed node groups and Fargate differ in how much of the node you still own."
  - "The API endpoint is public by default; restrict it with CIDRs or make it private for production."
  - "Upgrade in order: control plane, then nodes, then add-ons, and plan it because it cannot be paused."
  - "Pick ECS when you want AWS-native simplicity, and EKS when you need the Kubernetes API and its ecosystem."
---

## What EKS is

**Amazon EKS** is Kubernetes with the control plane run by AWS. You get a cluster endpoint that speaks the normal Kubernetes API, so `kubectl`, Helm and operators work as they do anywhere. This course does not teach Kubernetes. The Kubernetes course starts at [why Kubernetes]({{ site.baseurl }}{% link _k8s/01-01-why-kubernetes.md %}), and the security view of managed clusters is in [managed clusters]({{ site.baseurl }}{% link _ctr/08-06-managed-clusters.md %}). This module is about the AWS parts: what you create, what you pay for, and where the responsibility line runs.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 270" role="img" aria-label="A stack showing who runs what in EKS. At the top, your workloads and manifests are yours. Below, add-ons such as the VPC CNI, CoreDNS and kube-proxy are yours to version, or managed by Auto Mode. Below, worker nodes are yours with managed node groups, shared with AWS in Auto Mode, and AWS-run per pod on Fargate. At the bottom, the control plane with API servers and etcd across three Availability Zones is run by AWS.">
    <g class="node node--proc"><rect x="1" y="1" width="718" height="52" rx="8" /><text x="360" y="22">Your workloads: Deployments, Services, Ingress</text><text x="360" y="42">you</text></g>
    <g class="node node--proc"><rect x="1" y="63" width="718" height="52" rx="8" /><text x="360" y="84">Add-ons: VPC CNI, CoreDNS, kube-proxy, controllers</text><text x="360" y="104">you pick versions; Auto Mode runs some</text></g>
    <g class="node node--call"><rect x="1" y="125" width="718" height="52" rx="8" /><text x="360" y="146">Compute: node groups, Auto Mode, Fargate, Karpenter</text><text x="360" y="166">shared: depends on the option</text></g>
    <g class="node node--ok"><rect x="1" y="187" width="718" height="76" rx="8" /><text x="360" y="208">Control plane: API servers, etcd, scheduler</text><text x="360" y="230">two API servers, three etcd members, three AZs</text><text x="360" y="252">AWS runs it, patches it and scales it</text></g>
  </svg>
  <figcaption>The lower the layer, the more AWS owns. Pick the compute option that moves the line where you want it</figcaption>
</figure>

A cluster belongs to one account and one Region. The control plane has no node cost of its own to you, but the cluster has a per-hour charge, and the price depends on the Kubernetes version: a version past its standard support window costs more per hour (extended support). You also pay for nodes or Fargate, load balancers, NAT, and logs, like everything else in the account.

## The compute options

A control plane with no compute runs nothing. The options differ in who manages the node.

| Option | What you get | You still own |
|---|---|---|
| **EKS Auto Mode** | nodes created and replaced on demand by AWS, built-in load balancing, storage and networking controllers, the Pod Identity agent | NodePool settings, workloads, node lifetime tuning |
| **Managed node groups** | an Auto Scaling group of EC2 nodes that EKS creates, drains and updates | the AMI version choice, add-ons, sizing, the patching cadence |
| **Fargate profiles** | one VM per pod, no nodes to see | pod sizing; no DaemonSets, privileged pods, GPUs or EBS volumes |
| **Karpenter** | fast, flexible node provisioning by a controller you install | the controller, its NodePools, the AMI choice |
| **Self-managed nodes** | any EC2 setup you like | everything |

**Auto Mode** is the lowest-effort path. The nodes use immutable AMIs with a read-only root file system and no SSH or SSM, they are replaced at most every 21 days, and a built-in `system` and `general-purpose` NodePool exist. It is built on Karpenter, and AWS runs the components that you would otherwise install and upgrade yourself. The trade-off is less control over the node: if you need a custom kernel setting or a daemon that needs the host, use a managed node group.

**Managed node groups** give you EC2 nodes in an Auto Scaling group that you can see. EKS handles the drain and replacement during an update, controlled by `maxUnavailable` (default 1). There is no extra charge beyond the instances. AWS publishes patched AMIs; you decide when the group moves to them. This is the most common setup and the one most teams know.

**Fargate** fits small, spiky or isolated workloads. Every pod gets its own VM and kernel, there are no nodes to patch, and the pods run in private subnets only. The limits above rule out many cluster-wide tools.

The mix is allowed: a managed node group for the platform add-ons and Fargate or Auto Mode for application pods. A cluster is created with a role for the control plane, subnets in at least two AZs, and then compute:

```
aws eks create-cluster \
  --name shop \
  --role-arn arn:aws:iam::123456789012:role/shop-eks-cluster \
  --resources-vpc-config subnetIds=subnet-0abc123def456789a,subnet-0abc123def456789b,endpointPublicAccess=false,endpointPrivateAccess=true

aws eks wait cluster-active --name shop
```

Use `eksctl` or Terraform for real clusters: the call above leaves out compute, add-ons, access and logging, and these tools express the whole thing as code. The Terraform and Terragrunt course covers the habit; the point here is to know which pieces exist.

## Who may reach the API

The cluster endpoint is a public DNS name by default, protected by authentication, and also reachable inside the VPC. Three settings:

| Setting | Effect |
|---|---|
| public on, private off | API reachable from the internet only; nodes use the public path |
| public on, private on | API reachable from both; you can restrict public access to CIDR ranges |
| public off, private on | API reachable only from the VPC, peering, VPN or Direct Connect |

For production, restrict the public CIDRs to your office and CI ranges, or go fully private and reach the API from a VPN or a runner inside the network. The private endpoint creates network interfaces in your subnets; their security group decides who can talk to it. The cluster **security group** is also attached to the control plane network interfaces and managed node group nodes, so node-to-API traffic works without extra rules.

Control plane logs (`api`, `audit`, `authenticator`, `controllerManager`, `scheduler`) are off by default. Turn on at least `audit` and `authenticator` and ship them to CloudWatch Logs.

## Add-ons

Some cluster software lives outside Kubernetes itself and is installed as an EKS **add-on**: the VPC CNI (pod networking using VPC addresses), CoreDNS, kube-proxy, the EKS Pod Identity Agent, and more. EKS can install, upgrade and configure them, and checks that a version fits the cluster version.

```
aws eks create-addon --cluster-name shop --addon-name eks-pod-identity-agent
aws eks describe-addon-versions --addon-name vpc-cni --kubernetes-version 1.36
```

With the VPC CNI each pod gets a VPC IP address, so a busy cluster eats subnet space. Size the pod subnets generously, or plan for prefix delegation or a secondary CIDR range, like the address planning in the VPC section.

## Upgrades

Kubernetes releases a minor version every few months and each stays in support for a limited window, so upgrades are routine work, not a rare event. The order:

1. Read the version's release notes and EKS upgrade insights for removed APIs.
2. Upgrade the **control plane**: `aws eks update-cluster-version --name shop --kubernetes-version 1.36`.
3. Upgrade the **nodes**: update each managed node group, replace Fargate pods by restarting them, or let Auto Mode do it.
4. Upgrade the **add-ons** to versions that fit.
5. Upgrade clients such as `kubectl` and controllers.

Points that bite:

- The control plane moves one minor version at a time, and nodes may lag it by only a limited number of versions, so do not let nodes fall far behind.
- An upgrade cannot be paused once started. A rollback of the control plane to the earlier version is possible only for a short window after the upgrade, so treat it as a one-way trip and test in a non-production cluster first.
- EKS needs a few free IP addresses in the cluster subnets to create the new control plane network interfaces.
- Pod disruption budgets that allow no disruption stop node drains. Set them so that at least one pod can move.

## ECS or EKS

| Question | ECS | EKS |
|---|---|---|
| Setup | a cluster is a name; the task definition is the unit | cluster, nodes, add-ons, access, upgrades |
| Portable manifests and ecosystem (Helm, operators) | no | yes |
| Learning curve | smaller, AWS-only | larger, but transferable |
| Control plane cost | none | per-hour cluster fee |
| Fits | a few services, a small team, AWS-first | many teams, platform engineering, multi-cloud or existing Kubernetes skills |

Both run the same containers from ECR. Choose ECS until a concrete need for the Kubernetes API appears.

> **Key idea:** EKS gives you a managed Kubernetes API, and everything under it is a choice of how much to run yourself; pick the compute option that matches your team, lock down the endpoint, and treat the upgrade as a routine you rehearse.
