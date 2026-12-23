---
title: "Six pillars"
order: 1
level: well-architected
summary: "The Well-Architected Framework as a review checklist: the six pillars, what each one asks, how a review runs, and why the pillars pull against each other."
topics: ["Well-Architected", "pillars", "review", "trade-offs"]
takeaways:
  - "The six pillars are operational excellence, security, reliability, performance efficiency, cost optimization and sustainability."
  - "A review is a constructive conversation about decisions, not an audit, and it is repeated at milestones to track progress."
  - "Distribute architecture to the teams that build: shared practices plus automated mechanisms (IaC, SCPs, Config rules) beat a central review board."
  - "The pillars trade against each other: static stability buys reliability with extra cost, so decide per workload and write it down."
  - "Every best practice is rated by the risk of leaving it out, so a review ends in a ranked list of fixes, not a score."
---

## What the framework is

The **AWS Well-Architected Framework** is a written set of questions and best practices for judging a workload. It does not tell you which service to buy. It gives teams a common language for "is this a good design, and what is the next risk to remove?". It is organized in two parts:

- **Cloud foundations**: what many workloads share. Seven areas: the multi-account setup, identity and access, central observability, resource and inventory management, security and compliance, cloud financial management, and networking.
- **Cloud workloads**: the six pillars, applied to one workload at a time.

You have already built most of the foundations in this course: accounts and guardrails in the Organizations section, roles in the IAM sections, the network in the VPC sections, tags and budgets in the Audit & cost section. This section uses the pillars to look at the whole, then goes deep on the pillar that decides your nights and weekends: reliability.

## The six pillars

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 768 244" role="img" aria-label="Six boxes in two rows of three, one per pillar: operational excellence, security, reliability, performance efficiency, cost optimization and sustainability. An arrow below them leads to a wide box describing the review: ask the questions, list the risks, fix the highest first, review again at the next milestone.">
    <defs><marker id="a2201-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="232" height="56" rx="8" /><text x="116" y="19">Operational excellence</text><text x="116" y="41">run it, learn from it</text></g>
    <g class="node node--call"><rect x="266" y="0" width="232" height="56" rx="8" /><text x="382" y="19">Security</text><text x="382" y="41">protect data, access</text></g>
    <g class="node node--ok"><rect x="532" y="0" width="232" height="56" rx="8" /><text x="648" y="19">Reliability</text><text x="648" y="41">recover, keep serving</text></g>
    <g class="node node--proc"><rect x="0" y="76" width="232" height="56" rx="8" /><text x="116" y="95">Performance efficiency</text><text x="116" y="117">fit resources to need</text></g>
    <g class="node node--call"><rect x="266" y="76" width="232" height="56" rx="8" /><text x="382" y="95">Cost optimization</text><text x="382" y="117">pay for value only</text></g>
    <g class="node node--ok"><rect x="532" y="76" width="232" height="56" rx="8" /><text x="648" y="95">Sustainability</text><text x="648" y="117">use fewer resources</text></g>
    <path class="edge" d="M382 132V168" marker-end="url(#a2201-arrow)" />
    <text class="edge-label" x="540" y="156">each pillar asks questions</text>
    <g class="node node--muted"><rect x="0" y="170" width="764" height="56" rx="8" /><text x="382" y="189">review: list the risks, fix the highest first</text><text x="382" y="211">then review again at the next milestone</text></g>
  </svg>
  <figcaption>Six lenses on one workload; the output is a ranked list of risks</figcaption>
</figure>

