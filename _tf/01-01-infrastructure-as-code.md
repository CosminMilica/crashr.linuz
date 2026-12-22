---
title: "Infrastructure as code"
order: 1
level: what-is-terraform
summary: "Why infrastructure moves from consoles and scripts into files, what declarative means, and where Terraform fits in."
topics: ["IaC", "declarative", "provider", "HCL"]
takeaways:
  - "Console clicks leave no history and scripts say how, not what; IaC files are the definition of your infrastructure."
  - "Declarative means you state how many there should be (`count = 5`), and Terraform adds or deletes the difference."
  - "Running a declaration twice is safe; this property is called idempotence."
  - "Providers are plugins that each know one API; resources are the things you declare, from a VM to a DNS record."
  - "A console click becomes drift, and a mistake in code can delete real things at machine speed."
---

## Three ways to build infrastructure

Every server, network, DNS record or database starts as a decision, and someone has to turn it into a real object. There are three common ways to do that.

| Way | How it works | What goes wrong |
|---|---|---|
| **Console** | click through a web page | nobody can repeat it exactly; no history; "who changed this?" has no answer |
| **Script** | a shell script or a client library (the AWS CLI, boto, an SDK) calls the cloud API step by step | the script says *how*, not *what*; running it twice creates duplicates or errors; every author invents their own tooling |
| **Infrastructure as code** | you describe the result in files, a tool makes the world match | you must learn the tool and keep its records honest |

**Infrastructure as code** (IaC) means the files are the definition of your infrastructure. They live in Git, they are reviewed in pull requests, and the same files build a test copy, a staging copy and production. The same habits you use for application code (review, history, rollback, automated checks) now apply to networks and databases. The first module of the CI/CD course, [The path of a change]({{ site.baseurl }}{% link _cicd/01-01-path-of-a-change.md %}), shows that path for application code; IaC puts infrastructure on it.

## Declare, do not command

Terraform is **declarative**. You do not write the steps. You write the end state, and the tool works out the steps by comparing it with what exists. (The Deployments module of the CI/CD course explains the same split for Kubernetes: [Declare, do not command]({{ site.baseurl }}{% link _cicd/12-05-deployments.md %}).)

Here is a complete configuration that declares three files:

```hcl
resource "local_file" "worker" {
  count    = 3
  filename = "${path.module}/worker-${count.index}.txt"
  content  = "worker ${count.index}\n"
}
```

Applied to an empty directory it creates three files. Applied again it does nothing, because the world already matches. Now compare what happens when you only edit the number:

| You change | Terraform finds | It does |
|---|---|---|
| nothing | 3 wanted, 3 exist | nothing |
| `count = 5` | 5 wanted, 3 exist | creates files 3 and 4 |
| `count = 2` | 2 wanted, 3 exist | deletes file 2 |

A script that says "create 3 files" cannot do the last two rows without being rewritten. A declaration can, because it never says *how many to add*, only *how many there should be*. Running a declaration twice is safe: this property is called **idempotence**.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="Two inputs feed one comparison. The configuration describes what you want. The real infrastructure is what exists now. Terraform compares them and produces a list of actions: create, change or destroy.">
    <defs><marker id="iac-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 40H241V70H281" marker-end="url(#iac-head)" />
    <path class="edge" d="M201 130H241V100H281" marker-end="url(#iac-head)" />
    <path class="edge" d="M431 85H511" marker-end="url(#iac-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="200" height="60" rx="8" /><text x="101" y="32">Configuration</text><text x="101" y="54">what you want</text></g>
    <g class="node node--muted"><rect x="1" y="100" width="200" height="60" rx="8" /><text x="101" y="122">Real world</text><text x="101" y="144">what exists now</text></g>
    <g class="node node--call"><rect x="281" y="55" width="150" height="60" rx="8" /><text x="356" y="77">compare</text><text x="356" y="99">the two</text></g>
    <g class="node node--ok"><rect x="511" y="55" width="228" height="60" rx="8" /><text x="625" y="77">actions</text><text x="625" y="99">create, change, destroy</text></g>
  </svg>
  <figcaption>The tool reads the difference between the wanted and the actual state and turns it into actions</figcaption>
</figure>

## What Terraform is

**Terraform** is a command-line program from HashiCorp, written in Go, that reads configuration files and creates, changes and deletes real objects to match them. Three ideas make it work:

- **A language.** The files use **HCL**, the HashiCorp Configuration Language: a small, readable language made of blocks, arguments and expressions. It describes things; it is not a general programming language.
- **Providers.** Terraform itself knows nothing about clouds. A **provider** is a plugin that knows one API (AWS, Google Cloud, Azure, Kubernetes, GitHub, Cloudflare, Datadog, or just your local disk) and turns "I want this object" into the right API calls. Thousands of providers are published in the public Terraform Registry, and anyone can write one.
- **Resources.** The things you declare are **resources**: a virtual machine, a subnet, a DNS record, a monitoring dashboard, a user in a SaaS product. Low-level building blocks and high-level services look the same in the file.

Because one tool and one language cover many providers, a single configuration can create a cloud database, point a DNS record at it and add a monitoring alert for it. Terraform works out the order itself.

> **Note:** Terraform is for creating and shaping infrastructure. It is not a tool to configure the software inside a machine, and it is not a deployment tool for your application releases. The module on alternatives draws that line.

## What you gain, and what you take on

| You gain | You take on |
|---|---|
| a reviewable history of every infrastructure change | the files must stay the only way to change things: a console click becomes **drift**, a difference nobody recorded |
| identical environments built from the same code | a record of what Terraform manages (the state, covered in its own section) that must be stored and protected |
| a preview of every change before it runs | a new skill set: the language, the providers' quirks, the workflow |
| fast teardown and rebuild, so test environments can be disposable | a mistake in code can delete real things at machine speed |

> **Key idea:** infrastructure as code turns infrastructure into reviewed, versioned files, and Terraform is the declarative tool that reads those files and uses provider plugins to make real systems match them.
