---
title: "Cloud model"
order: 1
level: aws-basics
summary: "What AWS is, what renting infrastructure changes for you as a DevOps engineer, the three deployment models and the web shop this course builds on."
topics: ["cloud computing", "variable cost", "hybrid", "shop example"]
takeaways:
  - "AWS rents infrastructure as services behind APIs, so anything you can click you can also script."
  - "Fixed expense becomes variable expense: you pay for what runs, so an idle resource is the new waste."
  - "Capacity is no longer a forecast: you add or remove it in minutes and pay only while it exists."
  - "Hybrid means cloud resources connected to your own data center; on-premises alone is not cloud."
  - "The course follows one web shop in `eu-central-1`: containers, PostgreSQL, S3 images and a job queue."
---

## What you are renting

Amazon Web Services (AWS) is a large set of services that you rent over the network. A service can be a virtual server, a managed database, a queue or a DNS zone. You do not buy hardware, wait for delivery or rack anything. You ask for a resource, use it, and stop paying when you delete it.

Every request, whether it starts in a browser, a terminal or a pipeline, goes to an **API**. That one fact is the reason a DevOps engineer can automate AWS: whatever the console does, a script or a Terraform run can do too. The [Interfaces module]({{ site.baseurl }}{% link _aws/01-06-interfaces.md %}) of this section shows the four ways to send those requests.

This course assumes you already know Linux, networking, CI/CD and Terraform from the other courses on this site. It teaches the AWS side: how each service works, how to set it up safely, and how to run, watch and pay for it.

## What changes

Moving from your own servers to AWS shifts how you work. These are the shifts that matter day to day.

| Before (own hardware) | On AWS | What it means for you |
|---|---|---|
| Buy servers up front, a fixed expense | Pay as you use, a variable expense | Cost follows usage; a forgotten test environment keeps billing |
| Guess capacity months ahead: too much sits idle, too little hurts | Add or remove capacity in minutes | You design for scaling out and in, not for the peak; autoscaling and scheduled shutdowns become normal work |
| Weeks to get a machine | Minutes to get a resource | Environments are created and destroyed per branch, per test, per day |
| You run the data center | AWS runs it | Your time goes to the application and its operations |
| One site, one country | Many Regions on demand | A second Region is a configuration change, not a building project |
| Prices set by your own scale | Prices set by AWS's much larger scale | A fact to budget with, not something you tune |

> **Note:** "Pay only for what you use" cuts both ways. Nothing stops an engineer from creating a large resource and leaving it. Cost is an operational topic from day one, and the [Pricing module]({{ site.baseurl }}{% link _aws/01-07-pricing.md %}) starts on it.

## Where your workload can live

| Model | Where resources run | Typical reason |
|---|---|---|
| **Cloud** | entirely on AWS (built there or migrated there) | get the benefits above without keeping a data center |
| **On-premises** (private cloud) | in your own data center, with virtualization | dedicated hardware, legacy systems; it keeps most of the old fixed-cost model |
| **Hybrid** | partly on AWS, partly on-premises, connected | migrate step by step, or keep some data on site |

Most real companies are somewhere between the second and the first row. Connecting the two sides (VPN and Direct Connect) is covered in the VPC security section.

## The running example: the shop

Every section uses the same small system, a web shop called `shop`, running in the Frankfurt Region `eu-central-1`. Keep this picture in mind: each section adds one piece of it.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 760 214" role="img" aria-label="The shop in eu-central-1. Users reach a load balancer, which sends requests to the api containers. The api reads and writes a PostgreSQL database, stores product images in an S3 bucket, and puts order jobs on a queue. Worker containers read the queue.">
    <defs><marker id="a0101-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="120" y="0" width="636" height="206" rx="10" />
    <text class="band-label" x="136" y="18">Region eu-central-1</text>
    <g class="node node--muted"><rect x="0" y="40" width="96" height="34" rx="6" /><text x="48" y="57">users</text></g>
    <g class="node node--proc"><rect x="140" y="40" width="130" height="34" rx="6" /><text x="205" y="57">load balancer</text></g>
    <g class="node node--proc"><rect x="320" y="40" width="170" height="34" rx="6" /><text x="405" y="57">api: containers</text></g>
    <g class="node node--proc"><rect x="530" y="40" width="206" height="34" rx="6" /><text x="633" y="57">PostgreSQL database</text></g>
    <g class="node node--proc"><rect x="140" y="130" width="130" height="34" rx="6" /><text x="205" y="147">order queue</text></g>
    <g class="node node--proc"><rect x="320" y="130" width="110" height="34" rx="6" /><text x="375" y="147">worker</text></g>
    <g class="node node--proc"><rect x="530" y="130" width="206" height="34" rx="6" /><text x="633" y="147">S3: product images</text></g>
    <path class="edge" d="M96 57H140" marker-end="url(#a0101-arrow)" />
    <path class="edge" d="M270 57H320" marker-end="url(#a0101-arrow)" />
    <path class="edge" d="M490 57H530" marker-end="url(#a0101-arrow)" />
    <path class="edge" d="M470 74L560 130" marker-end="url(#a0101-arrow)" />
    <path class="edge" d="M340 74L230 130" marker-end="url(#a0101-arrow)" />
    <path class="edge" d="M320 147H270" marker-end="url(#a0101-arrow)" />
    <text class="edge-label" x="588" y="104">images</text>
    <text class="edge-label" x="246" y="100">jobs</text>
  </svg>
  <figcaption>The shop: an API on containers, a PostgreSQL database, an S3 bucket for images and a queue for order jobs</figcaption>
</figure>

| Piece of the shop | AWS service it will use | Covered in |
|---|---|---|
| network and subnets | Amazon VPC | the Networking sections |
| load balancer, DNS names, certificates | Elastic Load Balancing, Route 53, ACM | DNS & load balancing |
| API and worker containers | Amazon ECR and ECS (or EKS) | Containers |
| PostgreSQL | Amazon RDS | RDS & Aurora |
| images | Amazon S3 | S3 |
| order jobs | Amazon SQS | Queues & messaging |
| who may do what | IAM and IAM Identity Center | IAM and Roles & federation |

The last column names the sections of this course that cover each piece.

> **Key idea:** AWS is infrastructure rented through APIs, billed by use: the change that matters is that capacity and cost now follow your decisions every day, and the shop is the one example that carries through the course.
