---
title: "Use cases & alternatives"
order: 5
level: what-is-terraform
summary: "What Terraform is used for, where it sits next to configuration management, cloud-native templates and client libraries, and when another tool fits better."
topics: ["use cases", "Ansible", "CloudFormation", "Pulumi"]
takeaways:
  - "Terraform manages anything with an API and a provider: app stacks, parallel environments, SaaS settings, Kubernetes clusters."
  - "One configuration can span several clouds and SaaS products, ordered by their references."
  - "Terraform creates the machine; Ansible, Chef or Puppet configure the software inside it."
  - "Cloud-native templates stay inside one vendor; Pulumi and the CDK use general-purpose languages, with more power than needed."
  - "Pick something else when you use one cloud only, the work is inside machines, or you refuse to keep a state file."
---

## What people use it for

Terraform manages anything with an API and a provider. In practice the work falls into a few patterns:

| Use case | What it looks like |
|---|---|
| **Application infrastructure** | the network, database, queue, load balancer and servers of a multi-tier application, created together with the dependencies between them worked out for you |
| **Parallel environments** | the same code, different inputs: dev, staging and production, or a throwaway environment per pull request that is destroyed after the tests |
| **Multi-cloud and multi-service** | one workflow across several clouds, and across the services around them: DNS, CDN, monitoring, identity, source hosting |
| **Self-service platforms** | a platform team writes modules that encode the company's standards; product teams call them without becoming cloud experts |
| **Kubernetes clusters** | the cluster, its nodes and its network, and sometimes resources inside it |
| **SaaS and PaaS configuration** | users, projects, alerts and DNS records in products that expose an API, so setup stops being a checklist of clicks |
| **Policy and compliance** | because every change is a reviewed plan, a policy tool can check it before it runs |

A single configuration can span several of these. A common example is a service whose compute lives in one cloud, whose DNS is at another company and whose dashboards live in a third product, all declared in one place and ordered by their references.

## Where Terraform sits

Four kinds of tools are often confused because they all "automate infrastructure". They work at different layers.

<figure class="stack">
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Releases</span><span class="stack-mode">your application</span></div>
    <ul><li>CI/CD pipelines</li><li>Helm and Argo CD</li><li>deploy scripts</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Software on machines</span><span class="stack-mode">configuration management</span></div>
    <ul><li>Ansible</li><li>Chef</li><li>Puppet</li><li>cloud-init</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Infrastructure</span><span class="stack-mode">Terraform works here</span></div>
    <ul><li>networks</li><li>machines and clusters</li><li>databases</li><li>DNS and identity</li><li>SaaS settings</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Platform APIs</span><span class="stack-mode">what everything calls</span></div>
    <ul><li>cloud APIs</li><li>SDKs and client libraries</li><li>consoles</li></ul>
  </div>
  <figcaption>Terraform declares the objects, configuration tools shape what runs inside them, and both end up calling the same APIs</figcaption>
</figure>

## The alternatives, one by one

| Alternative | What it is | Versus Terraform |
|---|---|---|
| **Console or custom scripts** | clicks, or home-grown glue | cheap at first, then a tool nobody wants to maintain. Scripts also hard-code *how* instead of *what*, so every script grows its own handling of "already exists" |
| **Client libraries** (Boto, Fog and SDKs) | low-level programmatic access to a platform API | you get full power and must build the structure yourself: ordering, retries, records of what you made. Terraform is a layer above and uses these same APIs |
| **Configuration management** (Ansible, Chef, Puppet) | install and manage software on machines that already exist | a different layer. Terraform creates the machine, then hands over, often by passing a bootstrap script such as cloud-init that starts the other tool. Ansible can also create cloud objects, but it has no state and no plan stage |
| **Cloud-native templates** (CloudFormation, Azure Bicep and ARM templates, OpenStack Heat) | declarative templates for one cloud, run by that cloud | deep integration, no state file for you to manage, and usually early support for new services. They stay inside one vendor, and they do not cover your DNS or monitoring provider. CloudFormation also offers change sets that preview an update |
| **General-purpose languages** (Pulumi, the AWS CDK) | write infrastructure in TypeScript, Python, Go and so on | loops and abstractions are ordinary code, which can be a strength. The price is more power than a description needs: more freedom to build something nobody can review. The AWS CDK produces CloudFormation under the hood |
| **Kubernetes-native tools** (Crossplane) | describe cloud resources as objects in a Kubernetes cluster | continuous reconciliation by controllers, in a cluster you must run. A good fit if the cluster is already the centre of your platform |
| **OpenTofu** | an open-source fork of Terraform | same language and workflow; see the next module |

None of these is mutually exclusive. A realistic setup uses Terraform for the cloud layer, Ansible or an image builder for what runs on the hosts, and a delivery tool for the application. Even Terraform and CloudFormation coexist in plenty of AWS accounts.

## Choosing

Terraform is a good fit when you want:

- one language and one workflow across several providers and SaaS products;
- a preview of every change before it runs;
- reusable modules, with a large ecosystem of providers and shared modules;
- a declarative description that is easy to review.

Pick something else, or something extra, when:

- you only ever use one cloud and your team already knows its native tool deeply;
- the real work is *inside* the machines (packages, files, services): that is configuration management;
- you want to avoid keeping a state file at all;
- your infrastructure logic is truly algorithmic and your team prefers general-purpose code to a description language.

> **Note:** there is a fair argument on both sides for "just use the cloud's own tool". Terraform's strength is breadth and a common workflow; its cost is that a new service in a cloud may need a provider update before you can use it.

> **Key idea:** Terraform manages infrastructure objects across many providers from declarative files with a previewed plan; configuration tools handle the software inside machines, cloud-native templates stay inside one vendor, and many teams combine them.
