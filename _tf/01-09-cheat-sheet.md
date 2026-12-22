---
title: "Cheat sheet"
order: 9
level: what-is-terraform
summary: "Section 1 on one page: the declarative model, the core commands, the workflow, the editions and the stability promise."
topics: ["cheat sheet"]
---

## What Terraform is on one page

<figure class="flow" style="--w: 640px">
  <svg viewBox="-2 -2 644 134" role="img" aria-label="The core loop: write the configuration, plan to preview the difference, apply to change real infrastructure. An arrow returns from apply to write for the next change.">
    <defs><marker id="cheat1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H221" marker-end="url(#cheat1-head)" />
    <path class="edge" d="M421 40H461" marker-end="url(#cheat1-head)" />
    <path class="edge" d="M551 70V112H91V70" marker-end="url(#cheat1-head)" />
    <text class="edge-label" x="316" y="102">next change</text>
    <g class="node node--proc"><rect x="1" y="10" width="180" height="60" rx="8" /><text x="91" y="32">Write</text><text x="91" y="54">edit the .tf files</text></g>
    <g class="node node--call"><rect x="221" y="10" width="200" height="60" rx="8" /><text x="321" y="32">Plan</text><text x="321" y="54">preview the diff</text></g>
    <g class="node node--ok"><rect x="461" y="10" width="180" height="60" rx="8" /><text x="551" y="32">Apply</text><text x="551" y="54">change the world</text></g>
  </svg>
  <figcaption>The loop behind every module in this course</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-01-infrastructure-as-code.md %}">Infrastructure as code</a></h3>
    <dl>
      <dt>IaC</dt><dd>files define the infrastructure; Git holds the history</dd>
      <dt>declarative</dt><dd>you state the end result, the tool finds the steps</dd>
      <dt>idempotent</dt><dd>applying twice changes nothing the second time</dd>
      <dt>HCL</dt><dd>the configuration language: blocks, arguments, expressions</dd>
      <dt>provider</dt><dd>plugin that speaks one platform's API</dd>
      <dt>drift</dt><dd>reality differs from what Terraform recorded</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-02-how-it-works.md %}">How it works</a></h3>
    <dl>
      <dt>core</dt><dd>the binary: reads files and state, builds the plan</dd>
      <dt>state</dt><dd>maps each resource in code to a real object</dd>
      <dt>refresh</dt><dd>ask providers what exists now</dd>
      <dt>graph</dt><dd>references set the order; independent work runs in parallel</dd>
      <dt>replace</dt><dd>some changes need a new object, shown as <code>-/+</code></dd>
      <dt>block order</dt><dd>does not matter; references do</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-03-first-run.md %}">First run</a></h3>
    <dl>
      <dt><code>terraform init</code></dt><dd>download plugins, write the lock file</dd>
      <dt><code>terraform plan</code></dt><dd>preview, changes nothing</dd>
      <dt><code>terraform apply</code></dt><dd>plan, confirm, execute</dd>
      <dt><code>terraform destroy</code></dt><dd>remove everything in the state</dd>
      <dt><code>+  -  ~  -/+</code></dt><dd>create, destroy, update in place, replace</dd>
      <dt>commit</dt><dd><code>*.tf</code> and the lock file; never state or <code>.terraform/</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-04-write-plan-apply.md %}">Write, plan, apply</a></h3>
    <dl>
      <dt>write and plan</dt><dd>free and safe: repeat often</dd>
      <dt>apply</dt><dd>the only step that changes anything: review first</dd>
      <dt><code>plan -out=tfplan</code></dt><dd>save the reviewed plan</dd>
      <dt><code>apply tfplan</code></dt><dd>run exactly that plan; stale plans are refused</dd>
      <dt>team loop</dt><dd>branch, pull request with plan, review, merge, apply</dd>
      <dt>review question</dt><dd>anything destroyed or replaced that holds data?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-05-use-cases-and-alternatives.md %}">Use cases & alternatives</a></h3>
    <dl>
      <dt>Terraform</dt><dd>infrastructure objects across many providers</dd>
      <dt>Ansible, Chef, Puppet</dt><dd>software inside machines</dd>
      <dt>CloudFormation, Bicep</dt><dd>one cloud, run by the vendor</dd>
      <dt>Pulumi, AWS CDK</dt><dd>general-purpose languages</dd>
      <dt>Crossplane</dt><dd>cloud resources as Kubernetes objects</dd>
      <dt>combine</dt><dd>most teams use several of these together</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-06-editions-and-opentofu.md %}">Editions & OpenTofu</a></h3>
    <dl>
      <dt>Community Edition</dt><dd>the free CLI: this course</dd>
      <dt>HCP Terraform</dt><dd>hosted runs, state, access control, policy</dd>
      <dt>Terraform Enterprise</dt><dd>the same platform, self-hosted</dd>
      <dt>BUSL</dt><dd>licence of Terraform 1.6 and later (August 2023)</dd>
      <dt>OpenTofu</dt><dd>MPL 2.0 fork of 1.5, Linux Foundation, command <code>tofu</code></dd>
      <dt>rule</dt><dd>one tool and one version per project</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-07-adoption-phases.md %}">Adoption phases</a></h3>
    <dl>
      <dt>adopt</dt><dd>Git, modules, secrets out of the code</dd>
      <dt>collaborate</dt><dd>remote state with locking, review, pipeline</dd>
      <dt>scale</dt><dd>module registry, owners, separate accounts</dd>
      <dt>govern</dt><dd>policy as code: Sentinel, OPA</dd>
      <dt>never in Git</dt><dd>state files, credentials, secret variable files</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _tf/01-08-stability-promises.md %}">Stability promises</a></h3>
    <dl>
      <dt>stable in 1.x</dt><dd>language, protected commands, JSON output, exit codes</dd>
      <dt>not promised</dt><dd>providers, external modules, plan text, downgrades</dd>
      <dt><code>plan -detailed-exitcode</code></dt><dd>0 nothing, 1 error, 2 changes</dd>
      <dt><code>output -json</code> / <code>-raw</code></dt><dd>read outputs in scripts</dd>
      <dt><code>required_version</code></dt><dd>reject Terraform versions outside a range</dd>
      <dt>upgrade check</dt><dd>after a version bump, expect "No changes"</dd>
    </dl>
  </section>
</div>
