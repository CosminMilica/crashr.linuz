---
title: "Responsibility"
order: 3
level: aws-basics
summary: "The shared responsibility model: what AWS secures, what you secure, how the line moves between EC2, RDS and S3, and the controls both sides share."
topics: ["shared responsibility", "security of the cloud", "patching", "inherited controls"]
takeaways:
  - "AWS secures the cloud itself (hardware, facilities, the virtualization layer); you secure what you put in it."
  - "The more managed the service, the less you run: on EC2 you patch the guest OS, on S3 you only own data and access."
  - "Your part never reaches zero: data, encryption choices, IAM permissions and network rules are yours on every service."
  - "Patching is a shared control: on RDS AWS ships the patch and you choose the maintenance window."
  - "Compliance is shared too; AWS passes on physical controls, but your configuration must meet your own rules."
---

## Security of the cloud, security in the cloud

Security on AWS is split in two, and the split has names.

| | Who | Scope | Example |
|---|---|---|---|
| **Security of the cloud** | AWS | the hardware, software, networking and facilities that run every AWS service | a data center is physically locked; the hypervisor isolates customers |
| **Security in the cloud** | you | what you build and store on those services, and how you configure them | who can read the S3 bucket, whether the disk is encrypted, which port is open |

The line is not at the same height for every service. It depends on how much of the stack the service hides from you.

## The line moves with the service

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 760 322" role="img" aria-label="A table of six layers for three services. Data and access is yours on EC2, RDS and S3. Network rules are yours on all three. The guest operating system is yours on EC2 and AWS's on RDS and S3. Database engine updates are yours on EC2, shared on RDS and AWS's on S3. The host and hypervisor, and the hardware and sites, are AWS's on all three.">
    <text class="edge-label" x="278" y="12">EC2</text>
    <text class="edge-label" x="478" y="12">RDS</text>
    <text class="edge-label" x="678" y="12">S3</text>
    <text class="band-label" x="0" y="52">Data &amp; access</text>
    <g class="node node--proc"><rect x="200" y="36" width="156" height="34" rx="6" /><text x="278" y="53">you</text></g>
    <g class="node node--proc"><rect x="400" y="36" width="156" height="34" rx="6" /><text x="478" y="53">you</text></g>
    <g class="node node--proc"><rect x="600" y="36" width="156" height="34" rx="6" /><text x="678" y="53">you</text></g>
    <text class="band-label" x="0" y="96">Network rules</text>
    <g class="node node--proc"><rect x="200" y="80" width="156" height="34" rx="6" /><text x="278" y="97">you</text></g>
    <g class="node node--proc"><rect x="400" y="80" width="156" height="34" rx="6" /><text x="478" y="97">you</text></g>
    <g class="node node--proc"><rect x="600" y="80" width="156" height="34" rx="6" /><text x="678" y="97">you</text></g>
    <text class="band-label" x="0" y="140">Guest OS</text>
    <g class="node node--proc"><rect x="200" y="124" width="156" height="34" rx="6" /><text x="278" y="141">you</text></g>
    <g class="node node--muted"><rect x="400" y="124" width="156" height="34" rx="6" /><text x="478" y="141">AWS</text></g>
    <g class="node node--muted"><rect x="600" y="124" width="156" height="34" rx="6" /><text x="678" y="141">AWS</text></g>
    <text class="band-label" x="0" y="184">Engine updates</text>
    <g class="node node--proc"><rect x="200" y="168" width="156" height="34" rx="6" /><text x="278" y="185">you</text></g>
    <g class="node node--call"><rect x="400" y="168" width="156" height="34" rx="6" /><text x="478" y="185">shared</text></g>
    <g class="node node--muted"><rect x="600" y="168" width="156" height="34" rx="6" /><text x="678" y="185">AWS</text></g>
    <text class="band-label" x="0" y="228">Host &amp; hypervisor</text>
    <g class="node node--muted"><rect x="200" y="212" width="156" height="34" rx="6" /><text x="278" y="229">AWS</text></g>
    <g class="node node--muted"><rect x="400" y="212" width="156" height="34" rx="6" /><text x="478" y="229">AWS</text></g>
    <g class="node node--muted"><rect x="600" y="212" width="156" height="34" rx="6" /><text x="678" y="229">AWS</text></g>
    <text class="band-label" x="0" y="272">Hardware &amp; sites</text>
    <g class="node node--muted"><rect x="200" y="256" width="156" height="34" rx="6" /><text x="278" y="273">AWS</text></g>
    <g class="node node--muted"><rect x="400" y="256" width="156" height="34" rx="6" /><text x="478" y="273">AWS</text></g>
    <g class="node node--muted"><rect x="600" y="256" width="156" height="34" rx="6" /><text x="678" y="273">AWS</text></g>
  </svg>
  <figcaption>Blue is yours, grey is AWS's, amber is shared: the managed services move the line down the stack but never off the top row</figcaption>
