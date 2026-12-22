---
title: "Adoption phases"
order: 7
level: what-is-terraform
summary: "How Terraform use grows from one person to a whole company, and which practice each stage adds: adopt, collaborate, scale and govern."
topics: ["adopt", "collaborate", "scale", "govern"]
takeaways:
  - "Adoption grows in four stages: adopt, collaborate, scale, govern; do not build for stage four on day one."
  - "Alone: Git, early modules and secrets outside the code; `sensitive` only hides a value from the screen."
  - "With a team: remote state with locking, review with a speculative plan, and a pipeline that holds the credentials."
  - "At scale: share modules through a registry, give each team its own state and blast radius, split accounts per environment."
  - "Govern with policy as code (Sentinel, OPA) on every plan, starting at soft enforcement to tune rules."
---

## A path, not a switch

Nobody starts with a hundred engineers and a policy engine. Terraform use usually grows in four stages, and each stage brings a new problem that the stage before could ignore. Knowing the path helps you see why later sections of this course exist, and helps you avoid building for stage four on day one.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 184" role="img" aria-label="Four stages from left to right. Adopt is one person and adds version control, modules and no secrets in Git. Collaborate is a team and adds remote state, locking and review. Scale is many teams and adds a module registry, accounts and clear ownership. Govern is the whole company and adds policy as code with enforced checks.">
    <defs><marker id="phase-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 35H201" marker-end="url(#phase-head)" />
    <path class="edge" d="M361 35H401" marker-end="url(#phase-head)" />
    <path class="edge" d="M561 35H601" marker-end="url(#phase-head)" />
    <path class="edge" d="M81 60V110" marker-end="url(#phase-head)" />
    <path class="edge" d="M281 60V110" marker-end="url(#phase-head)" />
    <path class="edge" d="M481 60V110" marker-end="url(#phase-head)" />
    <path class="edge" d="M681 60V110" marker-end="url(#phase-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="160" height="50" rx="8" /><text x="81" y="35">Adopt</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="160" height="50" rx="8" /><text x="281" y="35">Collaborate</text></g>
    <g class="node node--call"><rect x="401" y="10" width="160" height="50" rx="8" /><text x="481" y="35">Scale</text></g>
    <g class="node node--ok"><rect x="601" y="10" width="160" height="50" rx="8" /><text x="681" y="35">Govern</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="160" height="60" rx="8" /><text x="81" y="132">Git, modules,</text><text x="81" y="154">no secrets in Git</text></g>
    <g class="node node--muted"><rect x="201" y="110" width="160" height="60" rx="8" /><text x="281" y="132">remote state,</text><text x="281" y="154">locks, review</text></g>
    <g class="node node--muted"><rect x="401" y="110" width="160" height="60" rx="8" /><text x="481" y="132">registry,</text><text x="481" y="154">accounts, owners</text></g>
    <g class="node node--muted"><rect x="601" y="110" width="160" height="60" rx="8" /><text x="681" y="132">policy as code,</text><text x="681" y="154">checks</text></g>
  </svg>
  <figcaption>Each stage adds practices that the previous one could skip</figcaption>
</figure>

## Adopt: one person

A single practitioner can already build the habits that make growth easy.

- **Keep the configuration in version control**, as you would application code. Add a `.gitignore` so that state files, provider credentials and local variable files with secrets never get committed.
- **Reuse code with modules.** A module groups resources that belong together (a network with its subnets and routes) behind a few inputs, so the next copy is five lines instead of fifty. Start with modules early, from the public registry or your own.
- **Keep secrets in a secrets store**, not in the code. Marking a variable `sensitive` only hides it from the screen; where credentials come from is discussed in the Secrets section, and the general rules for CI credentials in [Credentials]({{ site.baseurl }}{% link _cicd/16-01-credentials.md %}).

## Collaborate: a team

A second person brings the first real conflict: two people running `apply` on the same infrastructure.

- **Remote state with locking.** The state moves from one laptop to shared storage that supports **locking**, so that two runs cannot write it at once. State can hold secrets, so the storage must be encrypted and access controlled.
- **Code review** with pull requests, with a speculative plan attached so reviewers see the effect (see the previous module).
- **A pipeline** that plans and applies, so credentials live in one place and every apply leaves a log.

| What is shared | Where it can live |
|---|---|
| state and locks | an object store with locking (S3, Google Cloud Storage, Azure Blob), or HCP Terraform |
| remote execution | HCP Terraform, Terraform Enterprise, or your own CI |

## Scale: many teams

When several teams use Terraform, the questions become organisational.

- **Share modules through a registry**, so teams find and reuse the approved version of "a database" instead of writing their own. A module can also decide which knobs a consumer may turn: the size of a cluster yes, the engine no.
- **Divide ownership.** The network team owns the VPCs, the application team owns its servers, and the application needs facts about the network. Terraform lets one configuration *read* values published by another without managing the same objects, so each team keeps its own state and its own blast radius.
- **Split accounts or projects.** One cloud account for everything becomes slow, hard to secure and risky. A common split is one account per environment, such as development and production.

## Govern: the whole company

With many teams you need rules that do not rely on everybody remembering them.

- **Policy as code**: checks that run on every plan, such as which ports a firewall may open, which machine sizes are allowed, which regions production may use. Sentinel and OPA (Open Policy Agent) are the usual tools, and free scanners cover similar ground.
- **Enforcement levels**: *advisory* (warn), *soft* (a named person can override) and *hard* (blocked). Starting soft lets you tune rules without stopping work.

The idea of checks in the pipeline is covered for application code in [The toolbox]({{ site.baseurl }}{% link _cicd/10-01-the-toolbox.md %}); the Testing and Automation sections of this course apply it to Terraform.

## Reading the map

| If you are... | You are probably at | Next step |
|---|---|---|
| alone with one project | Adopt | Git, one module, secrets out of the code |
| two or more people on one state | Collaborate | remote state and locking, then a pipeline |
| several teams, several states | Scale | shared modules, clear ownership, separate accounts |
| many teams under compliance rules | Govern | automated policy checks |

> **Note:** skipping a stage costs the most at the first one. Putting a state file in Git, or a password in a variable file, is easy to do on day one and hard to undo on day five hundred.

> **Key idea:** Terraform use grows from one person to a company in four stages (adopt, collaborate, scale, govern), and each stage adds a practice (version control and modules, remote state and review, a registry and ownership, policy as code) that the earlier stage can ignore.