| Pillar | The question it asks | Areas the framework groups it into | Taught in this course |
|---|---|---|---|
| **Operational excellence** | Can you run it, change it safely and learn from events? | observe, derive insights, change flow with quality gates, mitigate deployment risk, supportability, event response, learning | [Deployments]({{ site.baseurl }}{% link _aws/11-06-deployments.md %}), [Session Manager]({{ site.baseurl }}{% link _aws/10-06-session-manager.md %}), [Patching]({{ site.baseurl }}{% link _aws/10-09-patching.md %}), CloudWatch section |
| **Security** | Are data, identities and the network protected, and can you respond? | securely operate, identity, permissions, detection, network, compute, data classification, data at rest, data in transit, incident response, application security | [Evaluation]({{ site.baseurl }}{% link _aws/03-04-evaluation.md %}), [Workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}), [Encryption]({{ site.baseurl }}{% link _aws/13-06-encryption.md %}), Keys, secrets & threats section |
| **Reliability** | Does it do its job when parts fail, and can you restore it? | quotas, network topology, service architecture, preventing and withstanding failures, monitoring, demand, change, backup, fault isolation, failure handling, testing, disaster recovery | this section, plus [Multi-AZ]({{ site.baseurl }}{% link _aws/15-02-multi-az.md %}), [Backups]({{ site.baseurl }}{% link _aws/15-04-backups.md %}) |
| **Performance efficiency** | Are the resources the right kind and size for the demand? | requirements, compute, data management, networking, monitoring and improving | [Instance types]({{ site.baseurl }}{% link _aws/09-01-instance-types.md %}), [Scaling policies]({{ site.baseurl }}{% link _aws/10-04-scaling.md %}), [Using the cache]({{ site.baseurl }}{% link _aws/16-06-using-the-cache.md %}) |
| **Cost optimization** | Do you spend only where it buys value, and can you see it? | financial management, monitoring, resource lifecycle, data transfer, service choice, sizing, pricing model, demand, review, automation | [Cost tags]({{ site.baseurl }}{% link _aws/19-06-cost-tags.md %}), [Buying options]({{ site.baseurl }}{% link _aws/09-08-buying-options.md %}), [Cost traps]({{ site.baseurl }}{% link _aws/19-09-cost-traps.md %}) |
| **Sustainability** | Does it do the same work with fewer resources? | measure impact, provision to need, work efficiently, optimize data and processing | [Lifecycle rules]({{ site.baseurl }}{% link _aws/13-04-lifecycle.md %}), [Scaling policies]({{ site.baseurl }}{% link _aws/10-04-scaling.md %}) |

Each pillar also has a short list of **design principles**. A few that recur in operations work:

| Pillar | A principle worth taping to the monitor |
|---|---|
| Operational excellence | make frequent, small, reversible changes |
| Security | keep people away from data, and rely less on long-lived credentials |
| Reliability | test recovery procedures, and automatically recover from failure |
| Performance efficiency | use managed services and think about how the technology wants to be used |
| Cost optimization | measure business outcomes against cost, and allocate cost in detail |
| Sustainability | maximize utilization: two hosts at 30% use more energy than one at 60% |

## How a review runs

A review is a **conversation** between the people who built the workload and someone who asks the questions. The framework is explicit that it is not an audit. The steps are plain:

1. **Pick one workload** with a clear boundary, such as the shop's checkout path, not "everything".
2. **Walk the pillars.** For each area, answer the question honestly: done, partly done, not done, or not applicable.
3. **Rate the gaps by risk.** The best-practice pages label what happens if you skip them (high, medium, low). Fix a high risk that is cheap before a medium risk that is expensive.
4. **Write the decisions down**, including the ones you chose to accept. A short note per decision (an *architecture decision record*) stops the same debate from repeating next year.
5. **Review again at milestones**: before launch, after a big change, after an incident. The value is the trend, not one snapshot.

AWS offers the **Well-Architected Tool** for manual reviews (free to use) and an automated agent for scanning. You can do the same with a spreadsheet and the tables in the last module of this section; the questions matter more than the tool.

### Practices and mechanisms

The framework says a central architecture team does not scale in the cloud. Instead, give each team two things:

| Give teams | Examples from this course |
|---|---|
| **Practices**: shared standards, reference architectures, access to experts | the three-tier VPC layout, one tagging schema, a standard task definition |
| **Mechanisms**: automatic checks that do not need a person | SCPs that block what must never happen, Config rules that report drift, IaC reviewed in pull requests, budget alerts |

A mechanism that blocks a bad change is stronger than a document that asks people not to make it.

## The pillars pull against each other

No design maximizes all six. The framework's own example: spending more on instances to be statically stable (reliability) costs more than relying on Auto Scaling to add capacity during a failure (cost optimization). Neither answer is wrong. The mistake is not deciding.

| Choice | Gains | Costs |
|---|---|---|
| Run spare capacity in every zone | reliability: survives a zone loss without launching anything | cost, and some sustainability |
| Encrypt everything with customer managed keys | security: control and audit of key use | operations (key policies, grants), request cost |
| Deploy 20 times a day | operations: small, reversible changes | needs strong tests and rollback, or risk grows |
| Keep every log forever | operations and security: full history | cost and data footprint |

Decide per workload, using its business value. An internal report tool and a checkout path should not get the same answers.

> **Note:** Be careful with perfect scores. A workload that ticks every box on all six pillars is usually over-built for its need, which is itself a cost and sustainability finding.

> **Key idea:** Use the six pillars as a repeatable review of one workload at a time: answer each area honestly, rank the gaps by risk, write down the trade-offs you accept, and review again at every milestone.