</figure>

AWS describes the two ends like this. **EC2** is infrastructure as a service: you are responsible for the guest operating system and its security patches, for any software you install, and for the security group on each instance. **S3 and DynamoDB** are abstracted services: AWS runs the infrastructure, the operating system and the platform, and you reach an endpoint to store and read data. What stays with you there is the data itself (including the encryption choices), classifying it, and the IAM permissions.

**RDS** sits in the middle, and it is the case people get wrong. AWS patches the host and provides engine patches; you decide when to apply them (maintenance windows) and you still own users, schema, queries, network access and backups you configure. The RDS & Aurora section has the details.

For the shop that gives you this checklist:

| Shop component | AWS does | You do |
|---|---|---|
| EC2 hosts (if you use them for containers) | hardware, hypervisor | OS patches, hardening, agents, security groups |
| ECS tasks on Fargate | the host OS and servers under the task | the container image, its libraries, task permissions |
| RDS for PostgreSQL | host, storage hardware, makes patches available | who can connect, parameters, maintenance window, backups, schema |
| S3 bucket | durability of the service, platform patching | bucket policy, Block Public Access, encryption choice, what you upload |
| IAM | the service itself | every policy, role and key you create |

Which rows you meet depends on your choices: containers on EC2 hosts you manage, or on Fargate, where AWS runs the hosts. The same kind of split for a Kubernetes control plane is in [Managed clusters]({{ site.baseurl }}{% link _ctr/08-06-managed-clusters.md %}).

## Shared controls

Some controls cannot be given away; both sides apply them to their own layer.

| Control | AWS side | Your side |
|---|---|---|
| **Patch management** | fixes flaws in the infrastructure | patch your guest OS and applications |
| **Configuration management** | configures its own devices | configure your OS, databases and applications |
| **Awareness and training** | trains AWS staff | train your own staff |

Patching deserves a closer look, because managed does not mean zero effort. The model separates two designs.

| Service design | Examples | AWS | You |
|---|---|---|---|
| **Single-tenant** (your own instances) | RDS, ElastiCache clusters, OpenSearch Service | finds vulnerabilities, builds and validates patches, releases them within the service's patching commitment, and tells you | review the updates and make them happen: pick maintenance windows, apply service updates, schedule the restarts |
| **Multi-tenant** (shared platform) | DynamoDB, S3, ElastiCache Serverless | applies patches with no action from you | read the service's maintenance documentation to know how you are notified and what you can control |

Two more categories round it out. **Inherited controls** are ones you take over completely, such as the physical and environmental protection of the buildings. **Customer-specific controls** depend only on your application, such as routing sensitive data into the network zone where it is allowed.

## Compliance is shared too

AWS holds many third-party attestations (SOC reports, ISO 27001 and others, PCI DSS Level 1) for its infrastructure. That makes part of your audit already done, but only the part that AWS owns. If your shop must meet a standard, the way you configure IAM, encryption, logging and networking is still evidence you must produce. The Keys, secrets & threats section and the Audit & cost section list the AWS services that collect that evidence.

> **Note:** "It runs on a compliant cloud" is not a control. A public bucket on a certified service is still a public bucket.

> **Key idea:** AWS secures the cloud and you secure what you put in it; the managed services push the line down the stack, but data, access and configuration are yours on every service.
